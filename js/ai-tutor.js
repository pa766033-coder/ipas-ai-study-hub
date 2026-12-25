/* ==========================================================================
   Dual-Tier AI Wrong-Answer Tutor Engine
   Tier 1: Instant Built-in Offline Structured Analysis (0 latency, works always)
   Tier 2: Optional Live Gemini / OpenAI-compatible API Deep-Dive & Follow-Up Chat
   ========================================================================== */
window.IPASAITutor = (function () {
  function buildPrompt(question, shuffledOptions, chosenDisplayIdx, correctDisplayIdx, followUpQuestion) {
    const letters = ["A", "B", "C", "D"];
    const optsText = shuffledOptions.map((o, i) => `(${letters[i]}) ${o.text}`).join("\n");
    const chosenText = chosenDisplayIdx !== null ? `(${letters[chosenDisplayIdx]}) ${shuffledOptions[chosenDisplayIdx].text}` : "未作答";
    const correctText = `(${letters[correctDisplayIdx]}) ${shuffledOptions[correctDisplayIdx].text}`;

    if (followUpQuestion) {
      return `你是台灣經濟部 iPAS「AI應用規劃師」專屬 AI 家教，擅長用台灣繁體中文與生活化白話文講解考題。
【原題目】(${question.subject} ${question.level})
${question.groupContext ? "【題組情境】" + question.groupContext + "\n" : ""}${question.stem}
【選項】
${optsText}
【官方正確答案】${correctText}
【考生剛剛選的選項】${chosenText}

【考生追問】${followUpQuestion}

請用清晰、條理分明且白話的方式直接回答考生的追問，必要時舉生活或台灣產業的實際例子，控制在 250 字以內。`;
    }

    return `你是台灣經濟部 iPAS「AI應用規劃師」專屬 AI 錯題解析家教。考生剛剛做錯了這題，請用**台灣繁體中文、超好懂的白話文**進行深度錯題解析：

【科目與來源】${question.subject} (${question.level}) ${question.session || "模擬試題"}
${question.groupContext ? "【題組情境】\n" + question.groupContext + "\n" : ""}【題目】
${question.stem}

【選項】
${optsText}

【考生誤選】${chosenText}
【正確答案】${correctText}

請依下列 4 個重點回覆（精簡扼要、白話易懂、總字數約 250-350 字）：
1. 🎯 為什麼正解是 (${letters[correctDisplayIdx]})？（用生活比喻講透核心觀念）
2. ❌ 為什麼你選的 (${chosenDisplayIdx !== null ? letters[chosenDisplayIdx] : "-"}) 是錯的？（直接破解這個選項的混淆陷阱）
3. 🔍 其他誘答選項一句話排除
4. 💡 考場一秒秒殺口訣`;
  }

  async function callLiveAI(question, shuffledOptions, chosenDisplayIdx, correctDisplayIdx, followUpQuestion = "") {
    const settings = window.IPASStorage.getState().settings;
    const apiKey = (settings.aiApiKey || "").trim();
    if (!apiKey) {
      throw new Error("NO_KEY");
    }

    const prompt = buildPrompt(question, shuffledOptions, chosenDisplayIdx, correctDisplayIdx, followUpQuestion);

    if (settings.aiProvider === "gemini") {
      const model = (settings.aiModel || "gemini-2.5-flash").trim();
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 1024 }
        })
      });
      if (!res.ok) {
        const errTxt = await res.text();
        throw new Error(`Gemini API 錯誤 (${res.status}): ${errTxt.slice(0, 180)}`);
      }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join("") || "";
      if (!text) throw new Error("AI 未回傳內容，請確認模型名稱或額度。");
      return text;
    } else {
      // OpenAI-compatible endpoint
      const base = (settings.aiBaseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
      const model = (settings.aiModel || "gpt-4o-mini").trim();
      const res = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          messages: [
            { role: "system", content: "你是台灣經濟部 iPAS AI應用規劃師專業家教，總是用台灣繁體中文與白話比喻解析考題。" },
            { role: "user", content: prompt }
          ]
        })
      });
      if (!res.ok) {
        const errTxt = await res.text();
        throw new Error(`OpenAI 相容 API 錯誤 (${res.status}): ${errTxt.slice(0, 180)}`);
      }
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content || "";
      if (!text) throw new Error("AI 未回傳內容。");
      return text;
    }
  }

  /**
   * Find matching glossary terms for a question (via explicit q.terms OR auto-scanning text).
   */
  function findRelatedGlossary(question) {
    const glossary = window.IPAS_GLOSSARY || [];
    if (!glossary.length) return [];
    const hay = `${question.groupContext || ""} ${question.stem || ""} ${(question.options || []).join(" ")} ${question.explanation || ""}`.toLowerCase();
    const explicit = new Set((question.terms || []).map(t => t.toLowerCase()));
    const matched = [];
    const seen = new Set();

    // First priority: explicit terms
    for (const g of glossary) {
      if (seen.has(g.id)) continue;
      const keys = [g.term, g.en, ...(g.aliases || [])].filter(Boolean);
      if (keys.some(k => explicit.has(k.toLowerCase()))) {
        matched.push(g);
        seen.add(g.id);
      }
    }

    // Second priority: substring match on stem/options
    for (const g of glossary) {
      if (matched.length >= 6) break;
      if (seen.has(g.id)) continue;
      const keys = [g.term, ...(g.aliases || [])].filter(k => k && k.length >= 2);
      for (const k of keys) {
        const kl = k.toLowerCase();
        // Avoid accidental short English substring collisions
        if (/^[a-z0-9\-]+$/.test(kl) && kl.length <= 4) {
          const re = new RegExp(`\\b${kl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
          if (re.test(hay)) {
            matched.push(g);
            seen.add(g.id);
            break;
          }
        } else if (hay.includes(kl)) {
          matched.push(g);
          seen.add(g.id);
          break;
        }
      }
    }
    return matched.slice(0, 6);
  }

  /**
   * Generate structured Tier-1 instant explanation object (always works offline).
   */
  function buildInstantAnalysis(question, shuffledOptions, chosenDisplayIdx, correctDisplayIdx) {
    const letters = ["A", "B", "C", "D"];
    const correctOpt = shuffledOptions[correctDisplayIdx];
    const chosenOpt = chosenDisplayIdx !== null ? shuffledOptions[chosenDisplayIdx] : null;
    const isCorrect = chosenDisplayIdx === correctDisplayIdx;

    const correctNote = (question.optionNotes && question.optionNotes[correctOpt.origIdx])
      ? question.optionNotes[correctOpt.origIdx]
      : "";

    const wrongNote = (!isCorrect && chosenOpt && question.optionNotes && question.optionNotes[chosenOpt.origIdx])
      ? question.optionNotes[chosenOpt.origIdx]
      : (!isCorrect && chosenOpt
        ? `你選擇的 (${letters[chosenDisplayIdx]})「${chosenOpt.text.slice(0, 60)}${chosenOpt.text.length > 60 ? "..." : ""}」不符合本題情境或定義關鍵條件；請對照下方核心考點與正解 (${letters[correctDisplayIdx]}) 的關鍵差異！`
        : "");

    const relatedTerms = findRelatedGlossary(question);

    // Fallback synthesis if explanation is brief
    let mainExplain = question.explanation || "";
    if (!mainExplain) {
      const termHints = relatedTerms.slice(0, 2).map(t => `【${t.term}】${t.plainExplain}`).join("\n");
      mainExplain = `本題正確答案為 (${letters[correctDisplayIdx]})「${correctOpt.text}」。${termHints ? "\n\n核心觀念白話速覽：\n" + termHints : ""}`;
    }

    const otherNotes = shuffledOptions.map((o, idx) => {
      const note = question.optionNotes && question.optionNotes[o.origIdx];
      return {
        letter: letters[idx],
        isCorrect: idx === correctDisplayIdx,
        isChosen: idx === chosenDisplayIdx,
        text: o.text,
        note: note || ""
      };
    });

    return {
      isCorrect,
      correctLetter: letters[correctDisplayIdx],
      chosenLetter: chosenDisplayIdx !== null ? letters[chosenDisplayIdx] : null,
      mainExplain,
      correctNote,
      wrongNote,
      tip: question.tip || "",
      otherNotes,
      relatedTerms
    };
  }

  return {
    buildInstantAnalysis,
    callLiveAI,
    findRelatedGlossary
  };
})();
