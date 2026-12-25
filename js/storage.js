/* ==========================================================================
   Storage & Progress Persistence (localStorage + Smart Merge + JSON Backup)
   ========================================================================== */
window.IPASStorage = (function () {
  const KEY = "ipas_ai_study_hub_v1";
  const changeListeners = [];

  const DEFAULT_STATE = {
    answers: {},          // qid -> { attempts, correctCount, wrongCount, streak, lastCorrect, updatedAt }
    mistakes: {},         // qid -> { wrongCount, reviewStreak, addedAt, lastWrongAt }
    glossaryMastered: {}, // termId -> timestamp (or true)
    notes: {},            // key ('q:id' | 'g:id') -> string
    tags: {},             // key -> ['star', 'flag', 'pin']
    highlights: {},       // hlKey -> [{ start, end, color, snippet, itemKey, label }]
    resumeState: null,    // { mode, title, qIds, currentIdx, subject, savedAt }
    scheduleChecks: {},   // taskId -> timestamp (or true)
    dailyLog: {},         // 'YYYY-MM-DD' -> number of questions answered
    examHistory: [],      // [{ id, title, subject, mode, score, correct, total, passed, date }]
    // Fine-grained timestamps & tombstones for lossless two-way Smart Merge across computers
    syncMeta: {
      noteTimes: {},      // itemKey -> ms
      tagTimes: {},       // itemKey -> ms
      hlTimes: {},        // hlKey -> ms
      mistakeRemoved: {}, // qid -> ms
      glossTimes: {},     // termId -> { val: bool, ts: ms }
      schedTimes: {},     // taskId -> { val: bool, ts: ms }
      updatedAt: 0
    },
    settings: {
      theme: "light",
      font: "normal",
      primaryExamDate: "2027-03-20",
      interExamDate: "2027-05-22",
      interTrack: "L22",  // 'L22' (數據分析) | 'L23' (機器學習) | 'BOTH'
      aiProvider: "gemini",
      aiApiKey: "",
      aiModel: "gemini-2.5-flash",
      aiBaseUrl: "https://api.openai.com/v1",
      // Cloud sync local-only credentials (NEVER uploaded to cloud Gist!)
      syncEnabled: false,
      syncAuto: true,
      syncToken: "",
      syncGistId: "",
      lastSyncAt: 0
    }
  };

  function deepMerge(target, source) {
    const out = Object.assign({}, target);
    if (!source || typeof source !== "object") return out;
    for (const k of Object.keys(source)) {
      if (source[k] && typeof source[k] === "object" && !Array.isArray(source[k]) && target[k] && typeof target[k] === "object" && !Array.isArray(target[k])) {
        out[k] = deepMerge(target[k], source[k]);
      } else {
        out[k] = source[k];
      }
    }
    return out;
  }

  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
      return deepMerge(JSON.parse(JSON.stringify(DEFAULT_STATE)), JSON.parse(raw));
    } catch (e) {
      console.warn("Storage load failed:", e);
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  }

  function save(notifySync = true) {
    try {
      if (notifySync) {
        state.syncMeta.updatedAt = Date.now();
      }
      localStorage.setItem(KEY, JSON.stringify(state));
      if (notifySync) {
        for (const fn of changeListeners) {
          try { fn(state); } catch (_) {}
        }
      }
    } catch (e) {
      console.warn("Storage save failed:", e);
    }
  }

  function onChange(fn) {
    if (typeof fn === "function") changeListeners.push(fn);
  }

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function recordAnswer(qid, isCorrect) {
    const now = Date.now();
    const prev = state.answers[qid] || { attempts: 0, correctCount: 0, wrongCount: 0, streak: 0 };
    prev.attempts += 1;
    if (isCorrect) {
      prev.correctCount += 1;
      prev.streak = (prev.streak || 0) + 1;
    } else {
      prev.wrongCount += 1;
      prev.streak = 0;
    }
    prev.lastCorrect = isCorrect;
    prev.updatedAt = now;
    state.answers[qid] = prev;

    // Update mistake queue
    if (!isCorrect) {
      const m = state.mistakes[qid] || { wrongCount: 0, reviewStreak: 0, addedAt: now };
      m.wrongCount += 1;
      m.reviewStreak = 0;
      m.lastWrongAt = now;
      state.mistakes[qid] = m;
      delete state.syncMeta.mistakeRemoved[qid];
    } else if (state.mistakes[qid]) {
      state.mistakes[qid].reviewStreak = (state.mistakes[qid].reviewStreak || 0) + 1;
      state.mistakes[qid].lastReviewAt = now;
      if (state.mistakes[qid].reviewStreak >= 2) {
        delete state.mistakes[qid];
        state.syncMeta.mistakeRemoved[qid] = now;
      }
    }

    const td = todayStr();
    state.dailyLog[td] = (state.dailyLog[td] || 0) + 1;
    save(true);
  }

  function removeMistake(qid) {
    delete state.mistakes[qid];
    state.syncMeta.mistakeRemoved[qid] = Date.now();
    save(true);
  }

  function toggleGlossaryMastered(termId) {
    const now = Date.now();
    let val;
    if (state.glossaryMastered[termId]) {
      delete state.glossaryMastered[termId];
      val = false;
    } else {
      state.glossaryMastered[termId] = true;
      val = true;
    }
    state.syncMeta.glossTimes[termId] = { val, ts: now };
    save(true);
    return val;
  }

  function setNote(itemKey, text) {
    const trimmed = (text || "").trim();
    if (!trimmed) delete state.notes[itemKey];
    else state.notes[itemKey] = text;
    state.syncMeta.noteTimes[itemKey] = Date.now();
    save(true);
  }

  function toggleTag(itemKey, tagName) {
    const list = state.tags[itemKey] ? [...state.tags[itemKey]] : [];
    const idx = list.indexOf(tagName);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(tagName);
    if (list.length === 0) delete state.tags[itemKey];
    else state.tags[itemKey] = list;
    state.syncMeta.tagTimes[itemKey] = Date.now();
    save(true);
    return list.includes(tagName);
  }

  function getTags(itemKey) {
    return state.tags[itemKey] || [];
  }

  function setHighlights(hlKey, ranges) {
    if (!ranges || ranges.length === 0) delete state.highlights[hlKey];
    else state.highlights[hlKey] = ranges;
    state.syncMeta.hlTimes[hlKey] = Date.now();
    save(true);
  }

  function getHighlights(hlKey) {
    return state.highlights[hlKey] || [];
  }

  function saveResume(resumeObj) {
    state.resumeState = Object.assign({}, resumeObj, { savedAt: Date.now() });
    save(true);
  }

  function toggleScheduleTask(taskId) {
    const now = Date.now();
    let val;
    if (state.scheduleChecks[taskId]) {
      delete state.scheduleChecks[taskId];
      val = false;
    } else {
      state.scheduleChecks[taskId] = true;
      val = true;
    }
    state.syncMeta.schedTimes[taskId] = { val, ts: now };
    save(true);
    return val;
  }

  function addExamHistory(entry) {
    state.examHistory.unshift(Object.assign({ date: new Date().toISOString() }, entry));
    if (state.examHistory.length > 50) state.examHistory.length = 50;
    save(true);
  }

  function updateSettings(partial, triggerCloudSync = true) {
    state.settings = Object.assign({}, state.settings, partial);
    save(triggerCloudSync);
  }

  /**
   * Build a sanitized payload safe for cloud sync (NEVER includes API keys or GitHub Token!).
   */
  function getSyncablePayload() {
    const safeSettings = {
      primaryExamDate: state.settings.primaryExamDate,
      interExamDate: state.settings.interExamDate,
      interTrack: state.settings.interTrack
    };
    return {
      app: "ipas-ai-study-hub",
      version: 2,
      syncedAt: Date.now(),
      data: {
        answers: state.answers,
        mistakes: state.mistakes,
        glossaryMastered: state.glossaryMastered,
        notes: state.notes,
        tags: state.tags,
        highlights: state.highlights,
        resumeState: state.resumeState,
        scheduleChecks: state.scheduleChecks,
        dailyLog: state.dailyLog,
        examHistory: state.examHistory,
        syncMeta: state.syncMeta,
        settings: safeSettings
      }
    };
  }

  /**
   * Lossless two-way Smart Merge between local state and remote cloud payload.
   * Never drops notes/highlights/answers from either computer!
   */
  function mergeFromRemote(remoteWrapped) {
    const remote = remoteWrapped && remoteWrapped.data ? remoteWrapped.data : remoteWrapped;
    if (!remote || typeof remote !== "object") return false;
    const rMeta = remote.syncMeta || {};
    const lMeta = state.syncMeta || {};

    // 1. Answers: merge per question ID using latest updatedAt + max counters
    const allQids = new Set([...Object.keys(state.answers || {}), ...Object.keys(remote.answers || {})]);
    for (const qid of allQids) {
      const la = state.answers[qid];
      const ra = remote.answers?.[qid];
      if (!la && ra) {
        state.answers[qid] = Object.assign({}, ra);
      } else if (la && ra) {
        const newer = (ra.updatedAt || 0) >= (la.updatedAt || 0) ? ra : la;
        state.answers[qid] = {
          attempts: Math.max(la.attempts || 0, ra.attempts || 0),
          correctCount: Math.max(la.correctCount || 0, ra.correctCount || 0),
          wrongCount: Math.max(la.wrongCount || 0, ra.wrongCount || 0),
          streak: newer.streak || 0,
          lastCorrect: newer.lastCorrect,
          updatedAt: Math.max(la.updatedAt || 0, ra.updatedAt || 0)
        };
      }
    }

    // 2. Mistakes: respect latest wrong timestamp vs removal tombstone
    const lRem = lMeta.mistakeRemoved || {};
    const rRem = rMeta.mistakeRemoved || {};
    const allMids = new Set([
      ...Object.keys(state.mistakes || {}),
      ...Object.keys(remote.mistakes || {}),
      ...Object.keys(lRem),
      ...Object.keys(rRem)
    ]);
    for (const qid of allMids) {
      const lm = state.mistakes[qid];
      const rm = remote.mistakes?.[qid];
      const remTs = Math.max(lRem[qid] || 0, rRem[qid] || 0);
      const wrongTs = Math.max(lm?.lastWrongAt || lm?.addedAt || 0, rm?.lastWrongAt || rm?.addedAt || 0);
      if (remTs > 0) state.syncMeta.mistakeRemoved[qid] = remTs;

      if (remTs >= wrongTs && remTs > 0) {
        delete state.mistakes[qid];
      } else if (lm || rm) {
        const latestRev = Math.max(lm?.lastReviewAt || 0, rm?.lastReviewAt || 0);
        const streakPick = (rm?.lastReviewAt || 0) > (lm?.lastReviewAt || 0) ? rm : (lm || rm);
        state.mistakes[qid] = {
          wrongCount: Math.max(lm?.wrongCount || 0, rm?.wrongCount || 0),
          reviewStreak: (lm && rm && wrongTs > latestRev) ? 0 : Math.max(streakPick?.reviewStreak || 0, 0),
          addedAt: Math.min(lm?.addedAt || wrongTs, rm?.addedAt || wrongTs),
          lastWrongAt: wrongTs,
          lastReviewAt: latestRev
        };
      }
    }

    // 3. Glossary Mastered (timestamp-aware)
    const lGT = lMeta.glossTimes || {};
    const rGT = rMeta.glossTimes || {};
    const allGids = new Set([
      ...Object.keys(state.glossaryMastered || {}),
      ...Object.keys(remote.glossaryMastered || {}),
      ...Object.keys(lGT),
      ...Object.keys(rGT)
    ]);
    for (const id of allGids) {
      const lt = lGT[id]?.ts || (state.glossaryMastered[id] ? 1 : 0);
      const rt = rGT[id]?.ts || (remote.glossaryMastered?.[id] ? 1 : 0);
      const winner = rt > lt ? (rGT[id] ? rGT[id].val : !!remote.glossaryMastered?.[id]) : (lGT[id] ? lGT[id].val : !!state.glossaryMastered[id]);
      if (winner) state.glossaryMastered[id] = true;
      else delete state.glossaryMastered[id];
      if (Math.max(lt, rt) > 1) {
        state.syncMeta.glossTimes[id] = { val: winner, ts: Math.max(lt, rt) };
      }
    }

    // 4. Schedule Checks (timestamp-aware)
    const lST = lMeta.schedTimes || {};
    const rST = rMeta.schedTimes || {};
    const allTids = new Set([
      ...Object.keys(state.scheduleChecks || {}),
      ...Object.keys(remote.scheduleChecks || {}),
      ...Object.keys(lST),
      ...Object.keys(rST)
    ]);
    for (const id of allTids) {
      const lt = lST[id]?.ts || (state.scheduleChecks[id] ? 1 : 0);
      const rt = rST[id]?.ts || (remote.scheduleChecks?.[id] ? 1 : 0);
      const winner = rt > lt ? (rST[id] ? rST[id].val : !!remote.scheduleChecks?.[id]) : (lST[id] ? lST[id].val : !!state.scheduleChecks[id]);
      if (winner) state.scheduleChecks[id] = true;
      else delete state.scheduleChecks[id];
      if (Math.max(lt, rt) > 1) {
        state.syncMeta.schedTimes[id] = { val: winner, ts: Math.max(lt, rt) };
      }
    }

    // 5. Notes (per-key latest timestamp wins; preserves non-conflicting notes on both devices)
    const lNT = lMeta.noteTimes || {};
    const rNT = rMeta.noteTimes || {};
    const allNkeys = new Set([
      ...Object.keys(state.notes || {}),
      ...Object.keys(remote.notes || {}),
      ...Object.keys(lNT),
      ...Object.keys(rNT)
    ]);
    for (const k of allNkeys) {
      const lt = lNT[k] || (state.notes[k] ? 1 : 0);
      const rt = rNT[k] || (remote.notes?.[k] ? 1 : 0);
      if (rt > lt) {
        if (remote.notes && remote.notes[k]) state.notes[k] = remote.notes[k];
        else delete state.notes[k];
        state.syncMeta.noteTimes[k] = rt;
      }
    }

    // 6. Tags (per-key latest timestamp wins)
    const lTT = lMeta.tagTimes || {};
    const rTT = rMeta.tagTimes || {};
    const allTagKeys = new Set([
      ...Object.keys(state.tags || {}),
      ...Object.keys(remote.tags || {}),
      ...Object.keys(lTT),
      ...Object.keys(rTT)
    ]);
    for (const k of allTagKeys) {
      const lt = lTT[k] || (state.tags[k]?.length ? 1 : 0);
      const rt = rTT[k] || (remote.tags?.[k]?.length ? 1 : 0);
      if (rt > lt) {
        if (remote.tags && remote.tags[k]?.length) state.tags[k] = [...remote.tags[k]];
        else delete state.tags[k];
        state.syncMeta.tagTimes[k] = rt;
      }
    }

    // 7. Highlights (per-hlKey latest timestamp wins)
    const lHT = lMeta.hlTimes || {};
    const rHT = rMeta.hlTimes || {};
    const allHkeys = new Set([
      ...Object.keys(state.highlights || {}),
      ...Object.keys(remote.highlights || {}),
      ...Object.keys(lHT),
      ...Object.keys(rHT)
    ]);
    for (const k of allHkeys) {
      const lt = lHT[k] || (state.highlights[k]?.length ? 1 : 0);
      const rt = rHT[k] || (remote.highlights?.[k]?.length ? 1 : 0);
      if (rt > lt) {
        if (remote.highlights && remote.highlights[k]?.length) state.highlights[k] = JSON.parse(JSON.stringify(remote.highlights[k]));
        else delete state.highlights[k];
        state.syncMeta.hlTimes[k] = rt;
      }
    }

    // 8. Daily Log (max per day)
    for (const [day, cnt] of Object.entries(remote.dailyLog || {})) {
      state.dailyLog[day] = Math.max(state.dailyLog[day] || 0, cnt || 0);
    }

    // 9. Exam History (union deduplicated by date+title, newest first)
    const seenHist = new Set();
    const combinedHist = [...(state.examHistory || []), ...(remote.examHistory || [])]
      .filter(h => {
        const sig = `${h.date}|${h.title}|${h.score}`;
        if (seenHist.has(sig)) return false;
        seenHist.add(sig);
        return true;
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 50);
    state.examHistory = combinedHist;

    // 10. Resume State (keep whichever was saved more recently!)
    if (remote.resumeState && (!state.resumeState || (remote.resumeState.savedAt || 0) > (state.resumeState.savedAt || 0))) {
      state.resumeState = JSON.parse(JSON.stringify(remote.resumeState));
    }

    // 11. Safe exam settings (never touch local tokens or API keys!)
    if (remote.settings) {
      if ((rMeta.updatedAt || 0) > (lMeta.updatedAt || 0)) {
        if (remote.settings.primaryExamDate) state.settings.primaryExamDate = remote.settings.primaryExamDate;
        if (remote.settings.interExamDate) state.settings.interExamDate = remote.settings.interExamDate;
        if (remote.settings.interTrack) state.settings.interTrack = remote.settings.interTrack;
      }
    }

    state.syncMeta.updatedAt = Math.max(lMeta.updatedAt || 0, rMeta.updatedAt || 0);
    save(false); // do not re-trigger outbound debounce loop
    return true;
  }

  function exportJSON() {
    return JSON.stringify({
      exportedAt: new Date().toISOString(),
      app: "ipas-ai-study-hub",
      version: 2,
      data: getSyncablePayload().data
    }, null, 2);
  }

  function importJSON(jsonStr, useSmartMerge = true) {
    const parsed = JSON.parse(jsonStr);
    const incoming = parsed.data || parsed;
    if (!incoming || typeof incoming !== "object" || !incoming.answers) {
      throw new Error("備份檔格式不正確");
    }
    if (useSmartMerge) {
      mergeFromRemote({ data: incoming });
      save(true);
    } else {
      // Preserve local credentials on full overwrite
      const creds = {
        aiApiKey: state.settings.aiApiKey,
        syncToken: state.settings.syncToken,
        syncGistId: state.settings.syncGistId,
        syncEnabled: state.settings.syncEnabled,
        syncAuto: state.settings.syncAuto
      };
      state = deepMerge(JSON.parse(JSON.stringify(DEFAULT_STATE)), incoming);
      Object.assign(state.settings, creds);
      save(true);
    }
    return true;
  }

  function resetAll() {
    const creds = {
      syncToken: state.settings.syncToken,
      syncGistId: state.settings.syncGistId,
      syncEnabled: false
    };
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    Object.assign(state.settings, creds);
    save(false);
  }

  function getStudyStreak() {
    let streak = 0;
    const d = new Date();
    for (let i = 0; i < 365; i++) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const key = `${y}-${m}-${day}`;
      if ((state.dailyLog[key] || 0) > 0) {
        streak++;
      } else if (i > 0) {
        break;
      }
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }

  return {
    getState: () => state,
    save,
    onChange,
    todayStr,
    recordAnswer,
    removeMistake,
    toggleGlossaryMastered,
    setNote,
    toggleTag,
    getTags,
    setHighlights,
    getHighlights,
    saveResume,
    toggleScheduleTask,
    addExamHistory,
    updateSettings,
    getSyncablePayload,
    mergeFromRemote,
    exportJSON,
    importJSON,
    resetAll,
    getStudyStreak
  };
})();
