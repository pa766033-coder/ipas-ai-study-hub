/* ==========================================================================
   Deterministic Character-Offset Highlighter & Underliner Engine
   Works on any element with data-hl-key="..." (stems, explanations, glossary)
   ========================================================================== */
window.IPASHighlighter = (function () {
  const toolbar = () => document.getElementById("hlToolbar");
  let activeSelection = null; // { el, hlKey, itemKey, label, start, end, text }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * Render plain text with saved character-offset highlight ranges into HTML.
   */
  function renderHighlightedHTML(text, hlKey) {
    const raw = String(text || "");
    const ranges = (window.IPASStorage.getHighlights(hlKey) || [])
      .filter(r => r.start >= 0 && r.end > r.start && r.start < raw.length)
      .map(r => ({ start: r.start, end: Math.min(r.end, raw.length), color: r.color }))
      .sort((a, b) => a.start - b.start);

    if (ranges.length === 0) return escapeHtml(raw);

    let html = "";
    let cursor = 0;
    for (const r of ranges) {
      if (r.start < cursor) continue;
      if (r.start > cursor) {
        html += escapeHtml(raw.slice(cursor, r.start));
      }
      html += `<mark class="user-hl user-hl-${r.color}" data-hl-start="${r.start}" data-hl-end="${r.end}" title="點擊可清除此段畫線">${escapeHtml(raw.slice(r.start, r.end))}</mark>`;
      cursor = r.end;
    }
    if (cursor < raw.length) {
      html += escapeHtml(raw.slice(cursor));
    }
    return html;
  }

  /**
   * Merge a new range (or clear an existing range) against saved non-overlapping ranges.
   */
  function applyRangeUpdate(hlKey, itemKey, label, rawText, start, end, color) {
    let ranges = (window.IPASStorage.getHighlights(hlKey) || []).map(r => Object.assign({}, r));
    const next = [];

    // Carve out [start, end) from all existing ranges
    for (const r of ranges) {
      if (r.end <= start || r.start >= end) {
        next.push(r);
      } else {
        if (r.start < start) {
          next.push(Object.assign({}, r, { end: start, snippet: rawText.slice(r.start, start) }));
        }
        if (r.end > end) {
          next.push(Object.assign({}, r, { start: end, snippet: rawText.slice(end, r.end) }));
        }
      }
    }

    if (color !== "clear") {
      next.push({
        start,
        end,
        color,
        snippet: rawText.slice(start, end),
        itemKey: itemKey || "",
        label: label || ""
      });
    }

    // Sort and coalesce adjacent identical colors
    next.sort((a, b) => a.start - b.start);
    const merged = [];
    for (const r of next) {
      const last = merged[merged.length - 1];
      if (last && last.color === r.color && last.end === r.start) {
        last.end = r.end;
        last.snippet = rawText.slice(last.start, last.end);
      } else {
        merged.push(r);
      }
    }

    window.IPASStorage.setHighlights(hlKey, merged);
  }

  /**
   * Compute character offset of a DOM node + offset within a highlightable container.
   */
  function getCharOffset(container, targetNode, targetOffset) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);
    let total = 0;
    let node;
    while ((node = walker.nextNode())) {
      if (node === targetNode) {
        return total + targetOffset;
      }
      total += node.nodeValue.length;
    }
    // Fallback if targetNode is an element node
    if (targetNode === container) {
      let count = 0;
      for (let i = 0; i < targetOffset && i < container.childNodes.length; i++) {
        count += (container.childNodes[i].textContent || "").length;
      }
      return count;
    }
    return total;
  }

  function hideToolbar() {
    const tb = toolbar();
    if (tb) tb.classList.remove("show");
    activeSelection = null;
  }

  function showToolbarAt(x, y) {
    const tb = toolbar();
    if (!tb) return;
    const clampedX = Math.max(110, Math.min(window.innerWidth - 110, x));
    const clampedY = Math.max(52, y - 10);
    tb.style.left = clampedX + "px";
    tb.style.top = clampedY + "px";
    tb.classList.add("show");
  }

  function handleSelectionChange() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      return;
    }
    const text = sel.toString();
    if (!text || !text.trim()) return;

    const range = sel.getRangeAt(0);
    const startEl = (range.startContainer.nodeType === 3 ? range.startContainer.parentElement : range.startContainer)?.closest("[data-hl-key]");
    const endEl = (range.endContainer.nodeType === 3 ? range.endContainer.parentElement : range.endContainer)?.closest("[data-hl-key]");

    if (!startEl || startEl !== endEl) {
      hideToolbar();
      return;
    }

    const start = getCharOffset(startEl, range.startContainer, range.startOffset);
    const end = getCharOffset(startEl, range.endContainer, range.endOffset);
    if (end <= start) {
      hideToolbar();
      return;
    }

    activeSelection = {
      el: startEl,
      hlKey: startEl.getAttribute("data-hl-key"),
      itemKey: startEl.getAttribute("data-hl-item") || "",
      label: startEl.getAttribute("data-hl-label") || "",
      start,
      end
    };

    const rect = range.getBoundingClientRect();
    showToolbarAt(rect.left + rect.width / 2, rect.top);
  }

  function init(onUpdateCallback) {
    document.addEventListener("mouseup", (e) => {
      if (e.target.closest("#hlToolbar")) return;
      setTimeout(handleSelectionChange, 15);
    });

    document.addEventListener("touchend", (e) => {
      if (e.target.closest("#hlToolbar")) return;
      setTimeout(handleSelectionChange, 40);
    });

    document.addEventListener("mousedown", (e) => {
      if (!e.target.closest("#hlToolbar")) {
        hideToolbar();
      }
    });

    // Click an existing highlight mark to remove it quickly
    document.addEventListener("click", (e) => {
      const mark = e.target.closest("mark.user-hl");
      if (!mark) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return; // user is selecting text, not clicking
      const container = mark.closest("[data-hl-key]");
      if (!container) return;
      const hlKey = container.getAttribute("data-hl-key");
      const itemKey = container.getAttribute("data-hl-item") || "";
      const label = container.getAttribute("data-hl-label") || "";
      const rawText = container.textContent || "";
      const start = parseInt(mark.getAttribute("data-hl-start"), 10);
      const end = parseInt(mark.getAttribute("data-hl-end"), 10);
      if (isNaN(start) || isNaN(end)) return;

      applyRangeUpdate(hlKey, itemKey, label, rawText, start, end, "clear");
      container.innerHTML = renderHighlightedHTML(rawText, hlKey);
      if (typeof onUpdateCallback === "function") onUpdateCallback();
    });

    const tb = toolbar();
    if (tb) {
      tb.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-hl-color]");
        if (!btn || !activeSelection) return;
        const color = btn.getAttribute("data-hl-color");
        const { el, hlKey, itemKey, label, start, end } = activeSelection;
        const rawText = el.textContent || "";
        applyRangeUpdate(hlKey, itemKey, label, rawText, start, end, color);
        el.innerHTML = renderHighlightedHTML(rawText, hlKey);
        window.getSelection()?.removeAllRanges();
        hideToolbar();
        if (typeof onUpdateCallback === "function") onUpdateCallback();
      });
    }
  }

  return {
    init,
    renderHighlightedHTML,
    escapeHtml
  };
})();
