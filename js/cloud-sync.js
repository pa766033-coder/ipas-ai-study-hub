/* ==========================================================================
   GitHub Private Gist Cloud Auto-Sync Engine (Free, Zero-Server, Smart Merge)
   - Auto-discovers existing `ipas-ai-study-hub-sync.json` private Gist on new PCs!
   - Two-way Smart Merge: pulls remote -> merges losslessly -> pushes unified state.
   - Never uploads GitHub Token or AI API Keys to the cloud.
   ========================================================================== */
window.IPASCloudSync = (function () {
  const GIST_FILENAME = "ipas-ai-study-hub-sync.json";
  const GIST_DESC = "iPAS AI應用規劃師備考系統－私有雲端同步進度檔（請勿刪除）";

  let status = "idle"; // 'unconfigured' | 'idle' | 'syncing' | 'synced' | 'error'
  let lastError = "";
  let debounceTimer = null;
  let inFlight = false;
  let pendingFollowUp = false;
  const statusListeners = [];

  function notifyStatus(newStatus, errMsg = "") {
    status = newStatus;
    lastError = errMsg;
    for (const fn of statusListeners) {
      try { fn({ status, lastError, lastSyncAt: getLastSyncAt() }); } catch (_) {}
    }
  }

  function onStatusChange(fn) {
    if (typeof fn === "function") statusListeners.push(fn);
  }

  function getCfg() {
    const s = window.IPASStorage.getState().settings;
    return {
      token: (s.syncToken || "").trim(),
      gistId: (s.syncGistId || "").trim(),
      enabled: !!s.syncEnabled,
      auto: s.syncAuto !== false,
      lastSyncAt: s.lastSyncAt || 0
    };
  }

  function getLastSyncAt() {
    return window.IPASStorage.getState().settings.lastSyncAt || 0;
  }

  function headers(token) {
    return {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
  }

  /**
   * Scan the user's GitHub Gists to auto-find our private sync Gist on a brand new computer!
   */
  async function findExistingGist(token) {
    const res = await fetch("https://api.github.com/gists?per_page=100", {
      method: "GET",
      headers: headers(token)
    });
    if (res.status === 401) {
      throw new Error("GitHub Token 無效或已過期，請重新確認 Token 是否正確貼上。");
    }
    if (res.status === 403) {
      throw new Error("GitHub Token 權限不足，請確認建立 Token 時已勾選 `gist` 權限！");
    }
    if (!res.ok) {
      throw new Error(`無法讀取 GitHub Gist 清單 (HTTP ${res.status})`);
    }
    const list = await res.json();
    for (const g of list) {
      if (g.files && g.files[GIST_FILENAME]) {
        return g.id;
      }
    }
    return null;
  }

  /**
   * Fetch a specific Gist's JSON content (handles truncated large files via raw_url).
   */
  async function fetchGistData(token, gistId) {
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
      method: "GET",
      headers: headers(token),
      cache: "no-store"
    });
    if (res.status === 404) {
      return { notFound: true, payload: null };
    }
    if (res.status === 401) {
      throw new Error("GitHub Token 無效或已過期。");
    }
    if (!res.ok) {
      throw new Error(`讀取雲端同步檔失敗 (HTTP ${res.status})`);
    }
    const gist = await res.json();
    const fileObj = gist.files?.[GIST_FILENAME];
    if (!fileObj) {
      return { notFound: false, payload: null };
    }
    let content = fileObj.content || "";
    if (fileObj.truncated && fileObj.raw_url) {
      const rawRes = await fetch(fileObj.raw_url, { cache: "no-store" });
      if (rawRes.ok) content = await rawRes.text();
    }
    if (!content.trim()) return { notFound: false, payload: null };
    return { notFound: false, payload: JSON.parse(content) };
  }

  /**
   * Create a brand new Private (secret) Gist with current progress.
   */
  async function createPrivateGist(token, payload) {
    const res = await fetch("https://api.github.com/gists", {
      method: "POST",
      headers: headers(token),
      body: JSON.stringify({
        description: GIST_DESC,
        public: false,
        files: {
          [GIST_FILENAME]: {
            content: JSON.stringify(payload, null, 2)
          }
        }
      })
    });
    if (res.status === 401) throw new Error("GitHub Token 無效，無法建立雲端檔案。");
    if (res.status === 403 || res.status === 404) throw new Error("GitHub Token 缺少 `gist` 權限！請建立勾選 gist 權限的 Token。");
    if (!res.ok) throw new Error(`建立私有 Gist 失敗 (HTTP ${res.status})`);
    const created = await res.json();
    return created.id;
  }

  /**
   * Update existing Private Gist with merged progress.
   */
  async function patchGist(token, gistId, payload) {
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
      method: "PATCH",
      headers: headers(token),
      body: JSON.stringify({
        description: GIST_DESC,
        files: {
          [GIST_FILENAME]: {
            content: JSON.stringify(payload, null, 2)
          }
        }
      })
    });
    if (!res.ok) {
      throw new Error(`更新雲端進度失敗 (HTTP ${res.status})`);
    }
    return true;
  }

  /**
   * Main Two-Way Smart Sync:
   * 1. Discover or reuse Gist ID
   * 2. Pull remote state & Smart Merge into local state (never losing either device's work!)
   * 3. Push merged state back to Private Gist
   */
  async function syncNow(options = {}) {
    const cfg = getCfg();
    const token = (options.token !== undefined ? options.token : cfg.token).trim();
    let gistId = (options.gistId !== undefined ? options.gistId : cfg.gistId).trim();

    if (!token) {
      notifyStatus("unconfigured", "");
      return { ok: false, reason: "NO_TOKEN" };
    }

    if (inFlight) {
      pendingFollowUp = true;
      return { ok: false, reason: "IN_FLIGHT" };
    }

    inFlight = true;
    notifyStatus("syncing", "");

    try {
      let createdNew = false;

      // Step 1: If no Gist ID yet, auto-discover existing private sync Gist in this GitHub account
      if (!gistId) {
        gistId = await findExistingGist(token);
      }

      // Step 2: Pull remote & Smart Merge if Gist exists
      if (gistId) {
        const fetched = await fetchGistData(token, gistId);
        if (fetched.notFound) {
          // Specified Gist ID was deleted -> fall back to search or create new
          gistId = await findExistingGist(token);
          if (gistId) {
            const retryFetch = await fetchGistData(token, gistId);
            if (retryFetch.payload) {
              window.IPASStorage.mergeFromRemote(retryFetch.payload);
            }
          }
        } else if (fetched.payload) {
          window.IPASStorage.mergeFromRemote(fetched.payload);
        }
      }

      // Step 3: Push merged payload back to cloud
      const mergedPayload = window.IPASStorage.getSyncablePayload();
      if (!gistId) {
        gistId = await createPrivateGist(token, mergedPayload);
        createdNew = true;
      } else {
        await patchGist(token, gistId, mergedPayload);
      }

      const now = Date.now();
      window.IPASStorage.updateSettings({
        syncEnabled: true,
        syncToken: token,
        syncGistId: gistId,
        lastSyncAt: now
      }, false);

      notifyStatus("synced", "");
      return { ok: true, gistId, createdNew, syncedAt: now };
    } catch (err) {
      const msg = err?.message || "網路連線異常，暫時儲存於本機";
      notifyStatus("error", msg);
      return { ok: false, error: msg };
    } finally {
      inFlight = false;
      if (pendingFollowUp) {
        pendingFollowUp = false;
        scheduleAutoSync(1500);
      }
    }
  }

  function scheduleAutoSync(delayMs = 4000) {
    const cfg = getCfg();
    if (!cfg.enabled || !cfg.auto || !cfg.token) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      syncNow();
    }, delayMs);
  }

  function disconnect() {
    if (debounceTimer) clearTimeout(debounceTimer);
    window.IPASStorage.updateSettings({
      syncEnabled: false,
      syncToken: "",
      syncGistId: "",
      lastSyncAt: 0
    }, false);
    notifyStatus("unconfigured", "");
  }

  function formatRelativeTime(ts) {
    if (!ts) return "尚未同步";
    const diffSec = Math.floor((Date.now() - ts) / 1000);
    if (diffSec < 15) return "剛剛";
    if (diffSec < 60) return `${diffSec} 秒前`;
    const min = Math.floor(diffSec / 60);
    if (min < 60) return `${min} 分鐘前`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr} 小時前`;
    return new Date(ts).toLocaleDateString("zh-TW");
  }

  function init(onMergedCallback) {
    // Subscribe to local data mutations -> auto debounced cloud push!
    window.IPASStorage.onChange(() => {
      scheduleAutoSync(4000);
    });

    // Also sync when user switches back to tab (e.g. came back from another computer!)
    document.addEventListener("visibilitychange", () => {
      const cfg = getCfg();
      if (!cfg.enabled || !cfg.auto || !cfg.token) return;
      if (document.visibilityState === "visible") {
        // Pull latest if > 30s since last sync
        if (Date.now() - (cfg.lastSyncAt || 0) > 30000) {
          syncNow().then(res => {
            if (res.ok && typeof onMergedCallback === "function") onMergedCallback();
          });
        }
      } else if (document.visibilityState === "hidden" && debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
        syncNow();
      }
    });

    const cfg = getCfg();
    if (cfg.enabled && cfg.token) {
      notifyStatus("idle", "");
      // Automatically pull & smart-merge on startup!
      syncNow().then(res => {
        if (res.ok && typeof onMergedCallback === "function") onMergedCallback();
      });
    } else {
      notifyStatus("unconfigured", "");
    }
  }

  return {
    init,
    syncNow,
    scheduleAutoSync,
    disconnect,
    onStatusChange,
    getStatus: () => ({ status, lastError, lastSyncAt: getLastSyncAt() }),
    formatRelativeTime,
    GIST_FILENAME
  };
})();
