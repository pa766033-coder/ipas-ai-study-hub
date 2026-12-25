/* ==========================================================================
   iPAS AI 應用規劃師全方位備考系統 — Main Application Controller
   ========================================================================== */
(function () {
  const SUBJECTS = {
    L11: { code: "L11", level: "初級", short: "初級 科一", name: "人工智慧基礎概論", timeMin: 75, color: "blue" },
    L12: { code: "L12", level: "初級", short: "初級 科二", name: "生成式AI應用與規劃", timeMin: 75, color: "blue" },
    L21: { code: "L21", level: "中級", short: "中級 科一(必考)", name: "人工智慧技術應用與規劃", timeMin: 90, color: "purple" },
    L22: { code: "L22", level: "中級", short: "中級 科二(數據)", name: "大數據處理分析與應用", timeMin: 90, color: "purple" },
    L23: { code: "L23", level: "中級", short: "中級 科三(機學)", name: "機器學習技術與應用", timeMin: 90, color: "purple" }
  };

  const LETTERS = ["A", "B", "C", "D"];
  const esc = (s) => window.IPASHighlighter.escapeHtml(s);

  // Chinese IME-safe search binder that preserves focus and caret after re-render
  function bindSafeSearch(id, onValue) {
    const el = document.getElementById(id);
    if (!el) return;
    let composing = false;
    el.addEventListener("compositionstart", () => { composing = true; });
    el.addEventListener("compositionend", () => {
      composing = false;
      trigger();
    });
    el.addEventListener("input", () => {
      if (!composing) trigger();
    });
    function trigger() {
      const val = el.value;
      const pos = el.selectionStart || val.length;
      onValue(val);
      const next = document.getElementById(id);
      if (next) {
        next.focus();
        try { next.setSelectionRange(pos, pos); } catch (_) {}
      }
    }
  }

  // Unified data accessors
  function getGlossary() { return window.IPAS_GLOSSARY || []; }
  function getOfficial() { return window.IPAS_OFFICIAL || []; }
  function getMock(subj) {
    const map = {
      L11: window.IPAS_MOCK_L11 || [],
      L12: window.IPAS_MOCK_L12 || [],
      L21: window.IPAS_MOCK_L21 || [],
      L22: window.IPAS_MOCK_L22 || [],
      L23: window.IPAS_MOCK_L23 || []
    };
    if (subj && map[subj]) return map[subj];
    return [...map.L11, ...map.L12, ...map.L21, ...map.L22, ...map.L23];
  }

  let _qIndex = null;
  function getQuestionById(id) {
    if (!_qIndex) {
      _qIndex = new Map();
      for (const q of getOfficial()) _qIndex.set(q.id, q);
      for (const q of getMock()) _qIndex.set(q.id, q);
    }
    return _qIndex.get(id) || null;
  }

  function getAnswerIndex(q) {
    if (typeof q.answer === "number") return q.answer;
    const idx = LETTERS.indexOf(String(q.answer || "A").toUpperCase());
    return idx >= 0 ? idx : 0;
  }

  // Fisher-Yates shuffle for options (every draw re-randomizes option order!)
  function createShuffledOptions(q) {
    const arr = (q.options || []).map((text, origIdx) => ({ origIdx, text }));
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const ansOrig = getAnswerIndex(q);
    const correctDisplayIdx = arr.findIndex(o => o.origIdx === ansOrig);
    return { shuffled: arr, correctDisplayIdx };
  }

  // App Runtime State
  let currentView = "dashboard";
  let glossaryFilter = { q: "", subject: "ALL", category: "ALL", mastery: "ALL", sort: "freq" };
  let glossaryLimit = 40;
  let officialFilter = { subject: "L11", session: "ALL", status: "ALL", q: "" };
  let mockFilter = { subject: "L11", topic: "ALL", difficulty: "ALL", status: "ALL", q: "" };
  let notesFilter = { tab: "ALL", color: "ALL", tag: "ALL", q: "" };

  // Active Quiz Session
  let quiz = null;
  // {
  //   mode: 'practice' | 'timed',
  //   source: 'official' | 'mock' | 'mistakes' | 'custom',
  //   title: string,
  //   subject: string,
  //   questions: [qObj],
  //   idx: 0,
  //   optionMaps: { [qid]: { shuffled, correctDisplayIdx } },
  //   userChoices: { [qid]: displayIdx },
  //   submitted: false, // for timed mode
  //   timerSec: 0,
  //   timerId: null,
  //   showPalette: false
  // }

  function toast(msg) {
    const c = document.getElementById("toastContainer");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function daysUntil(dateStr) {
    if (!dateStr) return 0;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const target = new Date(dateStr + "T00:00:00");
    return Math.max(0, Math.ceil((target - now) / 86400000));
  }

  function applyThemeAndFont() {
    const s = window.IPASStorage.getState().settings;
    document.documentElement.setAttribute("data-theme", s.theme || "light");
    document.documentElement.setAttribute("data-font", s.font || "normal");
    const themeBtn = document.getElementById("themeToggleBtn");
    if (themeBtn) themeBtn.textContent = s.theme === "dark" ? "☀️ 明亮模式" : "🌙 護眼模式";
    const fontBtn = document.getElementById("fontToggleBtn");
    if (fontBtn) {
      const labels = { normal: "A 字體：標準", large: "A+ 字體：舒適", xlarge: "A++ 字體：特大" };
      fontBtn.textContent = labels[s.font] || "A 字體：標準";
    }
  }

  function updateSidebarBadges() {
    const st = window.IPASStorage.getState();
    const gEl = document.getElementById("navGlossaryCount");
    const oEl = document.getElementById("navOfficialCount");
    const mEl = document.getElementById("navMockCount");
    const errEl = document.getElementById("navMistakeCount");
    const nEl = document.getElementById("navNotesCount");

    if (gEl) gEl.textContent = getGlossary().length;
    if (oEl) oEl.textContent = getOfficial().length;
    if (mEl) mEl.textContent = getMock().length;
    if (errEl) errEl.textContent = Object.keys(st.mistakes).length;

    const hlCount = Object.values(st.highlights).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0);
    const noteCount = Object.keys(st.notes).length;
    const tagCount = Object.keys(st.tags).length;
    if (nEl) nEl.textContent = hlCount + noteCount + tagCount;

    // Sidebar countdown
    const cd = document.getElementById("sidebarCountdown");
    if (cd) {
      const d1 = daysUntil(st.settings.primaryExamDate);
      const d2 = daysUntil(st.settings.interExamDate);
      cd.innerHTML = `
        <div>🎯 初級倒數 <strong>${d1}</strong> 天 <span style="opacity:.7">(${st.settings.primaryExamDate})</span></div>
        <div>🏆 中級倒數 <strong>${d2}</strong> 天 <span style="opacity:.7">(${st.settings.interExamDate})</span></div>
      `;
    }

    // Quick resume button
    const rBtn = document.getElementById("quickResumeBtn");
    if (rBtn) {
      if (st.resumeState && st.resumeState.qIds && st.resumeState.qIds.length > 0 && !quiz) {
        rBtn.style.display = "inline-flex";
        rBtn.textContent = `▶ 接續：${st.resumeState.title.slice(0, 14)} (${st.resumeState.currentIdx + 1}/${st.resumeState.qIds.length})`;
      } else {
        rBtn.style.display = "none";
      }
    }
  }

  function clearQuizTimer() {
    if (quiz && quiz.timerId) {
      clearInterval(quiz.timerId);
      quiz.timerId = null;
    }
  }

  function navigate(view, opts = {}) {
    clearQuizTimer();
    quiz = null;
    currentView = view;

    if (view === "glossary") {
      if (opts.subject) glossaryFilter.subject = opts.subject;
      if (opts.category) glossaryFilter.category = opts.category;
      if (opts.q !== undefined) glossaryFilter.q = opts.q;
      glossaryLimit = 40;
    } else if (view === "official") {
      if (opts.subject) officialFilter.subject = opts.subject;
      if (opts.session) officialFilter.session = opts.session;
    } else if (view === "mock") {
      if (opts.subject) mockFilter.subject = opts.subject;
      if (opts.topic) mockFilter.topic = opts.topic;
    }

    document.querySelectorAll("#mainNav .nav-item").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-view") === view);
    });
    document.getElementById("sidebar")?.classList.remove("open");

    const titles = {
      dashboard: ["學習總覽", "掌握 2027 初級・中級備考進度、接續上次複習與各科答題分析"],
      glossary: ["專有名詞白話百科", "收錄歷屆考古題所有專有名詞 × 生活化白話解釋 × 支援自由畫線與筆記"],
      official: ["歷屆考古題練習", "經濟部 iPAS 官網 114–115 年完整公告試題（950 題）｜選項每次隨機重排"],
      mock: ["300 題模擬試題特訓", "依官方考綱與考古題型設計，初・中級 5 科各 300 題（共 1,500 題）即時 AI 解析"],
      mistakes: ["錯題本與智慧複習", "答錯自動收錄，連續答對 2 次即自動移出，專攻你的觀念盲點"],
      notes: ["畫線、筆記與收藏總覽", "集中複習所有螢光筆畫線片段、個人筆記與星號標記重點"],
      schedule: ["2027 備考進度規劃表", "2026/12/20 起跑 → 2027年3月初級上榜 → 2027年5月中級衝刺"],
      settings: ["雲端同步、AI 家教與資料備份", "設定 GitHub 私有 Gist 跨電腦自動同步、線上 AI 追問與 JSON 進度備份"]
    };
    const [t, sub] = titles[view] || ["iPAS 備考系統", ""];
    document.getElementById("viewTitle").textContent = t;
    document.getElementById("viewSubtitle").textContent = sub;

    render();
    updateSidebarBadges();
    window.scrollTo({ top: 0, behavior: "instant" });

    // Optional auto-start timed exam if triggered from schedule
    if (opts.timed && (view === "official" || view === "mock")) {
      if (view === "official" && opts.session) {
        const list = getOfficial().filter(q => q.subject === officialFilter.subject && q.session === opts.session);
        if (list.length) startQuizSession(list, `${officialFilter.subject} ${opts.session} 全真模擬`, "timed", "official", officialFilter.subject);
      } else if (view === "mock") {
        const list = getMock(mockFilter.subject).slice(0, 50);
        if (list.length) startQuizSession(list, `${mockFilter.subject} 第1回限時模擬考`, "timed", "mock", mockFilter.subject);
      }
    }
  }

  function render() {
    const area = document.getElementById("contentArea");
    if (quiz) {
      renderQuizView(area);
      return;
    }
    switch (currentView) {
      case "dashboard": renderDashboard(area); break;
      case "glossary": renderGlossary(area); break;
      case "official": renderOfficialHub(area); break;
      case "mock": renderMockHub(area); break;
      case "mistakes": renderMistakesHub(area); break;
      case "notes": renderNotesHub(area); break;
      case "schedule": renderSchedule(area); break;
      case "settings": renderSettings(area); break;
      default: renderDashboard(area);
    }
  }

  /* ========================================================================
     1. DASHBOARD VIEW
     ======================================================================== */
  function renderDashboard(area) {
    const st = window.IPASStorage.getState();
    const allOff = getOfficial();
    const allMock = getMock();
    const allQ = [...allOff, ...allMock];
    const glossary = getGlossary();

    let totalAnswered = 0, totalCorrect = 0, totalAttempts = 0;
    for (const q of allQ) {
      const a = st.answers[q.id];
      if (a && a.attempts > 0) {
        totalAnswered++;
        totalCorrect += a.correctCount;
        totalAttempts += a.attempts;
      }
    }
    const accuracy = totalAttempts ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
    const mistakeCount = Object.keys(st.mistakes).length;
    const masteredGloss = Object.keys(st.glossaryMastered).length;
    const streak = window.IPASStorage.getStudyStreak();
    const todayCount = st.dailyLog[window.IPASStorage.todayStr()] || 0;

    const d1 = daysUntil(st.settings.primaryExamDate);
    const d2 = daysUntil(st.settings.interExamDate);

    // Resume banner
    const r = st.resumeState;
    const resumeHtml = (r && r.qIds && r.qIds.length)
      ? `<div class="hero-banner">
          <div>
            <h3>👋 歡迎回來！上次複習進度已自動保存</h3>
            <p>上次練習：<strong>${esc(r.title)}</strong>（停在第 ${r.currentIdx + 1} / ${r.qIds.length} 題）｜今日已作答 ${todayCount} 題，連續學習 ${streak} 天</p>
          </div>
          <button class="btn btn-white" id="dashResumeBtn">▶ 立即接續上次複習</button>
        </div>`
      : `<div class="hero-banner">
          <div>
            <h3>🚀 準備好迎戰 2027 iPAS 初級＋中級 AI 應用規劃師了嗎？</h3>
            <p>已收錄官網 ${allOff.length} 題歷屆考古題、${glossary.length} 個白話專有名詞，以及 5 科共 ${allMock.length} 題模擬試題。每次答題自動存檔，隨時接續！</p>
          </div>
          <button class="btn btn-white" id="dashStartScheduleBtn">📅 查看 22 週進度規劃表</button>
        </div>`;

    // Subject cards
    const subjCards = Object.values(SUBJECTS).map(s => {
      const offQs = allOff.filter(q => q.subject === s.code);
      const mockQs = getMock(s.code);
      const offDone = offQs.filter(q => st.answers[q.id]?.attempts > 0).length;
      const mockDone = mockQs.filter(q => st.answers[q.id]?.attempts > 0).length;
      let att = 0, cor = 0;
      for (const q of [...offQs, ...mockQs]) {
        const a = st.answers[q.id];
        if (a) { att += a.attempts; cor += a.correctCount; }
      }
      const acc = att ? Math.round((cor / att) * 100) : 0;
      const offPct = offQs.length ? Math.round((offDone / offQs.length) * 100) : 0;
      const mockPct = mockQs.length ? Math.round((mockDone / mockQs.length) * 100) : 0;

      return `
        <div class="card">
          <div class="row-between" style="margin-bottom:8px;">
            <span class="badge ${s.color}">${s.short} · ${s.code}</span>
            <span style="font-size:13px;font-weight:700;color:${acc >= 70 ? "var(--success)" : "var(--text-muted)"}">正確率 ${att ? acc + "%" : "尚無紀錄"}</span>
          </div>
          <h4 style="margin:0 0 12px;font-size:16px;">${s.name}</h4>
          <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:4px;">歷屆考古題：${offDone} / ${offQs.length} 題 (${offPct}%)</div>
          <div class="progress-track" style="margin-bottom:10px;"><div class="progress-fill" style="width:${offPct}%"></div></div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:4px;">300 題模擬庫：${mockDone} / ${mockQs.length} 題 (${mockPct}%)</div>
          <div class="progress-track" style="margin-bottom:14px;"><div class="progress-fill success" style="width:${mockPct}%"></div></div>
          <div class="row">
            <button class="btn btn-outline btn-sm" data-jump-off="${s.code}">📜 練考古題</button>
            <button class="btn btn-primary btn-sm" data-jump-mock="${s.code}">🚀 練 300 模擬</button>
            <button class="btn btn-ghost btn-sm" data-jump-gloss="${s.code}">📖 查名詞</button>
          </div>
        </div>
      `;
    }).join("");

    // Recent mock history
    const histRows = (st.examHistory || []).slice(0, 6).map(h => `
      <div class="row-between" style="padding:10px 12px;background:var(--surface-alt);border-radius:9px;">
        <div>
          <strong>${esc(h.title)}</strong>
          <div style="font-size:12px;color:var(--text-soft)">${new Date(h.date).toLocaleString("zh-TW")}</div>
        </div>
        <div class="row">
          <span class="badge ${h.score >= 70 ? "green" : "red"}">${h.score} 分 (${h.correct}/${h.total}) ${h.score >= 70 ? "及格" : "待加強"}</span>
        </div>
      </div>
    `).join("");

    area.innerHTML = `
      <div class="stack">
        ${resumeHtml}

        <div class="grid-2">
          <div class="countdown-card primary">
            <div>
              <span class="badge blue">2027年3月目標</span>
              <h4 style="margin:6px 0 2px;font-size:16px;">iPAS 初級 AI 應用規劃師</h4>
              <div style="font-size:12.5px;color:var(--text-soft)">科目：L11 + L12｜預計考期：${st.settings.primaryExamDate}</div>
            </div>
            <div style="text-align:right;">
              <div class="countdown-days">${d1}</div>
              <div style="font-size:12px;color:var(--text-soft)">剩餘天數</div>
            </div>
          </div>
          <div class="countdown-card indigo">
            <div>
              <span class="badge purple">2027年5月目標</span>
              <h4 style="margin:6px 0 2px;font-size:16px;">iPAS 中級 AI 應用規劃師</h4>
              <div style="font-size:12.5px;color:var(--text-soft)">科目：L21 + ${st.settings.interTrack === "L23" ? "L23 機器學習" : st.settings.interTrack === "BOTH" ? "L22 + L23 雙修" : "L22 數據分析"}｜預計考期：${st.settings.interExamDate}</div>
            </div>
            <div style="text-align:right;">
              <div class="countdown-days">${d2}</div>
              <div style="font-size:12px;color:var(--text-soft)">剩餘天數</div>
            </div>
          </div>
        </div>

        <div class="grid-4">
          <div class="stat-card">
            <span class="stat-label">已刷不重複題數</span>
            <span class="stat-value">${totalAnswered} <span style="font-size:14px;color:var(--text-soft)">/ ${allQ.length}</span></span>
            <span class="stat-sub">今日作答 ${todayCount} 題 · 連續 ${streak} 天</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">累計平均正確率</span>
            <span class="stat-value" style="color:${accuracy >= 70 ? "var(--success)" : "var(--primary)"}">${accuracy}%</span>
            <span class="stat-sub">及格標準：70 分（建議目標 80%+）</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">待消滅錯題本</span>
            <span class="stat-value" style="color:${mistakeCount > 0 ? "var(--danger)" : "var(--success)"}">${mistakeCount}</span>
            <span class="stat-sub">${mistakeCount > 0 ? "答對 2 次即自動移出" : "目前零錯題！太棒了"}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">專有名詞白話熟記</span>
            <span class="stat-value">${masteredGloss} <span style="font-size:14px;color:var(--text-soft)">/ ${glossary.length}</span></span>
            <span class="stat-sub">收錄歷屆考過所有重點專有名詞</span>
          </div>
        </div>

        <div>
          <div class="row-between" style="margin-bottom:12px;">
            <h3 style="margin:0;font-size:17px;">📚 五大考科掌握度總覽</h3>
            ${mistakeCount > 0 ? `<button class="btn btn-danger btn-sm" id="dashMistakeBtn">🔥 立即複習 ${mistakeCount} 題錯題</button>` : ""}
          </div>
          <div class="grid-3">${subjCards}</div>
        </div>

        ${histRows ? `
          <div class="card">
            <h3 style="margin:0 0 12px;font-size:16px;">📊 近期限時模擬考成績紀錄</h3>
            <div class="stack" style="gap:8px;">${histRows}</div>
          </div>
        ` : ""}
      </div>
    `;

    document.getElementById("dashResumeBtn")?.addEventListener("click", resumeLastSession);
    document.getElementById("dashStartScheduleBtn")?.addEventListener("click", () => navigate("schedule"));
    document.getElementById("dashMistakeBtn")?.addEventListener("click", () => navigate("mistakes"));
    area.querySelectorAll("[data-jump-off]").forEach(b => b.addEventListener("click", () => navigate("official", { subject: b.dataset.jumpOff })));
    area.querySelectorAll("[data-jump-mock]").forEach(b => b.addEventListener("click", () => navigate("mock", { subject: b.dataset.jumpMock })));
    area.querySelectorAll("[data-jump-gloss]").forEach(b => b.addEventListener("click", () => navigate("glossary", { subject: b.dataset.jumpGloss })));
  }

  function resumeLastSession() {
    const r = window.IPASStorage.getState().resumeState;
    if (!r || !r.qIds || !r.qIds.length) {
      toast("目前尚無可接續的複習紀錄");
      return;
    }
    const qs = r.qIds.map(id => getQuestionById(id)).filter(Boolean);
    if (!qs.length) {
      toast("找不到上次的題目紀錄");
      return;
    }
    startQuizSession(qs, r.title, "practice", r.source || "official", r.subject || "ALL", Math.min(r.currentIdx || 0, qs.length - 1));
  }

  /* ========================================================================
     2. GLOSSARY VIEW (Plain-Language Encyclopedia + Highlighter + Notes)
     ======================================================================== */
  function renderGlossary(area) {
    const st = window.IPASStorage.getState();
    const all = getGlossary();
    const categories = ["全部類別", "AI基礎與治理法規", "資料處理與大數據架構", "機率統計與指標評估", "機器學習與深度學習", "生成式AI與多模態應用", "No-Code與AI導入部署"];

    const kw = glossaryFilter.q.trim().toLowerCase();
    let filtered = all.filter(g => {
      if (glossaryFilter.subject !== "ALL" && !(g.subjects || []).includes(glossaryFilter.subject)) return false;
      if (glossaryFilter.category !== "ALL" && g.category !== glossaryFilter.category) return false;
      const isMastered = !!st.glossaryMastered[g.id];
      const itemKey = `g:${g.id}`;
      const hasMark = !!(st.notes[itemKey] || (st.tags[itemKey]?.length) || (st.highlights[`${itemKey}:plain`]?.length) || (st.highlights[`${itemKey}:trap`]?.length));
      if (glossaryFilter.mastery === "unmastered" && isMastered) return false;
      if (glossaryFilter.mastery === "mastered" && !isMastered) return false;
      if (glossaryFilter.mastery === "marked" && !hasMark) return false;
      if (kw) {
        const hay = `${g.term} ${g.en} ${(g.aliases || []).join(" ")} ${g.plainExplain} ${g.analogy || ""} ${g.examTip || ""} ${st.notes[itemKey] || ""}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    if (glossaryFilter.sort === "freq") {
      filtered.sort((a, b) => (b.freq || 0) - (a.freq || 0));
    } else if (glossaryFilter.sort === "alpha") {
      filtered.sort((a, b) => (a.en || a.term).localeCompare(b.en || b.term));
    }

    const visible = filtered.slice(0, glossaryLimit);
    const masteredTotal = all.filter(g => st.glossaryMastered[g.id]).length;

    const cardsHtml = visible.map(g => renderGlossaryCard(g, st)).join("");

    area.innerHTML = `
      <div class="stack">
        <div class="filter-bar">
          <input class="input grow" id="glossSearch" type="search" placeholder="🔍 搜尋中英文專有名詞、縮寫（如 RAG、MCP、SMOTE、SHAP、過擬合）或白話說明..." value="${esc(glossaryFilter.q)}" />
          <select class="select" id="glossSubj">
            <option value="ALL" ${glossaryFilter.subject === "ALL" ? "selected" : ""}>全部科目</option>
            ${Object.values(SUBJECTS).map(s => `<option value="${s.code}" ${glossaryFilter.subject === s.code ? "selected" : ""}>${s.short} ${s.code}</option>`).join("")}
          </select>
          <select class="select" id="glossCat">
            ${categories.map(c => {
              const val = c === "全部類別" ? "ALL" : c;
              return `<option value="${val}" ${glossaryFilter.category === val ? "selected" : ""}>${c}</option>`;
            }).join("")}
          </select>
          <select class="select" id="glossMastery">
            <option value="ALL" ${glossaryFilter.mastery === "ALL" ? "selected" : ""}>全部狀態</option>
            <option value="unmastered" ${glossaryFilter.mastery === "unmastered" ? "selected" : ""}>待複習</option>
            <option value="mastered" ${glossaryFilter.mastery === "mastered" ? "selected" : ""}>已熟記</option>
            <option value="marked" ${glossaryFilter.mastery === "marked" ? "selected" : ""}>有畫線／筆記／標記</option>
          </select>
          <select class="select" id="glossSort">
            <option value="freq" ${glossaryFilter.sort === "freq" ? "selected" : ""}>排序：歷屆高頻優先</option>
            <option value="alpha" ${glossaryFilter.sort === "alpha" ? "selected" : ""}>排序：英文 A→Z</option>
          </select>
        </div>

        <div class="row-between">
          <div style="font-size:13.5px;color:var(--text-muted)">
            共符合 <strong>${filtered.length}</strong> 個專有名詞（總熟記進度：<strong>${masteredTotal} / ${all.length}</strong>）｜💡 <em>用滑鼠反白任何白話文字即可彈出螢光筆／畫線工具列！</em>
          </div>
        </div>

        ${visible.length ? `<div class="glossary-grid">${cardsHtml}</div>` : `<div class="card" style="text-align:center;padding:40px;color:var(--text-soft)">找不到符合條件的專有名詞，請嘗試清空篩選條件。</div>`}

        ${filtered.length > glossaryLimit ? `
          <div style="text-align:center;">
            <button class="btn btn-outline btn-lg" id="loadMoreGlossBtn">載入更多名詞（已顯示 ${visible.length} / ${filtered.length}）</button>
          </div>
        ` : ""}
      </div>
    `;

    // Bind filter controls
    bindSafeSearch("glossSearch", (val) => { glossaryFilter.q = val; glossaryLimit = 40; renderGlossary(area); });
    document.getElementById("glossSubj").addEventListener("change", (e) => { glossaryFilter.subject = e.target.value; glossaryLimit = 40; renderGlossary(area); });
    document.getElementById("glossCat").addEventListener("change", (e) => { glossaryFilter.category = e.target.value; glossaryLimit = 40; renderGlossary(area); });
    document.getElementById("glossMastery").addEventListener("change", (e) => { glossaryFilter.mastery = e.target.value; glossaryLimit = 40; renderGlossary(area); });
    document.getElementById("glossSort").addEventListener("change", (e) => { glossaryFilter.sort = e.target.value; renderGlossary(area); });
    document.getElementById("loadMoreGlossBtn")?.addEventListener("click", () => { glossaryLimit += 40; renderGlossary(area); });

    bindGlossaryCardEvents(area);
  }

  function renderGlossaryCard(g, st) {
    const itemKey = `g:${g.id}`;
    const mastered = !!st.glossaryMastered[g.id];
    const tags = st.tags[itemKey] || [];
    const note = st.notes[itemKey] || "";
    const plainHtml = window.IPASHighlighter.renderHighlightedHTML(g.plainExplain, `${itemKey}:plain`);
    const trapHtml = g.examTip ? window.IPASHighlighter.renderHighlightedHTML(g.examTip, `${itemKey}:trap`) : "";
    const relCount = (g.relatedOfficialIds || []).length;

    return `
      <article class="glossary-card ${mastered ? "mastered" : ""}" data-gloss-id="${g.id}">
        <div class="row-between">
          <div class="row" style="gap:6px;">
            <span class="badge blue">${esc(g.category)}</span>
            ${(g.subjects || []).map(sc => `<span class="badge">${sc}</span>`).join("")}
          </div>
          ${g.freq ? `<span class="badge amber">歷屆出現 ${g.freq} 次</span>` : `<span class="badge">核心考點</span>`}
        </div>

        <div>
          <h3 class="glossary-title">${esc(g.term)}</h3>
          <div class="glossary-en">${esc(g.en)}</div>
        </div>

        <div class="plain-box" data-hl-key="${itemKey}:plain" data-hl-item="${itemKey}" data-hl-label="${esc(g.term)}（白話解釋）">${plainHtml}</div>

        ${g.analogy ? `<div class="analogy-box">💡 <strong>生活比喻：</strong>${esc(g.analogy)}</div>` : ""}
        ${g.examTip ? `<div class="trap-box">⚠️ <strong>考試重點與陷阱：</strong><span data-hl-key="${itemKey}:trap" data-hl-item="${itemKey}" data-hl-label="${esc(g.term)}（考點提醒）">${trapHtml}</span></div>` : ""}

        <div class="row-between" style="margin-top:auto;padding-top:6px;">
          <div class="row" style="gap:6px;">
            <button class="tag-toggle ${mastered ? "active" : ""}" style="${mastered ? "background:var(--success-soft);border-color:var(--success);color:var(--success)" : ""}" data-g-master="${g.id}">
              ${mastered ? "✅ 已熟記" : "☐ 標記熟記"}
            </button>
            <button class="tag-toggle ${tags.includes("star") ? "active" : ""}" data-tag-key="${itemKey}" data-tag-val="star">⭐</button>
            <button class="tag-toggle flag ${tags.includes("flag") ? "active" : ""}" data-tag-key="${itemKey}" data-tag-val="flag">🚩</button>
            <button class="tag-toggle pin ${note ? "active" : ""}" data-toggle-note="${g.id}">📝 筆記${note ? "●" : ""}</button>
          </div>
          ${relCount ? `<button class="btn btn-outline btn-sm" data-g-practice="${g.id}">🎯 練真題 (${relCount})</button>` : ""}
        </div>

        <div class="g-note-wrap" id="gnote_${g.id}" style="display:${note ? "block" : "none"};margin-top:6px;">
          <textarea class="textarea" data-note-key="${itemKey}" placeholder="寫下你自己的記憶口訣或補充筆記（自動存檔）...">${esc(note)}</textarea>
        </div>
      </article>
    `;
  }

  function bindGlossaryCardEvents(root) {
    root.querySelectorAll("[data-g-master]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.gMaster;
        const on = window.IPASStorage.toggleGlossaryMastered(id);
        toast(on ? "✅ 已標記為熟記！" : "已移回待複習");
        render();
        updateSidebarBadges();
      });
    });

    root.querySelectorAll("[data-tag-key]").forEach(btn => {
      btn.addEventListener("click", () => {
        window.IPASStorage.toggleTag(btn.dataset.tagKey, btn.dataset.tagVal);
        render();
        updateSidebarBadges();
      });
    });

    root.querySelectorAll("[data-toggle-note]").forEach(btn => {
      btn.addEventListener("click", () => {
        const box = document.getElementById("gnote_" + btn.dataset.toggleNote);
        if (box) {
          box.style.display = box.style.display === "none" ? "block" : "none";
          if (box.style.display === "block") box.querySelector("textarea")?.focus();
        }
      });
    });

    root.querySelectorAll("textarea[data-note-key]").forEach(ta => {
      ta.addEventListener("input", () => {
        window.IPASStorage.setNote(ta.dataset.noteKey, ta.value);
        updateSidebarBadges();
      });
    });

    root.querySelectorAll("[data-g-practice]").forEach(btn => {
      btn.addEventListener("click", () => {
        const g = getGlossary().find(x => x.id === btn.dataset.gPractice);
        if (!g || !g.relatedOfficialIds?.length) return;
        const qs = g.relatedOfficialIds.map(id => getQuestionById(id)).filter(Boolean);
        if (qs.length) {
          startQuizSession(qs, `名詞專練：${g.term}`, "practice", "official", g.subjects?.[0] || "ALL");
        }
      });
    });
  }

  /* ========================================================================
     3. OFFICIAL PAST EXAMS HUB (950 Official Questions)
     ======================================================================== */
  function renderOfficialHub(area) {
    const st = window.IPASStorage.getState();
    const all = getOfficial();
    const subjQs = all.filter(q => officialFilter.subject === "ALL" || q.subject === officialFilter.subject);
    const sessions = [...new Set(subjQs.map(q => q.session))];

    const kw = officialFilter.q.trim().toLowerCase();
    const filtered = subjQs.filter(q => {
      if (officialFilter.session !== "ALL" && q.session !== officialFilter.session) return false;
      const ans = st.answers[q.id];
      if (officialFilter.status === "unseen" && ans?.attempts > 0) return false;
      if (officialFilter.status === "wrong" && !st.mistakes[q.id]) return false;
      if (officialFilter.status === "marked" && !(st.tags[`q:${q.id}`]?.length || st.notes[`q:${q.id}`])) return false;
      if (kw && !`${q.stem} ${q.groupContext || ""} ${q.options.join(" ")}`.toLowerCase().includes(kw)) return false;
      return true;
    });

    // Session cards for selected subject
    const sessionCards = sessions.map(sess => {
      const sqs = subjQs.filter(q => q.session === sess);
      const done = sqs.filter(q => st.answers[q.id]?.attempts > 0).length;
      const cor = sqs.filter(q => st.answers[q.id]?.lastCorrect === true).length;
      const examDate = sqs[0]?.examDate || "";
      const subjInfo = SUBJECTS[officialFilter.subject] || { timeMin: 75 };
      return `
        <div class="card">
          <div class="row-between" style="margin-bottom:6px;">
            <span class="badge ${subjInfo.color || "blue"}">${esc(sess)}</span>
            <span style="font-size:12px;color:var(--text-soft)">${examDate}</span>
          </div>
          <div style="font-weight:700;margin-bottom:8px;">${sqs.length} 題官方公告真題</div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:6px;">已作答 ${done}/${sqs.length} · 上次答對 ${cor} 題</div>
          <div class="progress-track" style="margin-bottom:14px;"><div class="progress-fill" style="width:${Math.round((done / sqs.length) * 100)}%"></div></div>
          <div class="row">
            <button class="btn btn-primary btn-sm" data-start-sess="${esc(sess)}" data-mode="practice">📖 精讀練習（隨機選項）</button>
            <button class="btn btn-outline btn-sm" data-start-sess="${esc(sess)}" data-mode="timed">⏱️ 限時模擬 (${subjInfo.timeMin}分)</button>
          </div>
        </div>
      `;
    }).join("");

    area.innerHTML = `
      <div class="stack">
        <div class="card">
          <div class="row" style="margin-bottom:12px;">
            ${Object.values(SUBJECTS).map(s => `
              <button class="btn ${officialFilter.subject === s.code ? "btn-primary" : "btn-outline"} btn-sm" data-off-subj="${s.code}">
                ${s.short}：${s.name}
              </button>
            `).join("")}
          </div>
          <div class="filter-bar" style="padding:12px;background:var(--surface-alt);border:none;">
            <select class="select" id="offSessSel">
              <option value="ALL">全部官方梯次 (${subjQs.length} 題)</option>
              ${sessions.map(s => `<option value="${esc(s)}" ${officialFilter.session === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
            </select>
            <select class="select" id="offStatSel">
              <option value="ALL" ${officialFilter.status === "ALL" ? "selected" : ""}>全部題目</option>
              <option value="unseen" ${officialFilter.status === "unseen" ? "selected" : ""}>只練未作答</option>
              <option value="wrong" ${officialFilter.status === "wrong" ? "selected" : ""}>只練錯題本</option>
              <option value="marked" ${officialFilter.status === "marked" ? "selected" : ""}>只練已收藏／有筆記</option>
            </select>
            <input class="input grow" id="offSearch" type="search" placeholder="🔍 依關鍵字篩選考古題（如 RAG、MCP、PyTorch、SMOTE）..." value="${esc(officialFilter.q)}" />
            <button class="btn btn-primary" id="startFilteredOffBtn" ${filtered.length ? "" : "disabled"}>▶ 開始練習 (${filtered.length} 題)</button>
            <button class="btn btn-indigo" id="startRandomOffBtn" ${filtered.length ? "" : "disabled"}>🎲 隨機抽 50 題</button>
          </div>
        </div>

        <div>
          <h3 style="margin:0 0 12px;font-size:16px;">📜 ${SUBJECTS[officialFilter.subject]?.name || ""} — 官方歷屆試卷（取自 iPAS 官網公告試題）</h3>
          <div class="grid-3">${sessionCards}</div>
        </div>
      </div>
    `;

    area.querySelectorAll("[data-off-subj]").forEach(b => b.addEventListener("click", () => {
      officialFilter.subject = b.dataset.offSubj;
      officialFilter.session = "ALL";
      renderOfficialHub(area);
    }));
    document.getElementById("offSessSel").addEventListener("change", (e) => { officialFilter.session = e.target.value; renderOfficialHub(area); });
    document.getElementById("offStatSel").addEventListener("change", (e) => { officialFilter.status = e.target.value; renderOfficialHub(area); });
    bindSafeSearch("offSearch", (val) => { officialFilter.q = val; renderOfficialHub(area); });

    document.getElementById("startFilteredOffBtn")?.addEventListener("click", () => {
      startQuizSession(filtered, `${officialFilter.subject} 考古題練習`, "practice", "official", officialFilter.subject);
    });
    document.getElementById("startRandomOffBtn")?.addEventListener("click", () => {
      const copy = [...filtered].sort(() => Math.random() - 0.5).slice(0, 50);
      startQuizSession(copy, `${officialFilter.subject} 隨機歷屆 50 題`, "practice", "official", officialFilter.subject);
    });
    area.querySelectorAll("[data-start-sess]").forEach(b => b.addEventListener("click", () => {
      const sess = b.dataset.startSess;
      const mode = b.dataset.mode;
      const sqs = subjQs.filter(q => q.session === sess);
      startQuizSession(sqs, `${officialFilter.subject} ${sess}`, mode, "official", officialFilter.subject);
    }));
  }

  /* ========================================================================
     4. 300-QUESTION MOCK EXAM HUB (5 Subjects x 300 = 1,500 Questions)
     ======================================================================== */
  function renderMockHub(area) {
    const st = window.IPASStorage.getState();
    const subj = mockFilter.subject;
    const subjInfo = SUBJECTS[subj];
    const allSubj = getMock(subj);
    const topics = [...new Set(allSubj.map(q => q.topic).filter(Boolean))];

    const kw = mockFilter.q.trim().toLowerCase();
    const filtered = allSubj.filter(q => {
      if (mockFilter.topic !== "ALL" && !(q.topic || "").startsWith(mockFilter.topic)) return false;
      if (mockFilter.difficulty !== "ALL" && q.difficulty !== mockFilter.difficulty) return false;
      const ans = st.answers[q.id];
      if (mockFilter.status === "unseen" && ans?.attempts > 0) return false;
      if (mockFilter.status === "wrong" && !st.mistakes[q.id]) return false;
      if (mockFilter.status === "marked" && !(st.tags[`q:${q.id}`]?.length || st.notes[`q:${q.id}`])) return false;
      if (kw && !`${q.stem} ${q.options.join(" ")} ${(q.terms || []).join(" ")}`.toLowerCase().includes(kw)) return false;
      return true;
    });

    // 6 Preset 50-question Mock Exam Papers (300 / 50 = 6 papers!)
    const paperCards = [0, 1, 2, 3, 4, 5].map(idx => {
      const slice = allSubj.slice(idx * 50, (idx + 1) * 50);
      if (!slice.length) return "";
      const done = slice.filter(q => st.answers[q.id]?.attempts > 0).length;
      const cor = slice.filter(q => st.answers[q.id]?.lastCorrect === true).length;
      return `
        <div class="card">
          <div class="row-between" style="margin-bottom:6px;">
            <span class="badge ${subjInfo.color}">模擬第 ${idx + 1} 回</span>
            <span style="font-size:12px;color:var(--text-soft)">第 ${idx * 50 + 1}～${idx * 50 + slice.length} 題</span>
          </div>
          <div style="font-weight:700;margin-bottom:6px;">${subj} ${subjInfo.name}（${slice.length} 題）</div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:6px;">已作答 ${done}/${slice.length} · 上次答對 ${cor} 題</div>
          <div class="progress-track" style="margin-bottom:14px;"><div class="progress-fill success" style="width:${Math.round((done / slice.length) * 100)}%"></div></div>
          <div class="row">
            <button class="btn btn-primary btn-sm" data-mock-paper="${idx}" data-mode="practice">📖 逐題精讀＋AI解析</button>
            <button class="btn btn-outline btn-sm" data-mock-paper="${idx}" data-mode="timed">⏱️ 限時模擬 (${subjInfo.timeMin}分)</button>
          </div>
        </div>
      `;
    }).join("");

    area.innerHTML = `
      <div class="stack">
        <div class="card">
          <div class="row" style="margin-bottom:12px;">
            ${Object.values(SUBJECTS).map(s => `
              <button class="btn ${subj === s.code ? "btn-primary" : "btn-outline"} btn-sm" data-mock-subj="${s.code}">
                ${s.short}：${s.name} (${getMock(s.code).length}題)
              </button>
            `).join("")}
          </div>
          <div class="filter-bar" style="padding:12px;background:var(--surface-alt);border:none;">
            <select class="select" id="mockTopicSel">
              <option value="ALL">全部官方評鑑主題 (${allSubj.length} 題)</option>
              ${topics.map(t => `<option value="${esc(t)}" ${mockFilter.topic === t || (mockFilter.topic !== "ALL" && t.startsWith(mockFilter.topic)) ? "selected" : ""}>${esc(t)}</option>`).join("")}
            </select>
            <select class="select" id="mockDiffSel">
              <option value="ALL" ${mockFilter.difficulty === "ALL" ? "selected" : ""}>全部難度</option>
              <option value="基礎" ${mockFilter.difficulty === "基礎" ? "selected" : ""}>基礎</option>
              <option value="進階" ${mockFilter.difficulty === "進階" ? "selected" : ""}>進階</option>
              <option value="挑戰" ${mockFilter.difficulty === "挑戰" ? "selected" : ""}>挑戰</option>
            </select>
            <select class="select" id="mockStatSel">
              <option value="ALL" ${mockFilter.status === "ALL" ? "selected" : ""}>全部題目</option>
              <option value="unseen" ${mockFilter.status === "unseen" ? "selected" : ""}>只練未作答</option>
              <option value="wrong" ${mockFilter.status === "wrong" ? "selected" : ""}>只練錯題本</option>
              <option value="marked" ${mockFilter.status === "marked" ? "selected" : ""}>只練已收藏／有筆記</option>
            </select>
            <input class="input grow" id="mockSearch" type="search" placeholder="🔍 搜尋模擬題關鍵字（如 Python、RAG、ANOVA、PyTorch）..." value="${esc(mockFilter.q)}" />
            <button class="btn btn-primary" id="startFilteredMockBtn" ${filtered.length ? "" : "disabled"}>▶ 開始特訓 (${filtered.length} 題)</button>
            <button class="btn btn-indigo" id="startRandMockBtn" ${filtered.length ? "" : "disabled"}>🎲 隨機組卷 50 題</button>
          </div>
        </div>

        <div>
          <h3 style="margin:0 0 12px;font-size:16px;">🚀 ${subj} ${subjInfo.name} — 300 題模擬試題分回演練（共 6 回 × 50 題）</h3>
          <div class="grid-3">${paperCards}</div>
        </div>
      </div>
    `;

    area.querySelectorAll("[data-mock-subj]").forEach(b => b.addEventListener("click", () => {
      mockFilter.subject = b.dataset.mockSubj;
      mockFilter.topic = "ALL";
      renderMockHub(area);
    }));
    document.getElementById("mockTopicSel").addEventListener("change", (e) => { mockFilter.topic = e.target.value; renderMockHub(area); });
    document.getElementById("mockDiffSel").addEventListener("change", (e) => { mockFilter.difficulty = e.target.value; renderMockHub(area); });
    document.getElementById("mockStatSel").addEventListener("change", (e) => { mockFilter.status = e.target.value; renderMockHub(area); });
    bindSafeSearch("mockSearch", (val) => { mockFilter.q = val; renderMockHub(area); });

    document.getElementById("startFilteredMockBtn")?.addEventListener("click", () => {
      startQuizSession(filtered, `${subj} 模擬試題精選`, "practice", "mock", subj);
    });
    document.getElementById("startRandMockBtn")?.addEventListener("click", () => {
      const copy = [...filtered].sort(() => Math.random() - 0.5).slice(0, 50);
      startQuizSession(copy, `${subj} 隨機 50 題模擬考`, "timed", "mock", subj);
    });
    area.querySelectorAll("[data-mock-paper]").forEach(b => b.addEventListener("click", () => {
      const idx = parseInt(b.dataset.mockPaper, 10);
      const mode = b.dataset.mode;
      const slice = allSubj.slice(idx * 50, (idx + 1) * 50);
      startQuizSession(slice, `${subj} 模擬第 ${idx + 1} 回`, mode, "mock", subj);
    }));
  }

  /* ========================================================================
     5. QUIZ ENGINE (Randomized Options, Instant AI Explainer, Highlighting, Notes)
     ======================================================================== */
  function startQuizSession(questions, title, mode = "practice", source = "official", subject = "ALL", startIdx = 0) {
    if (!questions || !questions.length) {
      toast("沒有符合條件的題目！");
      return;
    }
    clearQuizTimer();

    const optionMaps = {};
    for (const q of questions) {
      optionMaps[q.id] = createShuffledOptions(q);
    }

    const subjInfo = SUBJECTS[subject];
    const timeLimitSec = mode === "timed" ? ((subjInfo ? subjInfo.timeMin : 75) * 60) : 0;

    quiz = {
      mode,
      source,
      title,
      subject,
      questions,
      idx: startIdx,
      optionMaps,
      userChoices: {},
      liveAIResponses: {},
      submitted: false,
      timerSec: timeLimitSec,
      timerId: null,
      showPalette: false
    };

    if (mode === "practice") {
      saveCurrentQuizResume();
    } else if (mode === "timed") {
      quiz.timerId = setInterval(() => {
        if (!quiz || quiz.submitted) { clearQuizTimer(); return; }
        quiz.timerSec = Math.max(0, quiz.timerSec - 1);
        const tEl = document.getElementById("quizTimerText");
        if (tEl) tEl.textContent = formatTime(quiz.timerSec);
        if (quiz.timerSec <= 0) {
          submitTimedExam();
        }
      }, 1000);
    }

    document.getElementById("viewTitle").textContent = title;
    document.getElementById("viewSubtitle").textContent = mode === "timed"
      ? `限時全真模擬考模式｜選項已隨機重新排列｜交卷後即時評分與 AI 錯題解析`
      : `精讀練習模式｜選項每次隨機重排｜答錯立即顯示 AI 錯題解析・支援反白畫線與筆記`;

    render();
    updateSidebarBadges();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function saveCurrentQuizResume() {
    if (!quiz || quiz.mode !== "practice") return;
    window.IPASStorage.saveResume({
      mode: quiz.mode,
      source: quiz.source,
      title: quiz.title,
      subject: quiz.subject,
      qIds: quiz.questions.map(q => q.id),
      currentIdx: quiz.idx
    });
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function formatStemWithCode(rawStem, hlKey, itemKey, label) {
    const str = String(rawStem || "");
    if (!str.includes("```")) {
      return `<div class="question-stem" data-hl-key="${hlKey}" data-hl-item="${itemKey}" data-hl-label="${esc(label)}">${window.IPASHighlighter.renderHighlightedHTML(str, hlKey)}</div>`;
    }
    // Split fenced code blocks cleanly while preserving highlighting on prose parts
    const parts = str.split(/(```[\s\S]*?```)/g);
    let proseIdx = 0;
    return parts.map(part => {
      if (part.startsWith("```") && part.endsWith("```")) {
        const inner = part.replace(/^```[a-zA-Z]*\n?/, "").replace(/\n?```$/, "");
        return `<pre class="code-block"><code>${esc(inner)}</code></pre>`;
      }
      if (!part.trim()) return "";
      const subKey = `${hlKey}_p${proseIdx++}`;
      return `<div class="question-stem" data-hl-key="${subKey}" data-hl-item="${itemKey}" data-hl-label="${esc(label)}">${window.IPASHighlighter.renderHighlightedHTML(part.trim(), subKey)}</div>`;
    }).join("");
  }

  function renderQuizView(area) {
    const q = quiz.questions[quiz.idx];
    const st = window.IPASStorage.getState();
    const map = quiz.optionMaps[q.id];
    const chosen = quiz.userChoices[q.id] !== undefined ? quiz.userChoices[q.id] : null;
    const revealed = (quiz.mode === "practice" && chosen !== null) || quiz.submitted;

    const itemKey = `q:${q.id}`;
    const tags = st.tags[itemKey] || [];
    const note = st.notes[itemKey] || "";
    const subjInfo = SUBJECTS[q.subject] || { name: q.subject, color: "blue" };
    const isMock = q.id.startsWith("MOCK_");
    const qLabel = `${q.subject} ${isMock ? "模擬題" : q.session} #${q.qnum || q.id.slice(-3)}`;

    // Timed exam result banner if submitted
    let resultBanner = "";
    if (quiz.mode === "timed" && quiz.submitted) {
      let correctCount = 0;
      for (const item of quiz.questions) {
        if (quiz.userChoices[item.id] === quiz.optionMaps[item.id].correctDisplayIdx) correctCount++;
      }
      const score = Math.round((correctCount / quiz.questions.length) * 100);
      resultBanner = `
        <div class="hero-banner" style="background:${score >= 70 ? "linear-gradient(135deg,#059669,#047857)" : "linear-gradient(135deg,#dc2626,#b91c1c)"}">
          <div>
            <h3>${score >= 70 ? "🎉 恭喜達標！本次測驗及格" : "💪 繼續加油！已將錯題自動收錄至錯題本"}</h3>
            <p>本次得分：<strong>${score} 分</strong>（答對 ${correctCount} / ${quiz.questions.length} 題）｜點擊下方題號切換各題檢視 AI 錯題解析</p>
          </div>
          <button class="btn btn-white" id="quizExitAfterSubmit">返回列表</button>
        </div>
      `;
    }

    // Palette dots
    const paletteHtml = quiz.showPalette ? `
      <div class="q-palette">
        ${quiz.questions.map((item, i) => {
          const ch = quiz.userChoices[item.id];
          let cls = "q-dot";
          if (i === quiz.idx) cls += " current";
          if (ch !== undefined) {
            if (quiz.mode === "timed" && !quiz.submitted) cls += " answered";
            else cls += (ch === quiz.optionMaps[item.id].correctDisplayIdx ? " correct" : " wrong");
          }
          return `<button class="${cls}" data-goto-idx="${i}">${i + 1}</button>`;
        }).join("")}
      </div>
    ` : "";

    // Group Context
    const groupHtml = q.groupContext ? `
      <div class="group-context-box">
        <div class="group-context-title">📋 題組閱讀情境（反白可畫線）</div>
        <div data-hl-key="${itemKey}:group" data-hl-item="${itemKey}" data-hl-label="${esc(qLabel)}（題組情境）">${window.IPASHighlighter.renderHighlightedHTML(q.groupContext, `${itemKey}:group`)}</div>
      </div>
    ` : "";

    // Official Figures
    const figsHtml = (q.images && q.images.length) ? `
      <div class="exam-figures">
        ${q.images.map(src => `<img class="exam-figure-img" src="${esc(src)}" alt="官方試題附圖" data-zoom-img="${esc(src)}" />`).join("")}
      </div>
    ` : "";

    // Options (randomly shuffled!)
    const optionsHtml = map.shuffled.map((opt, dIdx) => {
      let cls = "option-btn";
      if (revealed) {
        if (dIdx === map.correctDisplayIdx) cls += " correct";
        else if (dIdx === chosen) cls += " wrong";
      } else if (dIdx === chosen) {
        cls += " selected";
      }
      const isCodeOpt = opt.text.includes("\n") && (opt.text.includes("import ") || opt.text.includes("=") || opt.text.includes("for "));
      return `
        <button class="${cls}" data-choose-idx="${dIdx}" ${quiz.mode === "practice" && revealed ? "disabled" : (quiz.submitted ? "disabled" : "")}>
          <span class="option-letter">${LETTERS[dIdx]}</span>
          <span class="option-content ${isCodeOpt ? "code-opt" : ""}">${esc(opt.text)}</span>
        </button>
      `;
    }).join("");

    // AI Explanation Card
    let explainHtml = "";
    if (revealed) {
      const analysis = window.IPASAITutor.buildInstantAnalysis(q, map.shuffled, chosen, map.correctDisplayIdx);
      const liveResp = quiz.liveAIResponses[q.id] || "";
      const hasApiKey = !!(st.settings.aiApiKey || "").trim();

      explainHtml = `
        <div class="ai-explain-card ${analysis.isCorrect ? "is-correct" : "is-wrong"}">
          <div class="ai-header">
            <div class="ai-status-title">
              ${analysis.isCorrect
                ? `✅ 答對了！正解為 (${analysis.correctLetter})`
                : (chosen === null ? `⚪ 本題未作答｜正解為 (${analysis.correctLetter})` : `❌ 答錯了！你選了 (${analysis.chosenLetter})，正解為 (${analysis.correctLetter})`)}
            </div>
            <div class="row">
              <span class="badge blue">🤖 AI 即時錯題解析</span>
              ${!analysis.isCorrect && chosen !== null ? `<span class="badge red">已自動加入錯題本</span>` : ""}
            </div>
          </div>

          ${!analysis.isCorrect && analysis.wrongNote ? `
            <div class="ai-section wrong-spot">
              <div class="ai-section-title">❌ 破解你的誤選 (${analysis.chosenLetter}) 陷阱</div>
              <div data-hl-key="${itemKey}:wrong" data-hl-item="${itemKey}" data-hl-label="${esc(qLabel)}（誤選解析）">${window.IPASHighlighter.renderHighlightedHTML(analysis.wrongNote, `${itemKey}:wrong`)}</div>
            </div>
          ` : ""}

          <div class="ai-section">
            <div class="ai-section-title">🎯 AI 核心白話解析</div>
            <div style="white-space:pre-wrap;" data-hl-key="${itemKey}:exp" data-hl-item="${itemKey}" data-hl-label="${esc(qLabel)}（AI解析）">${window.IPASHighlighter.renderHighlightedHTML(analysis.mainExplain, `${itemKey}:exp`)}</div>
          </div>

          ${analysis.otherNotes.some(n => n.note) ? `
            <div class="ai-section">
              <div class="ai-section-title">🔍 逐選項解析對照（依本次隨機排列順序）</div>
              <div class="stack" style="gap:6px;margin-top:6px;">
                ${analysis.otherNotes.map(n => `
                  <div style="font-size:13.5px;padding:6px 9px;border-radius:7px;background:${n.isCorrect ? "var(--success-soft)" : (n.isChosen ? "var(--danger-soft)" : "var(--surface-alt)")};">
                    <strong>(${n.letter}) ${n.isCorrect ? "✅ 正解" : (n.isChosen ? "❌ 你的選擇" : "誘答")}：</strong>${esc(n.note)}
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}

          ${analysis.tip ? `
            <div class="ai-section" style="background:var(--warning-soft);border-color:rgba(217,119,6,0.25);">
              <div class="ai-section-title" style="color:var(--warning);">💡 考場一秒速記口訣</div>
              <div>${esc(analysis.tip)}</div>
            </div>
          ` : ""}

          ${analysis.relatedTerms.length ? `
            <div class="ai-section">
              <div class="ai-section-title">📖 本題關聯專有名詞（點擊看白話文解釋）</div>
              <div class="row" style="margin-top:6px;">
                ${analysis.relatedTerms.map(t => `<button class="term-chip" data-peek-term="${t.id}">📘 ${esc(t.term)} (${esc(t.en.split("(")[0].trim().slice(0, 22))})</button>`).join("")}
              </div>
            </div>
          ` : ""}

          <!-- Tier 2 Live Online AI Deep-Dive & Follow-Up Chat -->
          <div class="ai-chat-box">
            <div class="row-between">
              <span style="font-size:13px;font-weight:700;color:var(--indigo);">✨ 線上 AI 家教即時深度解析與追問</span>
              <div class="row">
                <button class="btn btn-indigo btn-sm" id="liveAIExplainBtn">🤖 呼叫線上 AI 深度重講這題</button>
                ${!hasApiKey ? `<button class="btn btn-ghost btn-sm" id="goAISettingsBtn">⚙️ 設定免費 Gemini Key</button>` : ""}
              </div>
            </div>
            <div class="row" style="margin-top:8px;">
              <input class="input grow" id="aiFollowUpInput" type="text" placeholder="有聽不懂的地方？直接追問 AI（例如：為什麼不是選項 A？可以用餐廳例子再比喻一次嗎？）" />
              <button class="btn btn-outline btn-sm" id="aiFollowUpSendBtn">送出追問</button>
            </div>
            <div id="aiLiveOutputWrap">
              ${liveResp ? `<div class="ai-live-output">${esc(liveResp)}</div>` : ""}
            </div>
          </div>
        </div>
      `;
    }

    const answeredCount = Object.keys(quiz.userChoices).length;
    const pct = Math.round(((quiz.idx + 1) / quiz.questions.length) * 100);

    area.innerHTML = `
      <div class="stack">
        ${resultBanner}

        <div class="quiz-header-bar">
          <div class="row">
            <button class="btn btn-outline btn-sm" id="exitQuizBtn">← 返回</button>
            <span style="font-weight:800;">第 ${quiz.idx + 1} / ${quiz.questions.length} 題</span>
            <span class="badge ${subjInfo.color}">${q.subject} · ${isMock ? "300題模擬" : q.session}</span>
            ${q.topic ? `<span class="badge">${esc(q.topic)}</span>` : ""}
            <span class="badge green" title="本題 4 個選項已自動隨機重排">🔀 選項已隨機重排</span>
          </div>
          <div class="row">
            ${quiz.mode === "timed" && !quiz.submitted ? `<span class="timer-pill">⏱️ <span id="quizTimerText">${formatTime(quiz.timerSec)}</span></span>` : ""}
            <button class="btn btn-outline btn-sm" id="togglePaletteBtn">🔢 題號表 (${answeredCount}/${quiz.questions.length})</button>
            ${quiz.mode === "timed" && !quiz.submitted ? `<button class="btn btn-success btn-sm" id="submitTimedBtn">✔ 交卷計分</button>` : ""}
          </div>
        </div>

        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        ${paletteHtml}

        <div class="quiz-card">
          ${groupHtml}
          ${formatStemWithCode(q.stem, `${itemKey}:stem`, itemKey, qLabel)}
          ${figsHtml}

          <div class="options-list">${optionsHtml}</div>

          <div class="row-between" style="margin-top:16px;">
            <button class="btn btn-outline" id="prevQBtn" ${quiz.idx === 0 ? "disabled" : ""}>← 上一題</button>
            <div class="row">
              ${quiz.mode === "practice" && !revealed ? `<button class="btn btn-ghost btn-sm" id="reshuffleBtn">🔀 重新打亂選項</button>` : ""}
              ${quiz.idx < quiz.questions.length - 1
                ? `<button class="btn btn-primary" id="nextQBtn">下一題 →</button>`
                : (quiz.mode === "timed" && !quiz.submitted
                    ? `<button class="btn btn-success" id="submitTimedBottomBtn">✔ 完成並交卷計分</button>`
                    : `<button class="btn btn-success" id="finishPracticeBtn">🎉 完成本輪練習</button>`)}
            </div>
          </div>

          ${explainHtml}

          <!-- Notes & Bookmark Tags -->
          <div class="annotation-bar">
            <div class="row-between">
              <div class="row">
                <button class="tag-toggle ${tags.includes("star") ? "active" : ""}" data-q-tag="star">⭐ 重點必考</button>
                <button class="tag-toggle flag ${tags.includes("flag") ? "active" : ""}" data-q-tag="flag">🚩 容易混淆</button>
                <button class="tag-toggle pin ${tags.includes("pin") ? "active" : ""}" data-q-tag="pin">📌 待再複習</button>
              </div>
              <span style="font-size:12px;color:var(--text-soft)">🖍️ 提示：選取題目或解析文字即可畫線／螢光標記</span>
            </div>
            <textarea class="textarea" id="qNoteInput" placeholder="📝 在此記錄本題個人筆記、解題心得或易錯提醒（會自動儲存，下次開啟接續保留）...">${esc(note)}</textarea>
          </div>
        </div>
      </div>
    `;

    // Event bindings
    document.getElementById("exitQuizBtn").addEventListener("click", () => navigate(currentView));
    document.getElementById("quizExitAfterSubmit")?.addEventListener("click", () => navigate(currentView));
    document.getElementById("togglePaletteBtn").addEventListener("click", () => { quiz.showPalette = !quiz.showPalette; renderQuizView(area); });
    area.querySelectorAll("[data-goto-idx]").forEach(b => b.addEventListener("click", () => {
      quiz.idx = parseInt(b.dataset.gotoIdx, 10);
      saveCurrentQuizResume();
      renderQuizView(area);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }));

    document.getElementById("prevQBtn")?.addEventListener("click", () => {
      if (quiz.idx > 0) { quiz.idx--; saveCurrentQuizResume(); renderQuizView(area); window.scrollTo({ top: 0, behavior: "smooth" }); }
    });
    document.getElementById("nextQBtn")?.addEventListener("click", () => {
      if (quiz.idx < quiz.questions.length - 1) { quiz.idx++; saveCurrentQuizResume(); renderQuizView(area); window.scrollTo({ top: 0, behavior: "smooth" }); }
    });
    document.getElementById("finishPracticeBtn")?.addEventListener("click", () => {
      toast("🎉 本輪練習完成！所有紀錄已自動保存");
      navigate("dashboard");
    });
    document.getElementById("reshuffleBtn")?.addEventListener("click", () => {
      quiz.optionMaps[q.id] = createShuffledOptions(q);
      renderQuizView(area);
      toast("🔀 選項已重新隨機排列！");
    });

    document.getElementById("submitTimedBtn")?.addEventListener("click", submitTimedExam);
    document.getElementById("submitTimedBottomBtn")?.addEventListener("click", submitTimedExam);

    // Choose option
    area.querySelectorAll("[data-choose-idx]").forEach(btn => {
      btn.addEventListener("click", () => {
        const dIdx = parseInt(btn.dataset.chooseIdx, 10);
        quiz.userChoices[q.id] = dIdx;
        if (quiz.mode === "practice") {
          const isCorrect = dIdx === map.correctDisplayIdx;
          window.IPASStorage.recordAnswer(q.id, isCorrect, quiz.source === "mistakes");
          saveCurrentQuizResume();
          updateSidebarBadges();
        }
        renderQuizView(area);
      });
    });

    // Tags & Notes
    area.querySelectorAll("[data-q-tag]").forEach(b => b.addEventListener("click", () => {
      window.IPASStorage.toggleTag(itemKey, b.dataset.qTag);
      renderQuizView(area);
      updateSidebarBadges();
    }));
    document.getElementById("qNoteInput")?.addEventListener("input", (e) => {
      window.IPASStorage.setNote(itemKey, e.target.value);
      updateSidebarBadges();
    });

    // Image lightbox zoom
    area.querySelectorAll("[data-zoom-img]").forEach(img => {
      img.addEventListener("click", () => {
        document.getElementById("lightboxImg").src = img.dataset.zoomImg;
        document.getElementById("imgLightbox").style.display = "grid";
      });
    });

    // Related term quick-peek modal
    area.querySelectorAll("[data-peek-term]").forEach(btn => {
      btn.addEventListener("click", () => openTermModal(btn.dataset.peekTerm));
    });

    // Live AI Tutor calls
    document.getElementById("goAISettingsBtn")?.addEventListener("click", () => navigate("settings"));
    const runLiveAI = async (followUp = "") => {
      const wrap = document.getElementById("aiLiveOutputWrap");
      if (!wrap) return;
      wrap.innerHTML = `<div class="ai-live-output">⏳ 正在連線線上 AI 家教為您撰寫專屬白話解析，請稍候...</div>`;
      try {
        const text = await window.IPASAITutor.callLiveAI(q, map.shuffled, chosen, map.correctDisplayIdx, followUp);
        quiz.liveAIResponses[q.id] = (followUp ? `【你的追問】${followUp}\n\n` : "") + text;
        wrap.innerHTML = `<div class="ai-live-output">${esc(quiz.liveAIResponses[q.id])}</div>`;
      } catch (err) {
        if (err.message === "NO_KEY") {
          wrap.innerHTML = `<div class="ai-live-output" style="border-color:var(--warning);background:var(--warning-soft);">💡 您尚未填入線上 AI API Key（上方已為您提供免 Key 的內建即時 AI 錯題解析！）。<br>若想開啟「線上 AI 互動追問」，請點右上角「⚙️ 設定免費 Gemini Key」，填入 Google AI Studio 免費金鑰即可立即啟用。</div>`;
        } else {
          wrap.innerHTML = `<div class="ai-live-output" style="border-color:var(--danger);background:var(--danger-soft);">⚠️ 線上 AI 呼叫失敗：${esc(err.message)}</div>`;
        }
      }
    };
    document.getElementById("liveAIExplainBtn")?.addEventListener("click", () => runLiveAI(""));
    document.getElementById("aiFollowUpSendBtn")?.addEventListener("click", () => {
      const val = document.getElementById("aiFollowUpInput")?.value.trim();
      if (!val) { toast("請輸入想追問的問題！"); return; }
      runLiveAI(val);
    });
  }

  function submitTimedExam() {
    if (!quiz || quiz.submitted) return;
    clearQuizTimer();
    quiz.submitted = true;
    let correctCount = 0;
    for (const q of quiz.questions) {
      const ch = quiz.userChoices[q.id];
      const isCorrect = ch === quiz.optionMaps[q.id].correctDisplayIdx;
      if (isCorrect) correctCount++;
      window.IPASStorage.recordAnswer(q.id, isCorrect, false);
    }
    const score = Math.round((correctCount / quiz.questions.length) * 100);
    window.IPASStorage.addExamHistory({
      title: quiz.title,
      subject: quiz.subject,
      score,
      correct: correctCount,
      total: quiz.questions.length
    });
    quiz.showPalette = true;
    quiz.idx = 0;
    updateSidebarBadges();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openTermModal(termId) {
    const g = getGlossary().find(x => x.id === termId);
    if (!g) return;
    document.getElementById("termModalTitle").textContent = `${g.term} (${g.en})`;
    document.getElementById("termModalBody").innerHTML = `
      <div class="stack" style="gap:12px;">
        <div class="row">
          <span class="badge blue">${esc(g.category)}</span>
          ${(g.subjects || []).map(s => `<span class="badge">${s}</span>`).join("")}
          ${g.freq ? `<span class="badge amber">歷屆出現 ${g.freq} 次</span>` : ""}
        </div>
        <div class="plain-box"><strong>🗣️ 白話解釋：</strong><br>${esc(g.plainExplain)}</div>
        ${g.analogy ? `<div class="analogy-box">💡 <strong>生活比喻：</strong>${esc(g.analogy)}</div>` : ""}
        ${g.examTip ? `<div class="trap-box">⚠️ <strong>考試陷阱：</strong>${esc(g.examTip)}</div>` : ""}
      </div>
    `;
    document.getElementById("termModal").style.display = "grid";
  }

  /* ========================================================================
     6. MISTAKES NOTEBOOK VIEW
     ======================================================================== */
  function renderMistakesHub(area) {
    const st = window.IPASStorage.getState();
    const ids = Object.keys(st.mistakes);
    const items = ids.map(id => ({ q: getQuestionById(id), meta: st.mistakes[id] })).filter(x => x.q);
    items.sort((a, b) => (b.meta.lastWrongAt || 0) - (a.meta.lastWrongAt || 0));

    const bySubj = {};
    for (const it of items) {
      bySubj[it.q.subject] = (bySubj[it.q.subject] || 0) + 1;
    }

    area.innerHTML = `
      <div class="stack">
        <div class="card row-between">
          <div>
            <h3 style="margin:0 0 4px;">🔥 目前待消滅錯題：${items.length} 題</h3>
            <p style="margin:0;font-size:13.5px;color:var(--text-muted)">智慧複習機制：每題答錯自動收錄；在複習中<strong>連續答對 2 次</strong>即自動移出錯題本！</p>
          </div>
          <div class="row">
            ${items.length ? `<button class="btn btn-danger" id="startAllMistakesBtn">🔥 開始全部錯題複習 (${items.length} 題)</button>` : ""}
          </div>
        </div>

        ${Object.keys(bySubj).length ? `
          <div class="row">
            ${Object.entries(bySubj).map(([sc, cnt]) => `
              <button class="btn btn-outline btn-sm" data-err-subj="${sc}">🔥 只刷 ${sc} 錯題 (${cnt} 題)</button>
            `).join("")}
          </div>
        ` : ""}

        ${items.length ? `
          <div class="stack" style="gap:10px;">
            ${items.map(({ q, meta }) => `
              <div class="card">
                <div class="row-between" style="margin-bottom:8px;">
                  <div class="row">
                    <span class="badge ${SUBJECTS[q.subject]?.color || "blue"}">${q.subject}</span>
                    <span class="badge">${q.id.startsWith("MOCK_") ? "300題模擬" : q.session}</span>
                    <span class="badge red">累計答錯 ${meta.wrongCount} 次</span>
                    <span class="badge amber">移出進度 ${meta.reviewStreak || 0} / 2</span>
                  </div>
                  <div class="row">
                    <button class="btn btn-primary btn-sm" data-review-one="${q.id}">▶ 立即重練</button>
                    <button class="btn btn-ghost btn-sm" data-remove-err="${q.id}">✔ 已學會移出</button>
                  </div>
                </div>
                <div style="font-weight:600;font-size:14.5px;">${esc(q.stem.slice(0, 180))}${q.stem.length > 180 ? "..." : ""}</div>
              </div>
            `).join("")}
          </div>
        ` : `<div class="card" style="text-align:center;padding:48px;">
          <div style="font-size:40px;margin-bottom:10px;">🎉</div>
          <h3 style="margin:0 0 6px;">太強了！錯題本目前空空如也</h3>
          <p style="color:var(--text-muted);margin:0 0 16px;">去刷歷屆考古題或 300 題模擬庫，只要答錯就會自動收錄到這裡並提供 AI 詳解！</p>
          <div class="row" style="justify-content:center;">
            <button class="btn btn-primary" id="errGoOff">📜 前往歷屆考古題</button>
            <button class="btn btn-indigo" id="errGoMock">🚀 前往 300 題模擬庫</button>
          </div>
        </div>`}
      </div>
    `;

    document.getElementById("startAllMistakesBtn")?.addEventListener("click", () => {
      startQuizSession(items.map(x => x.q), "🔥 錯題本智慧特訓", "practice", "mistakes", "ALL");
    });
    area.querySelectorAll("[data-err-subj]").forEach(b => b.addEventListener("click", () => {
      const list = items.filter(x => x.q.subject === b.dataset.errSubj).map(x => x.q);
      startQuizSession(list, `🔥 ${b.dataset.errSubj} 錯題特訓`, "practice", "mistakes", b.dataset.errSubj);
    }));
    area.querySelectorAll("[data-review-one]").forEach(b => b.addEventListener("click", () => {
      const q = getQuestionById(b.dataset.reviewOne);
      if (q) startQuizSession([q], `錯題精練：${q.subject}`, "practice", "mistakes", q.subject);
    }));
    area.querySelectorAll("[data-remove-err]").forEach(b => b.addEventListener("click", () => {
      window.IPASStorage.removeMistake(b.dataset.removeErr);
      toast("已從錯題本移出");
      renderMistakesHub(area);
      updateSidebarBadges();
    }));
    document.getElementById("errGoOff")?.addEventListener("click", () => navigate("official"));
    document.getElementById("errGoMock")?.addEventListener("click", () => navigate("mock"));
  }

  /* ========================================================================
     7. NOTES, HIGHLIGHTS & BOOKMARKS HUB
     ======================================================================== */
  function renderNotesHub(area) {
    const st = window.IPASStorage.getState();
    const kw = notesFilter.q.trim().toLowerCase();

    // Collect highlights
    const hlEntries = [];
    for (const [hlKey, ranges] of Object.entries(st.highlights)) {
      for (const r of (ranges || [])) {
        if (notesFilter.color !== "ALL" && r.color !== notesFilter.color) continue;
        if (kw && !`${r.snippet} ${r.label}`.toLowerCase().includes(kw)) continue;
        hlEntries.push({ hlKey, ...r });
      }
    }

    // Collect notes
    const noteEntries = Object.entries(st.notes).map(([itemKey, text]) => ({
      itemKey, text, title: describeItemKey(itemKey)
    })).filter(n => !kw || `${n.title} ${n.text}`.toLowerCase().includes(kw));

    // Collect tagged items
    const tagEntries = Object.entries(st.tags).map(([itemKey, tags]) => ({
      itemKey, tags, title: describeItemKey(itemKey)
    })).filter(t => {
      if (notesFilter.tag !== "ALL" && !t.tags.includes(notesFilter.tag)) return false;
      if (kw && !t.title.toLowerCase().includes(kw)) return false;
      return true;
    });

    const showHL = notesFilter.tab === "ALL" || notesFilter.tab === "HL";
    const showNotes = notesFilter.tab === "ALL" || notesFilter.tab === "NOTES";
    const showTags = notesFilter.tab === "ALL" || notesFilter.tab === "TAGS";

    const colorNames = { yellow: "🟡 黃色重點", green: "🟢 綠色觀念", pink: "🔴 粉色陷阱", underline: "🖊️ 藍色畫線" };
    const tagNames = { star: "⭐ 重點必考", flag: "🚩 容易混淆", pin: "📌 待再複習" };

    area.innerHTML = `
      <div class="stack">
        <div class="filter-bar">
          <div class="row">
            <button class="btn ${notesFilter.tab === "ALL" ? "btn-primary" : "btn-outline"} btn-sm" data-ntab="ALL">全部</button>
            <button class="btn ${notesFilter.tab === "HL" ? "btn-primary" : "btn-outline"} btn-sm" data-ntab="HL">🖍️ 畫線重點 (${hlEntries.length})</button>
            <button class="btn ${notesFilter.tab === "NOTES" ? "btn-primary" : "btn-outline"} btn-sm" data-ntab="NOTES">📝 個人筆記 (${noteEntries.length})</button>
            <button class="btn ${notesFilter.tab === "TAGS" ? "btn-primary" : "btn-outline"} btn-sm" data-ntab="TAGS">⭐ 收藏標記 (${tagEntries.length})</button>
          </div>
          <input class="input grow" id="notesSearch" type="search" placeholder="🔍 搜尋畫線文字或筆記內容..." value="${esc(notesFilter.q)}" />
          ${showHL ? `
            <select class="select" id="hlColorFilter">
              <option value="ALL">全部畫線顏色</option>
              <option value="yellow" ${notesFilter.color === "yellow" ? "selected" : ""}>🟡 黃色重點</option>
              <option value="green" ${notesFilter.color === "green" ? "selected" : ""}>🟢 綠色觀念</option>
              <option value="pink" ${notesFilter.color === "pink" ? "selected" : ""}>🔴 粉色陷阱</option>
              <option value="underline" ${notesFilter.color === "underline" ? "selected" : ""}>🖊️ 藍色畫線</option>
            </select>
          ` : ""}
        </div>

        ${(!hlEntries.length && !noteEntries.length && !tagEntries.length) ? `
          <div class="card" style="text-align:center;padding:48px;">
            <div style="font-size:40px;margin-bottom:10px;">🖍️</div>
            <h3 style="margin:0 0 6px;">還沒有畫線或筆記紀錄</h3>
            <p style="color:var(--text-muted);margin:0;">在「專有名詞白話百科」或「刷題／AI解析」中，直接用滑鼠反白任意文字即可畫線標記，並寫下專屬筆記，全部都會自動集中顯示在這裡！</p>
          </div>
        ` : ""}

        ${showHL && hlEntries.length ? `
          <div class="card">
            <h3 style="margin:0 0 12px;font-size:16px;">🖍️ 我的螢光筆畫線與底線重點 (${hlEntries.length})</h3>
            <div class="stack" style="gap:10px;">
              ${hlEntries.map(h => `
                <div style="padding:12px 14px;background:var(--surface-alt);border-radius:10px;">
                  <div class="row-between" style="margin-bottom:6px;">
                    <div class="row">
                      <span class="badge">${colorNames[h.color] || h.color}</span>
                      <span style="font-size:12.5px;font-weight:700;color:var(--text-muted)">${esc(h.label || h.hlKey)}</span>
                    </div>
                    ${h.itemKey ? `<button class="btn btn-outline btn-sm" data-open-item="${esc(h.itemKey)}">前往查看 →</button>` : ""}
                  </div>
                  <div><mark class="user-hl user-hl-${h.color}">${esc(h.snippet)}</mark></div>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}

        ${showNotes && noteEntries.length ? `
          <div class="card">
            <h3 style="margin:0 0 12px;font-size:16px;">📝 我的個人筆記 (${noteEntries.length})</h3>
            <div class="stack" style="gap:10px;">
              ${noteEntries.map(n => `
                <div style="padding:12px 14px;background:var(--surface-alt);border-radius:10px;">
                  <div class="row-between" style="margin-bottom:6px;">
                    <strong>${esc(n.title)}</strong>
                    <button class="btn btn-outline btn-sm" data-open-item="${esc(n.itemKey)}">前往查看 →</button>
                  </div>
                  <div style="white-space:pre-wrap;font-size:14px;">${esc(n.text)}</div>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}

        ${showTags && tagEntries.length ? `
          <div class="card">
            <h3 style="margin:0 0 12px;font-size:16px;">⭐ 收藏與分類標記 (${tagEntries.length})</h3>
            <div class="stack" style="gap:8px;">
              ${tagEntries.map(t => `
                <div class="row-between" style="padding:10px 14px;background:var(--surface-alt);border-radius:10px;">
                  <div>
                    <div class="row" style="margin-bottom:4px;">${t.tags.map(tg => `<span class="badge amber">${tagNames[tg] || tg}</span>`).join("")}</div>
                    <div style="font-size:14px;font-weight:600;">${esc(t.title)}</div>
                  </div>
                  <button class="btn btn-outline btn-sm" data-open-item="${esc(t.itemKey)}">前往複習 →</button>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}
      </div>
    `;

    area.querySelectorAll("[data-ntab]").forEach(b => b.addEventListener("click", () => { notesFilter.tab = b.dataset.ntab; renderNotesHub(area); }));
    bindSafeSearch("notesSearch", (val) => { notesFilter.q = val; renderNotesHub(area); });
    document.getElementById("hlColorFilter")?.addEventListener("change", (e) => { notesFilter.color = e.target.value; renderNotesHub(area); });
    area.querySelectorAll("[data-open-item]").forEach(b => b.addEventListener("click", () => openItemKey(b.dataset.openItem)));
  }

  function describeItemKey(itemKey) {
    if (itemKey.startsWith("g:")) {
      const g = getGlossary().find(x => x.id === itemKey.slice(2));
      return g ? `📖 名詞｜${g.term} (${g.en})` : itemKey;
    }
    if (itemKey.startsWith("q:")) {
      const q = getQuestionById(itemKey.slice(2));
      return q ? `📝 題目 [${q.subject}]｜${q.stem.slice(0, 70)}...` : itemKey;
    }
    return itemKey;
  }

  function openItemKey(itemKey) {
    if (itemKey.startsWith("g:")) {
      const g = getGlossary().find(x => x.id === itemKey.slice(2));
      if (g) navigate("glossary", { q: g.term, subject: "ALL", category: "ALL" });
    } else if (itemKey.startsWith("q:")) {
      const q = getQuestionById(itemKey.slice(2));
      if (q) startQuizSession([q], `筆記複習：${q.subject}`, "practice", "custom", q.subject);
    }
  }

  /* ========================================================================
     8. STUDY SCHEDULE VIEW (22-Week 2027 Roadmap)
     ======================================================================== */
  function renderSchedule(area) {
    const st = window.IPASStorage.getState();
    const sched = window.IPAS_SCHEDULE;
    const track = st.settings.interTrack || "L22";

    const visibleWeeks = sched.weeks.filter(w => {
      if (w.track === "ALL") return true;
      if (track === "BOTH") return true;
      return w.track === track;
    });

    const p1Tasks = visibleWeeks.filter(w => w.phase === 1).flatMap(w => w.tasks);
    const p2Tasks = visibleWeeks.filter(w => w.phase === 2).flatMap(w => w.tasks);
    const p1Done = p1Tasks.filter(t => st.scheduleChecks[t.id]).length;
    const p2Done = p2Tasks.filter(t => st.scheduleChecks[t.id]).length;

    area.innerHTML = `
      <div class="stack">
        <div class="card">
          <div class="row-between" style="margin-bottom:12px;">
            <div>
              <h3 style="margin:0 0 4px;">📅 專屬 22 週雙證照備考路線圖</h3>
              <p style="margin:0;font-size:13.5px;color:var(--text-muted)">${esc(sched.overview.dailyAdvice)}</p>
            </div>
            <div class="row">
              <span style="font-size:13px;font-weight:700;">中級選考路線：</span>
              <select class="select" id="schedTrackSel">
                <option value="L22" ${track === "L22" ? "selected" : ""}>數據分析證書（L21 + L22）</option>
                <option value="L23" ${track === "L23" ? "selected" : ""}>機器學習證書（L21 + L23）</option>
                <option value="BOTH" ${track === "BOTH" ? "selected" : ""}>雙證書全修（L21 + L22 + L23）</option>
              </select>
            </div>
          </div>

          <div class="grid-2">
            <div style="background:var(--primary-soft);padding:14px 16px;border-radius:12px;">
              <div class="row-between" style="margin-bottom:6px;">
                <strong style="color:var(--primary)">階段一｜2027年3月 初級完勝（W1–W13）</strong>
                <strong>${p1Done} / ${p1Tasks.length}</strong>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${p1Tasks.length ? Math.round((p1Done / p1Tasks.length) * 100) : 0}%"></div></div>
            </div>
            <div style="background:var(--purple-soft);padding:14px 16px;border-radius:12px;">
              <div class="row-between" style="margin-bottom:6px;">
                <strong style="color:var(--purple)">階段二｜2027年5月 中級衝刺（W14–W22）</strong>
                <strong>${p2Done} / ${p2Tasks.length}</strong>
              </div>
              <div class="progress-track"><div class="progress-fill" style="background:linear-gradient(90deg,#7c3aed,#4f46e5);width:${p2Tasks.length ? Math.round((p2Done / p2Tasks.length) * 100) : 0}%"></div></div>
            </div>
          </div>
        </div>

        <div class="stack" style="gap:12px;">
          ${visibleWeeks.map(w => {
            const allDone = w.tasks.every(t => st.scheduleChecks[t.id]);
            return `
              <div class="week-card phase-${w.phase} ${allDone ? "all-done" : ""}">
                <div class="row-between">
                  <div class="row">
                    <span class="badge ${w.phase === 1 ? "blue" : "purple"}">第 ${w.week} 週</span>
                    <span style="font-size:12.5px;color:var(--text-soft);font-weight:600;">${esc(w.dateRange)}</span>
                    ${w.track !== "ALL" ? `<span class="badge amber">${w.track} 選考</span>` : ""}
                  </div>
                  ${allDone ? `<span class="badge green">✅ 本週達標</span>` : ""}
                </div>
                <h4 style="margin:8px 0 4px;font-size:16px;">${esc(w.title)}</h4>
                <div style="font-size:13px;color:var(--text-muted);margin-bottom:8px;">🎯 重點範圍：${esc(w.focus)}</div>
                <div>
                  ${w.tasks.map((t, ti) => {
                    const checked = !!st.scheduleChecks[t.id];
                    return `
                      <div class="task-check-item ${checked ? "done" : ""}">
                        <input type="checkbox" id="chk_${t.id}" data-task-id="${t.id}" ${checked ? "checked" : ""} />
                        <label for="chk_${t.id}" class="task-text" style="flex:1;cursor:pointer;font-size:14px;">${esc(t.text)}</label>
                        ${t.action ? `<button class="btn btn-outline btn-sm" data-sched-act='${JSON.stringify(t.action)}'>前往練習 →</button>` : ""}
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;

    document.getElementById("schedTrackSel").addEventListener("change", (e) => {
      window.IPASStorage.updateSettings({ interTrack: e.target.value });
      renderSchedule(area);
      updateSidebarBadges();
    });
    area.querySelectorAll("[data-task-id]").forEach(cb => cb.addEventListener("change", () => {
      window.IPASStorage.toggleScheduleTask(cb.dataset.taskId);
      renderSchedule(area);
    }));
    area.querySelectorAll("[data-sched-act]").forEach(btn => btn.addEventListener("click", () => {
      const act = JSON.parse(btn.dataset.schedAct);
      navigate(act.view, act);
    }));
  }

  /* ========================================================================
     9. SETTINGS, CLOUD AUTO-SYNC, LIVE AI CONFIG & BACKUP VIEW
     ======================================================================== */
  function renderSettings(area) {
    const s = window.IPASStorage.getState().settings;
    const syncInfo = window.IPASCloudSync ? window.IPASCloudSync.getStatus() : { status: "unconfigured", lastError: "", lastSyncAt: 0 };
    const isConnected = !!(s.syncEnabled && s.syncToken);
    const tokenUrl = "https://github.com/settings/tokens/new?scopes=gist&description=iPAS-AI-Study-Hub-Sync";

    area.innerHTML = `
      <div class="stack">
        <!-- Cloud Auto-Sync Card (Method 2: GitHub Private Gist + Smart Merge) -->
        <div class="card" style="border-top:4px solid var(--primary);">
          <div class="row-between" style="margin-bottom:8px;">
            <h3 style="margin:0;">☁️ 跨電腦／跨裝置免費雲端自動同步（GitHub 私有 Gist）</h3>
            <span class="badge ${isConnected ? (syncInfo.status === "error" ? "red" : "green") : "amber"}">
              ${isConnected
                ? (syncInfo.status === "syncing" ? "🔄 同步中..." : syncInfo.status === "error" ? "⚠️ 連線異常" : `✅ 已連線・上次同步：${window.IPASCloudSync.formatRelativeTime(s.lastSyncAt)}`)
                : "尚未啟用雲端同步"}
            </span>
          </div>
          <p style="margin:0 0 12px;font-size:13.5px;color:var(--text-muted)">
            支援<strong>多台電腦與手機自動雙向同步</strong>！所有答題紀錄、錯題本、螢光筆畫線、個人筆記、收藏標記、進度規劃表與「接續上次複習位置」皆以<strong>私有加密 Gist</strong> 存於您個人 GitHub 帳號，內建<strong>智慧合併（Smart Merge）</strong>絕不覆蓋另一台電腦的新筆記（且 Token 與 AI API Key 僅留存本機、絕不上傳雲端）。
          </p>

          <div class="sync-guide-box">
            <strong>📋 60 秒完成設定（完全免費、免架伺服器）：</strong>
            <ol>
              <li>登入 GitHub（免費帳號即可），點擊此連結開啟權限已預選好的頁面：<a href="${tokenUrl}" target="_blank" rel="noopener">點我前往建立 GitHub Gist 專屬 Token ↗</a></li>
              <li>確認僅勾選 <code>gist</code> 權限、有效期限可選 <strong>No expiration（永不過期）</strong>，拉到最下方按綠色 <strong>Generate token</strong>，複製 <code>ghp_...</code> 開頭的代碼。</li>
              <li>將該 Token 貼到下方並按 <strong>「☁️ 連線並立即同步」</strong>！換到第二台電腦時，只需貼上<strong>同一組 Token</strong>，系統就會自動找到您雲端的進度並智慧合併！</li>
            </ol>
          </div>

          <div class="grid-2">
            <div>
              <label style="font-size:13px;font-weight:700;display:block;margin-bottom:5px;">GitHub Personal Access Token（僅需 gist 權限）</label>
              <input class="input" style="width:100%;" type="password" id="setSyncToken" value="${esc(s.syncToken || "")}" placeholder="貼上 ghp_... 開頭的 GitHub Token" />
            </div>
            <div>
              <label style="font-size:13px;font-weight:700;display:block;margin-bottom:5px;">雲端同步檔 ID（留空自動偵測或新建）</label>
              <input class="input" style="width:100%;font-family:var(--font-mono);font-size:13px;" type="text" id="setSyncGistId" value="${esc(s.syncGistId || "")}" placeholder="首次設定可留空，系統將自動建立並綁定" />
            </div>
          </div>

          <div class="row" style="margin-top:12px;">
            <label style="display:inline-flex;align-items:center;gap:7px;font-size:13.5px;cursor:pointer;">
              <input type="checkbox" id="setSyncAuto" ${s.syncAuto !== false ? "checked" : ""} style="width:16px;height:16px;accent-color:var(--primary);" />
              開啟自動同步（開啟網頁自動抓最新、每次答題／畫線／寫筆記後自動背景上傳）
            </label>
          </div>

          <div class="row" style="margin-top:14px;">
            <button class="btn btn-primary" id="connectSyncBtn">☁️ ${isConnected ? "立即雙向智慧同步" : "連線並立即同步"}</button>
            ${s.syncGistId ? `<button class="btn btn-outline btn-sm" id="copyGistIdBtn">📋 複製同步檔 ID</button>` : ""}
            ${isConnected ? `<button class="btn btn-ghost btn-sm" id="disconnectSyncBtn" style="margin-left:auto;color:var(--danger);">🔌 解除本機雲端連線</button>` : ""}
          </div>

          <div id="syncFeedbackBox" style="margin-top:10px;font-size:13px;color:${syncInfo.status === "error" ? "var(--danger)" : "var(--text-muted)"};">
            ${syncInfo.lastError ? `⚠️ ${esc(syncInfo.lastError)}` : (isConnected ? `已綁定私有檔 <code>${esc(window.IPASCloudSync.GIST_FILENAME)}</code>（ID: <code>${esc(s.syncGistId)}</code>）` : "")}
          </div>
        </div>

        <div class="card">
          <h3 style="margin:0 0 12px;">📅 考試日期與選考科目設定</h3>
          <div class="grid-3">
            <div>
              <label style="font-size:13px;font-weight:700;display:block;margin-bottom:5px;">2027 初級預計考試日期</label>
              <input class="input" style="width:100%;" type="date" id="setPrimaryDate" value="${esc(s.primaryExamDate)}" />
            </div>
            <div>
              <label style="font-size:13px;font-weight:700;display:block;margin-bottom:5px;">2027 中級預計考試日期</label>
              <input class="input" style="width:100%;" type="date" id="setInterDate" value="${esc(s.interExamDate)}" />
            </div>
            <div>
              <label style="font-size:13px;font-weight:700;display:block;margin-bottom:5px;">中級選考科目路線</label>
              <select class="select" style="width:100%;" id="setTrack">
                <option value="L22" ${s.interTrack === "L22" ? "selected" : ""}>數據分析證書 (L21 + L22)</option>
                <option value="L23" ${s.interTrack === "L23" ? "selected" : ""}>機器學習證書 (L21 + L23)</option>
                <option value="BOTH" ${s.interTrack === "BOTH" ? "selected" : ""}>雙證書全修 (L21 + L22 + L23)</option>
              </select>
            </div>
          </div>
          <div style="margin-top:14px;">
            <button class="btn btn-primary" id="saveExamDatesBtn">💾 儲存考試設定</button>
          </div>
        </div>

        <div class="card">
          <h3 style="margin:0 0 6px;">🤖 線上即時 AI 錯題家教設定（選填）</h3>
          <p style="margin:0 0 14px;font-size:13.5px;color:var(--text-muted)">
            本系統所有 2,450 題（950 歷屆＋1,500 模擬）皆已內建<strong>離線免金鑰 AI 錯題解析</strong>！<br>
            若想在答錯時進一步「線上追問 AI 家教」或「請 AI 用不同生活案例重講」，可填入您的免費 Google Gemini API Key 或 OpenAI API Key（金鑰僅儲存於您的本機瀏覽器，絕不上傳雲端）。
          </p>
          <div class="grid-2">
            <div>
              <label style="font-size:13px;font-weight:700;display:block;margin-bottom:5px;">AI 服務商</label>
              <select class="select" style="width:100%;" id="setAiProvider">
                <option value="gemini" ${s.aiProvider === "gemini" ? "selected" : ""}>Google Gemini（推薦，免費額度高）</option>
                <option value="openai" ${s.aiProvider === "openai" ? "selected" : ""}>OpenAI / 相容 Endpoint</option>
              </select>
            </div>
            <div>
              <label style="font-size:13px;font-weight:700;display:block;margin-bottom:5px;">模型名稱</label>
              <input class="input" style="width:100%;" type="text" id="setAiModel" value="${esc(s.aiModel)}" placeholder="gemini-2.5-flash 或 gpt-4o-mini" />
            </div>
            <div>
              <label style="font-size:13px;font-weight:700;display:block;margin-bottom:5px;">API Key</label>
              <input class="input" style="width:100%;" type="password" id="setAiKey" value="${esc(s.aiApiKey)}" placeholder="貼上您的 API Key..." />
            </div>
            <div>
              <label style="font-size:13px;font-weight:700;display:block;margin-bottom:5px;">OpenAI Base URL（僅選 OpenAI 時使用）</label>
              <input class="input" style="width:100%;" type="text" id="setAiBaseUrl" value="${esc(s.aiBaseUrl)}" />
            </div>
          </div>
          <div class="row" style="margin-top:14px;">
            <button class="btn btn-indigo" id="saveAiCfgBtn">💾 儲存 AI 設定</button>
          </div>
        </div>

        <div class="card">
          <h3 style="margin:0 0 6px;">📦 離線檔案備份與智慧合併還原</h3>
          <p style="margin:0 0 14px;font-size:13.5px;color:var(--text-muted)">
            除上方的自動雲端同步外，您也可隨時手動匯出 JSON 備份檔保存於硬碟；匯入時系統已預設啟用「智慧合併」，不會覆蓋遺失其他裝置的新紀錄。
          </p>
          <div class="row">
            <button class="btn btn-primary" id="exportDataBtn">⬇️ 匯出完整進度備份 (.json)</button>
            <label class="btn btn-outline" style="cursor:pointer;">
              ⬆️ 匯入備份檔（智慧合併）
              <input type="file" id="importDataInput" accept=".json" style="display:none;" />
            </label>
            <button class="btn btn-danger" id="resetDataBtn" style="margin-left:auto;">🗑️ 清除本機紀錄</button>
          </div>
        </div>
      </div>
    `;

    // Cloud Sync handlers
    document.getElementById("setSyncAuto")?.addEventListener("change", (e) => {
      window.IPASStorage.updateSettings({ syncAuto: e.target.checked }, false);
      toast(e.target.checked ? "✅ 已開啟背景自動雲端同步" : "已切換為手動點擊同步");
    });

    document.getElementById("connectSyncBtn")?.addEventListener("click", async () => {
      const token = document.getElementById("setSyncToken").value.trim();
      const gistId = document.getElementById("setSyncGistId").value.trim();
      const auto = document.getElementById("setSyncAuto").checked;
      const fb = document.getElementById("syncFeedbackBox");
      if (!token) {
        toast("⚠️ 請先貼上 GitHub Personal Access Token");
        return;
      }
      window.IPASStorage.updateSettings({ syncAuto: auto }, false);
      fb.style.color = "var(--primary)";
      fb.textContent = "🔄 正在連線 GitHub 並進行雙向智慧合併同步，請稍候...";
      const res = await window.IPASCloudSync.syncNow({ token, gistId });
      if (res.ok) {
        toast(res.createdNew ? "🎉 已自動建立私有雲端同步檔並完成上傳！" : "✅ 雲端雙向智慧合併同步完成！");
        updateSidebarBadges();
        renderSettings(area);
      } else {
        fb.style.color = "var(--danger)";
        fb.textContent = `⚠️ 同步失敗：${res.error || res.reason}`;
      }
    });

    document.getElementById("copyGistIdBtn")?.addEventListener("click", () => {
      const id = window.IPASStorage.getState().settings.syncGistId;
      if (id && navigator.clipboard) {
        navigator.clipboard.writeText(id).then(() => toast("📋 已複製同步檔 ID！"));
      }
    });

    document.getElementById("disconnectSyncBtn")?.addEventListener("click", () => {
      if (confirm("確定要解除這台電腦的雲端連線嗎？（您的本機紀錄與雲端備份檔都不會被刪除）")) {
        window.IPASCloudSync.disconnect();
        toast("已解除雲端同步連線");
        renderSettings(area);
      }
    });

    document.getElementById("saveExamDatesBtn").addEventListener("click", () => {
      window.IPASStorage.updateSettings({
        primaryExamDate: document.getElementById("setPrimaryDate").value,
        interExamDate: document.getElementById("setInterDate").value,
        interTrack: document.getElementById("setTrack").value
      });
      updateSidebarBadges();
      toast("✅ 考試日期與選考路線已儲存！");
    });

    document.getElementById("saveAiCfgBtn").addEventListener("click", () => {
      window.IPASStorage.updateSettings({
        aiProvider: document.getElementById("setAiProvider").value,
        aiModel: document.getElementById("setAiModel").value.trim() || "gemini-2.5-flash",
        aiApiKey: document.getElementById("setAiKey").value.trim(),
        aiBaseUrl: document.getElementById("setAiBaseUrl").value.trim() || "https://api.openai.com/v1"
      }, false);
      toast("✅ 線上 AI 家教設定已儲存！");
    });

    document.getElementById("exportDataBtn").addEventListener("click", () => {
      const blob = new Blob([window.IPASStorage.exportJSON()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ipas-ai-study-backup-${window.IPASStorage.todayStr()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast("📦 已匯出完整學習備份檔！");
    });

    document.getElementById("importDataInput").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          window.IPASStorage.importJSON(reader.result, true);
          applyThemeAndFont();
          updateSidebarBadges();
          renderSettings(area);
          toast("✅ 學習紀錄與畫線筆記智慧合併成功！");
        } catch (err) {
          toast("❌ 匯入失敗：" + err.message);
        }
      };
      reader.readAsText(file);
    });

    document.getElementById("resetDataBtn").addEventListener("click", () => {
      if (confirm("確定要清除這台電腦上的所有本機答題紀錄、錯題本、畫線與筆記嗎？此操作無法復原（建議先匯出備份）。")) {
        window.IPASStorage.resetAll();
        applyThemeAndFont();
        updateSidebarBadges();
        toast("已重置本機學習紀錄");
        navigate("dashboard");
      }
    });
  }

  /* ========================================================================
     GLOBAL INIT & KEYBOARD SHORTCUTS
     ======================================================================== */
  function init() {
    applyThemeAndFont();

    // Navigation clicks
    document.querySelectorAll("#mainNav .nav-item").forEach(btn => {
      btn.addEventListener("click", () => navigate(btn.getAttribute("data-view")));
    });

    // Mobile sidebar
    document.getElementById("openSidebarBtn")?.addEventListener("click", () => document.getElementById("sidebar").classList.add("open"));
    document.getElementById("closeSidebarBtn")?.addEventListener("click", () => document.getElementById("sidebar").classList.remove("open"));

    // Theme & Font toggles
    document.getElementById("themeToggleBtn")?.addEventListener("click", () => {
      const cur = window.IPASStorage.getState().settings.theme;
      window.IPASStorage.updateSettings({ theme: cur === "dark" ? "light" : "dark" });
      applyThemeAndFont();
    });
    document.getElementById("fontToggleBtn")?.addEventListener("click", () => {
      const order = ["normal", "large", "xlarge"];
      const cur = window.IPASStorage.getState().settings.font || "normal";
      const next = order[(order.indexOf(cur) + 1) % order.length];
      window.IPASStorage.updateSettings({ font: next });
      applyThemeAndFont();
    });

    // Quick resume button
    document.getElementById("quickResumeBtn")?.addEventListener("click", resumeLastSession);

    // Modals close
    document.getElementById("closeLightboxBtn")?.addEventListener("click", () => { document.getElementById("imgLightbox").style.display = "none"; });
    document.getElementById("imgLightbox")?.addEventListener("click", (e) => { if (e.target.id === "imgLightbox") e.target.style.display = "none"; });
    document.getElementById("closeTermModalBtn")?.addEventListener("click", () => { document.getElementById("termModal").style.display = "none"; });
    document.getElementById("termModal")?.addEventListener("click", (e) => { if (e.target.id === "termModal") e.target.style.display = "none"; });

    // Cloud Auto-Sync pill & live lifecycle
    const syncPill = document.getElementById("cloudSyncPill");
    function updateSyncPillUI(info) {
      if (!syncPill) return;
      syncPill.className = "sync-pill";
      if (info.status === "syncing") {
        syncPill.classList.add("syncing");
        syncPill.textContent = "🔄 雲端同步中...";
      } else if (info.status === "synced") {
        syncPill.classList.add("synced");
        syncPill.textContent = `☁️ 已同步 (${window.IPASCloudSync.formatRelativeTime(info.lastSyncAt)})`;
      } else if (info.status === "error") {
        syncPill.classList.add("error");
        syncPill.textContent = "⚠️ 同步異常（點我重試）";
        syncPill.title = info.lastError || "點擊重試雲端同步";
      } else if (info.status === "idle") {
        syncPill.classList.add("synced");
        syncPill.textContent = `☁️ 雲端同步 (${window.IPASCloudSync.formatRelativeTime(info.lastSyncAt)})`;
      } else {
        syncPill.textContent = "☁️ 設定雲端同步";
      }
    }

    if (window.IPASCloudSync) {
      window.IPASCloudSync.onStatusChange(updateSyncPillUI);
      syncPill?.addEventListener("click", async () => {
        const st = window.IPASStorage.getState().settings;
        if (!st.syncEnabled || !st.syncToken) {
          navigate("settings");
          return;
        }
        const res = await window.IPASCloudSync.syncNow();
        if (res.ok) {
          toast("☁️ 跨裝置雙向智慧同步完成！");
          updateSidebarBadges();
          if (!quiz) render();
        } else if (res.error) {
          toast("⚠️ " + res.error);
        }
      });

      window.IPASCloudSync.init(() => {
        updateSidebarBadges();
        if (!quiz) render();
      });

      // Keep relative sync time fresh every 30s
      setInterval(() => {
        const cur = window.IPASCloudSync.getStatus();
        if (cur.status === "synced" || cur.status === "idle") updateSyncPillUI(cur);
      }, 30000);
    }

    // Highlighter init
    window.IPASHighlighter.init(() => {
      updateSidebarBadges();
      toast("🖍️ 畫線標記已自動儲存");
    });

    // Keyboard shortcuts inside quiz (ignore when typing in input/textarea)
    document.addEventListener("keydown", (e) => {
      if (!quiz) return;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (e.key === "ArrowRight") {
        document.getElementById("nextQBtn")?.click();
      } else if (e.key === "ArrowLeft") {
        document.getElementById("prevQBtn")?.click();
      } else if (["1", "2", "3", "4"].includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        document.querySelector(`[data-choose-idx="${idx}"]:not(:disabled)`)?.click();
      } else if (["a", "b", "c", "d", "A", "B", "C", "D"].includes(e.key)) {
        const idx = LETTERS.indexOf(e.key.toUpperCase());
        document.querySelector(`[data-choose-idx="${idx}"]:not(:disabled)`)?.click();
      }
    });

    updateSidebarBadges();
    navigate("dashboard");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
