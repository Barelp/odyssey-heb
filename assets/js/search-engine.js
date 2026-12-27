/**
 * OdySearch — מנוע חיפוש מורפולוגי, ממשק חיפוש (מודאל + עמוד מלא)
 * והדגשה חכמה בעמוד היעד עבור אתר האודיסאה (odyssey-heb).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./hebrew-morph.js'));
  } else {
    root.OdySearch = factory(root.OdyMorph);
  }
})(typeof self !== 'undefined' ? self : this, function (Morph) {
  'use strict';

  const SCOPE_TO_TYPE = { poem: 0, note: 1, intro: 2 };
  const TYPE_LABELS = { 0: 'שירה', 1: 'ביאור', 2: 'מבוא' };
  const TYPE_CLASS = { 0: 'is-poem', 1: 'is-note', 2: 'is-intro' };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function decodeDelta(arr) {
    if (!arr || !arr.length) return [];
    const out = new Array(arr.length);
    let acc = 0;
    for (let i = 0; i < arr.length; i++) {
      acc += arr[i];
      out[i] = acc;
    }
    return out;
  }

  function levenshteinMax1(a, b) {
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > 1) return 2;
    if (a === b) return 0;
    let i = 0;
    let j = 0;
    let edits = 0;
    while (i < la && j < lb) {
      if (a[i] === b[j]) {
        i++;
        j++;
      } else {
        edits++;
        if (edits > 1) return 2;
        if (la > lb) i++;
        else if (lb > la) j++;
        else { i++; j++; }
      }
    }
    if (i < la || j < lb) edits++;
    return edits;
  }

  /**
   * יוצר מנוע חיפוש מעל בסיס הנתונים window.__ODY_SEARCH_DB__
   */
  function createEngine(db) {
    const analyzer = Morph.createAnalyzer(db.morph || {});
    const booksByNum = new Map();
    (db.books || []).forEach(function (b) {
      booksByNum.set(b.num, b);
    });

    const totalUnits = db.units.length;
    const decodedCache = { e: new Map(), m: new Map(), s: new Map() };

    function getPostings(layer, key) {
      const cache = decodedCache[layer];
      if (cache.has(key)) return cache.get(key);
      const raw = db.inv[layer][key];
      const dec = raw ? decodeDelta(raw) : null;
      cache.set(key, dec);
      return dec;
    }

    function unitMatchesTermByAleph(unit, qTerm) {
      const texts = [];
      const type = unit[1];
      if (type === 0) {
        texts.push(unit[4]);
      } else if (type === 1) {
        if (unit[4]) texts.push(unit[4]);
        if (unit[5]) texts.push(unit[5]);
        if (unit[3]) texts.push(unit[3]);
      } else {
        if (unit[3]) texts.push(unit[3]);
        if (unit[4]) texts.push(unit[4]);
      }
      for (let ti = 0; ti < texts.length; ti++) {
        const toks = Morph.tokenizeWithSpans(texts[ti]);
        for (let i = 0; i < toks.length; i++) {
          if (analyzer.matchTokenLevel(toks[i].raw, qTerm, false) > 0) {
            return true;
          }
        }
      }
      return false;
    }

    /**
     * החזרת Map<unitId, tierWeight> עבור מונח שאילתה יחיד
     * tier: 3 = exact (1.0), 2.5 = morph/ktiv/group (0.85), 2 = stem/silent-aleph (0.72-0.78), 1 = skeleton (0.44-0.55)
     */
    function lookupTerm(qTerm, exactOnly) {
      const hits = new Map();
      const addList = function (list, weight) {
        if (!list) return;
        for (let i = 0; i < list.length; i++) {
          const uid = list[i];
          const prev = hits.get(uid);
          if (!prev || weight > prev) hits.set(uid, weight);
        }
      };

      // שכבה 1: התאמה מדויקת
      addList(getPostings('e', qTerm.exact), 1.0);
      const col = Morph.collapseMatres(qTerm.exact);
      if (col !== qTerm.exact) {
        addList(getPostings('e', col), 0.96);
      }

      if (exactOnly) return hits;

      // שכבה 2: הרחבת ניקוד/כתיב מלא, קבוצות למה ותעתיק, תחיליות וסיומות
      addList(getPostings('m', qTerm.exact), 0.88);
      if (col !== qTerm.exact) {
        addList(getPostings('m', col), 0.86);
      }

      qTerm.morphs.forEach(function (mk) {
        if (mk === qTerm.exact) return;
        const isGroup = mk[0] === '~';
        const wE = isGroup ? 0.86 : 0.78;
        const wM = isGroup ? 0.84 : 0.72;
        addList(getPostings('e', mk), wE);
        addList(getPostings('m', mk), wM);
      });

      // שכבה 3: שלד עיצורי (כתיב מלא/חסר רחב)
      qTerm.skeletons.forEach(function (sk) {
        addList(getPostings('s', sk), 0.48);
        addList(getPostings('m', sk), 0.52);
        addList(getPostings('e', sk), 0.55);
      });

      // שכבת א׳ נחה (כגון אומאיוס -> אומיוס, איסמארוס -> איסמרוס) — מאומתת מול ניקוד הטקסט בפועל
      if (qTerm.alephAlts && qTerm.alephAlts.size > 0) {
        const verifiedCache = new Map();
        const addVerifiedList = function (list, weight) {
          if (!list) return;
          for (let i = 0; i < list.length; i++) {
            const uid = list[i];
            const prev = hits.get(uid);
            if (prev && prev >= weight) continue;
            let ok = prev > 0 ? true : verifiedCache.get(uid);
            if (ok === undefined) {
              ok = unitMatchesTermByAleph(db.units[uid], qTerm);
              verifiedCache.set(uid, ok);
            }
            if (ok) hits.set(uid, weight);
          }
        };

        qTerm.alephAlts.forEach(function (ak) {
          addVerifiedList(getPostings('e', ak), 0.76);
          addVerifiedList(getPostings('m', ak), 0.72);
        });

        if (qTerm.alephSkeletons && qTerm.alephSkeletons.size > 0) {
          qTerm.alephSkeletons.forEach(function (ask) {
            addVerifiedList(getPostings('s', ask), 0.44);
            addVerifiedList(getPostings('m', ask), 0.46);
            addVerifiedList(getPostings('e', ask), 0.48);
          });
        }
      }

      return hits;
    }

    function getUnitFullText(unit) {
      const type = unit[1];
      if (type === 0) return unit[4];
      if (type === 1) return (unit[4] ? unit[4] + ' ' : '') + unit[5];
      return (unit[3] ? unit[3] + ' ' : '') + unit[4];
    }

    function getUnitTitleText(unit) {
      const type = unit[1];
      if (type === 0) {
        const spIdx = unit[3];
        return spIdx >= 0 ? db.speakers[spIdx] || '' : '';
      }
      if (type === 1) return unit[4] || '';
      return unit[3] || '';
    }

    function unitMatchesPhrase(text, phraseTerms, exactOnly) {
      const toks = Morph.tokenizeWithSpans(text);
      const plen = phraseTerms.length;
      if (toks.length < plen) return false;
      for (let i = 0; i <= toks.length - plen; i++) {
        let ok = true;
        for (let j = 0; j < plen; j++) {
          if (analyzer.matchTokenLevel(toks[i + j].raw, phraseTerms[j], exactOnly) === 0) {
            ok = false;
            break;
          }
        }
        if (ok) return true;
      }
      return false;
    }

    function computeProximityAndForms(text, activeTerms, exactOnly) {
      const toks = Morph.tokenizeWithSpans(text);
      const termPositions = activeTerms.map(function () { return []; });
      const matchedSurface = new Set();
      let hasNonExactMatch = false;

      for (let i = 0; i < toks.length; i++) {
        for (let t = 0; t < activeTerms.length; t++) {
          const lvl = analyzer.matchTokenLevel(toks[i].raw, activeTerms[t], exactOnly);
          if (lvl > 0) {
            termPositions[t].push(i);
            matchedSurface.add(toks[i].raw);
            if (lvl < 3) hasNonExactMatch = true;
          }
        }
      }

      let proxBoost = 1.0;
      if (activeTerms.length >= 2) {
        let minSpan = Infinity;
        for (let a = 0; a < termPositions[0].length; a++) {
          const p0 = termPositions[0][a];
          let lo = p0;
          let hi = p0;
          let valid = true;
          for (let t = 1; t < termPositions.length; t++) {
            const arr = termPositions[t];
            if (!arr.length) { valid = false; break; }
            let bestP = arr[0];
            let bestD = Math.abs(arr[0] - p0);
            for (let k = 1; k < arr.length; k++) {
              const d = Math.abs(arr[k] - p0);
              if (d < bestD) { bestD = d; bestP = arr[k]; }
            }
            if (bestP < lo) lo = bestP;
            if (bestP > hi) hi = bestP;
          }
          if (valid) {
            const span = hi - lo + 1;
            if (span < minSpan) minSpan = span;
          }
        }
        if (minSpan <= activeTerms.length) proxBoost = 1.28;
        else if (minSpan <= activeTerms.length + 3) proxBoost = 1.15;
      }

      return {
        proxBoost: proxBoost,
        matchedSurface: Array.from(matchedSurface).slice(0, 4),
        hasNonExactMatch: hasNonExactMatch
      };
    }

    function suggestTypos(qTerms) {
      const suggestions = [];
      const exactKeys = Object.keys(db.inv.e);
      for (let t = 0; t < qTerms.length; t++) {
        const w = qTerms[t].exact;
        if (!w || w.length < 4) continue;
        let best = null;
        let bestDf = 0;
        for (let i = 0; i < exactKeys.length; i++) {
          const cand = exactKeys[i];
          if (Math.abs(cand.length - w.length) > 1) continue;
          if (levenshteinMax1(w, cand) === 1) {
            const df = db.inv.e[cand].length;
            if (df > bestDf) {
              bestDf = df;
              best = cand;
            }
          }
        }
        if (best) suggestions.push(best);
      }
      return suggestions.slice(0, 3);
    }

    function search(queryStr, opts) {
      const options = Object.assign(
        { scope: 'all', book: 0, exactOnly: false, sort: 'relevance', limit: 300 },
        opts || {}
      );
      const parsed = analyzer.parseQuery(queryStr);
      if (!parsed.allTerms.length) {
        return {
          query: queryStr || '',
          parsed: parsed,
          total: 0,
          counts: { all: 0, poem: 0, note: 0, intro: 0 },
          results: [],
          suggestions: []
        };
      }

      // אם יש מילים שאינן מילות קישור — נתעדף אותן ל-AND; אם הכול מילות קישור — נשתמש בכולן
      const nonStop = parsed.allTerms.filter(function (t) { return !t.isStop; });
      const activeTerms = nonStop.length ? nonStop : parsed.allTerms;

      // שליפת רשימות התאמה לכל מונח
      const termMaps = activeTerms.map(function (t) {
        return { term: t, map: lookupTerm(t, options.exactOnly) };
      });

      // מיון לפי שכיחות עולה לצורך חיתוך מהיר
      const byRarity = termMaps.slice().sort(function (a, b) {
        return a.map.size - b.map.size;
      });

      const idfMap = new Map();
      termMaps.forEach(function (tm) {
        const df = Math.max(1, tm.map.size);
        idfMap.set(tm.term, Math.log(1 + (totalUnits - df + 0.5) / (df + 0.5)));
      });

      // שלב 1: התאמת AND בתוך יחידה אחת
      const candidateRecords = []; // { uid, endUid, weights, isWindow }
      const usedPoemUnits = new Set();

      const rarestMap = byRarity[0].map;
      rarestMap.forEach(function (w0, uid) {
        let ok = true;
        const weights = [w0];
        for (let i = 1; i < byRarity.length; i++) {
          const wi = byRarity[i].map.get(uid);
          if (!wi) { ok = false; break; }
          weights.push(wi);
        }
        if (ok) {
          candidateRecords.push({ uid: uid, endUid: uid, weights: weights, isWindow: false });
          if (db.units[uid][1] === 0) usedPoemUnits.add(uid);
        }
      });

      // שלב 2: חלון שורות סמוכות בשירה (±2 שורות באותו עמוד) לשאילתות מרובות מילים
      if (byRarity.length >= 2) {
        rarestMap.forEach(function (w0, uid) {
          const u = db.units[uid];
          if (u[1] !== 0 || usedPoemUnits.has(uid)) return;
          const pageId = u[0];
          let minU = uid;
          let maxU = uid;
          const weights = [w0];
          let ok = true;

          for (let i = 1; i < byRarity.length; i++) {
            const m = byRarity[i].map;
            let bestW = 0;
            let bestU = -1;
            for (let d = -2; d <= 2; d++) {
              const candU = uid + d;
              if (candU < 0 || candU >= totalUnits) continue;
              const cu = db.units[candU];
              if (cu[0] !== pageId || cu[1] !== 0) continue;
              const w = m.get(candU);
              if (w && w > bestW) {
                bestW = w;
                bestU = candU;
              }
            }
            if (!bestW) { ok = false; break; }
            weights.push(bestW);
            if (bestU < minU) minU = bestU;
            if (bestU > maxU) maxU = bestU;
          }

          if (ok && maxU - minU <= 3 && !usedPoemUnits.has(minU)) {
            candidateRecords.push({ uid: minU, endUid: maxU, weights: weights, isWindow: true });
            for (let x = minU; x <= maxU; x++) usedPoemUnits.add(x);
          }
        });
      }

      // אימות ביטויים במירכאות, ניקוד BM25 + שכבות, וספירה לפי קטגוריה
      const counts = { all: 0, poem: 0, note: 0, intro: 0 };
      const scored = [];
      const k1 = 1.2;
      const b = 0.75;

      for (let i = 0; i < candidateRecords.length; i++) {
        const rec = candidateRecords[i];
        const unit = db.units[rec.uid];
        const page = db.pages[unit[0]];
        const bookNum = page[1];
        const uType = unit[1];

        // סינון שיר (מבוצע לפני הספירה כדי שמוני הקטגוריות ישקפו את השיר הנבחר)
        if (options.book && bookNum !== options.book) continue;

        let combinedText = '';
        if (rec.isWindow) {
          const parts = [];
          for (let x = rec.uid; x <= rec.endUid; x++) parts.push(db.units[x][4]);
          combinedText = parts.join(' ');
        } else {
          combinedText = getUnitFullText(unit);
        }

        // אימות ביטויים במירכאות אם קיימים
        if (parsed.phrases.length) {
          let phraseOk = true;
          for (let p = 0; p < parsed.phrases.length; p++) {
            if (!unitMatchesPhrase(combinedText, parsed.phrases[p], options.exactOnly)) {
              phraseOk = false;
              break;
            }
          }
          if (!phraseOk) continue;
        }

        // חישוב ציון BM25 משוקלל שכבות
        const dl = db.unitLens[rec.uid] || 1;
        const avgdl = db.avgLen[String(uType)] || 12;
        const lenNorm = 1 - b + b * (dl / avgdl);

        let score = 0;
        for (let t = 0; t < byRarity.length; t++) {
          const idf = idfMap.get(byRarity[t].term) || 1;
          const tierW = rec.weights[t];
          score += idf * tierW * ((1 + k1) / (1 + k1 * lenNorm));
        }

        if (rec.isWindow) score *= 0.72;

        // בונוס כותרת ביאור / כותרת מבוא / דובר
        const titleTxt = getUnitTitleText(unit);
        if (titleTxt) {
          const titleToks = Morph.tokenizeWithSpans(titleTxt);
          let titleHit = false;
          for (let tt = 0; tt < titleToks.length && !titleHit; tt++) {
            for (let qt = 0; qt < activeTerms.length; qt++) {
              if (analyzer.matchTokenLevel(titleToks[tt].raw, activeTerms[qt], options.exactOnly) >= 2) {
                titleHit = true;
                break;
              }
            }
          }
          if (titleHit) score *= 1.32;
        }

        // בונוס קרבה וחילוץ צורות מותאמות להצגה
        const proxInfo = computeProximityAndForms(combinedText, activeTerms, options.exactOnly);
        score *= proxInfo.proxBoost;

        // בונוס קל להתאמה מדויקת של כל המונחים
        if (!proxInfo.hasNonExactMatch) score *= 1.12;

        // עדכון מוני קטגוריות
        counts.all++;
        if (uType === 0) counts.poem++;
        else if (uType === 1) counts.note++;
        else counts.intro++;

        // סינון לפי קטגוריה (scope)
        if (options.scope !== 'all' && SCOPE_TO_TYPE[options.scope] !== uType) continue;

        scored.push({
          uid: rec.uid,
          endUid: rec.endUid,
          isWindow: rec.isWindow,
          type: uType,
          pageId: unit[0],
          pagePath: page[0],
          bookNum: bookNum,
          pageNum: page[2],
          pageTitle: page[3],
          bookInfo: booksByNum.get(bookNum) || null,
          unit: unit,
          score: score,
          matchedSurface: proxInfo.matchedSurface,
          hasNonExactMatch: proxInfo.hasNonExactMatch
        });
      }

      // מיון: רלוונטיות (ברירת מחדל) או סדר השירים (קונקורדנציה)
      if (options.sort === 'order') {
        scored.sort(function (a, b) { return a.uid - b.uid; });
      } else {
        scored.sort(function (a, b) {
          if (Math.abs(b.score - a.score) > 0.0001) return b.score - a.score;
          return a.uid - b.uid;
        });
      }

      const suggestions = scored.length === 0 ? suggestTypos(activeTerms) : [];

      return {
        query: queryStr,
        parsed: parsed,
        activeTerms: activeTerms,
        total: scored.length,
        counts: counts,
        results: scored.slice(0, options.limit),
        suggestions: suggestions
      };
    }

    /**
     * מדגיש מילים תואמות בטקסט מנוקד (שומר ניקוד במלואו), וגוזר תמצית ממוקדת לפסקאות ארוכות
     */
    function highlightSnippet(text, activeTerms, exactOnly, maxChars) {
      if (!text) return '';
      const toks = Morph.tokenizeWithSpans(text);
      const hitSpans = [];
      for (let i = 0; i < toks.length; i++) {
        for (let t = 0; t < activeTerms.length; t++) {
          if (analyzer.matchTokenLevel(toks[i].raw, activeTerms[t], exactOnly) > 0) {
            hitSpans.push(toks[i]);
            break;
          }
        }
      }

      let sliceStart = 0;
      let sliceEnd = text.length;
      if (maxChars && text.length > maxChars) {
        const anchor = hitSpans.length ? hitSpans[0].start : 0;
        sliceStart = Math.max(0, anchor - Math.floor(maxChars * 0.35));
        if (sliceStart > 0) {
          const sp = text.indexOf(' ', sliceStart);
          if (sp !== -1 && sp < anchor) sliceStart = sp + 1;
        }
        sliceEnd = Math.min(text.length, sliceStart + maxChars);
        if (sliceEnd < text.length) {
          const spEnd = text.lastIndexOf(' ', sliceEnd);
          if (spEnd > sliceStart + 60) sliceEnd = spEnd;
        }
      }

      let html = sliceStart > 0 ? '…' : '';
      let cursor = sliceStart;
      for (let h = 0; h < hitSpans.length; h++) {
        const sp = hitSpans[h];
        if (sp.end <= sliceStart || sp.start >= sliceEnd) continue;
        const st = Math.max(sp.start, sliceStart);
        const en = Math.min(sp.end, sliceEnd);
        if (st > cursor) html += escapeHtml(text.slice(cursor, st));
        html += '<mark class="ody-hit">' + escapeHtml(text.slice(st, en)) + '</mark>';
        cursor = en;
      }
      if (cursor < sliceEnd) html += escapeHtml(text.slice(cursor, sliceEnd));
      if (sliceEnd < text.length) html += '…';
      return html;
    }

    function buildTargetUrl(res, queryStr, rootPrefix, exactOnly) {
      const params = new URLSearchParams();
      params.set('q', queryStr);
      if (exactOnly) params.set('exact', '1');
      if (res.type === 0) {
        const startNum = res.unit[2];
        const endNum = res.isWindow ? db.units[res.endUid][2] : startNum;
        params.set('line', startNum === endNum ? String(startNum) : startNum + '-' + endNum);
      } else if (res.type === 1 && res.unit[2]) {
        params.set('note', res.unit[2]);
      } else if (res.type === 2) {
        params.set('sec', String(res.unit[2]));
      }
      return (rootPrefix || '') + res.pagePath + '?' + params.toString();
    }

    return {
      db: db,
      analyzer: analyzer,
      search: search,
      highlightSnippet: highlightSnippet,
      buildTargetUrl: buildTargetUrl
    };
  }

  // =========================================================================
  // ממשק משתמש (UI) — משותף למודאל הצף ולעמוד search.html
  // =========================================================================

  let uiStylesInjected = false;
  function injectUIStyles() {
    if (uiStylesInjected || typeof document === 'undefined') return;
    uiStylesInjected = true;
    const style = document.createElement('style');
    style.id = 'ody-search-styles';
    style.textContent = `
      .ody-search-overlay {
        display: none;
        position: fixed;
        inset: 0;
        background: rgba(25, 19, 14, 0.62);
        backdrop-filter: blur(2px);
        z-index: 1050;
        align-items: flex-start;
        justify-content: center;
        padding: min(5vh, 36px) 14px 20px;
        direction: rtl;
        font-family: 'Heebo', sans-serif;
      }
      .ody-search-overlay.open { display: flex; }
      .ody-search-modal {
        width: min(820px, 100%);
        max-height: 88vh;
        background: #f7f2e7;
        border: 2px solid #b08338;
        border-radius: 14px;
        box-shadow: 0 22px 60px rgba(20, 14, 10, 0.42);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        color: #231d18;
      }
      .ody-search-modal-head {
        background: linear-gradient(135deg, #2b211a 0%, #3e2f24 100%);
        color: #f4dfb6;
        padding: 0.85rem 1.2rem;
        border-bottom: 3px solid #b08338;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .ody-search-modal-title {
        margin: 0;
        font-family: 'Frank Ruhl Libre', serif;
        font-size: 1.3rem;
        font-weight: 700;
        color: #f4dfb6;
      }
      .ody-search-head-actions {
        display: flex;
        align-items: center;
        gap: 0.55rem;
      }
      .ody-search-full-link {
        color: #f4dfb6;
        text-decoration: none;
        font-size: 0.82rem;
        border: 1px solid rgba(176, 131, 56, 0.75);
        background: rgba(176, 131, 56, 0.16);
        padding: 0.25rem 0.65rem;
        border-radius: 6px;
        transition: background 0.15s ease;
      }
      .ody-search-full-link:hover { background: rgba(176, 131, 56, 0.35); }
      .ody-search-close {
        background: transparent;
        border: 1px solid rgba(244, 223, 182, 0.4);
        color: #f4dfb6;
        border-radius: 6px;
        padding: 0.2rem 0.6rem;
        cursor: pointer;
        font-size: 1rem;
        line-height: 1.3;
      }
      .ody-search-close:hover { background: rgba(255,255,255,0.12); }

      /* תיבת חיפוש ומסננים */
      .ody-search-panel {
        display: flex;
        flex-direction: column;
        min-height: 0;
        flex: 1;
      }
      .ody-search-controls {
        background: #fcf9f2;
        padding: 1rem 1.2rem 0.85rem;
        border-bottom: 1px solid #d8ccb8;
      }
      .ody-search-input-wrap {
        position: relative;
        display: flex;
        align-items: center;
      }
      .ody-search-input {
        width: 100%;
        padding: 0.72rem 2.6rem 0.72rem 2.5rem;
        border: 2px solid #b08338;
        border-radius: 10px;
        background: #fffdf8;
        color: #231d18;
        font-family: 'Heebo', sans-serif;
        font-size: 1.05rem;
        outline: none;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .ody-search-input:focus {
        border-color: #8b3a2b;
        box-shadow: 0 0 0 3px rgba(139, 58, 43, 0.15);
      }
      .ody-search-icon {
        position: absolute;
        right: 0.85rem;
        color: #8b3a2b;
        pointer-events: none;
        font-size: 1.05rem;
      }
      .ody-search-clear {
        position: absolute;
        left: 0.65rem;
        background: #efe7d6;
        border: none;
        color: #5a4d41;
        width: 1.7rem;
        height: 1.7rem;
        border-radius: 999px;
        cursor: pointer;
        font-size: 0.85rem;
        display: none;
        align-items: center;
        justify-content: center;
      }
      .ody-search-clear.visible { display: inline-flex; }
      .ody-search-clear:hover { background: #8b3a2b; color: #fcf9f2; }

      .ody-search-filters-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.65rem;
        margin-top: 0.75rem;
      }
      .ody-scope-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
      }
      .ody-chip {
        background: #efe7d6;
        color: #5a4d41;
        border: 1px solid #d8ccb8;
        border-radius: 999px;
        padding: 0.25rem 0.78rem;
        font-family: 'Heebo', sans-serif;
        font-size: 0.84rem;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.15s ease;
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
      }
      .ody-chip:hover { border-color: #b08338; color: #231d18; }
      .ody-chip.active {
        background: #8b3a2b;
        color: #fcf9f2;
        border-color: #8b3a2b;
        font-weight: 700;
      }
      .ody-chip-cnt {
        font-size: 0.74rem;
        opacity: 0.88;
      }
      .ody-search-selects {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.55rem;
      }
      .ody-select {
        background: #fffdf8;
        border: 1px solid #d8ccb8;
        border-radius: 7px;
        padding: 0.28rem 0.55rem;
        font-family: 'Heebo', sans-serif;
        font-size: 0.84rem;
        color: #231d18;
        cursor: pointer;
      }
      .ody-morph-toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        font-size: 0.83rem;
        color: #5a4d41;
        cursor: pointer;
        user-select: none;
      }
      .ody-morph-toggle input {
        accent-color: #8b3a2b;
        cursor: pointer;
      }

      .ody-search-status {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.5rem;
        padding: 0.5rem 1.2rem;
        background: #efe7d6;
        border-bottom: 1px solid #d8ccb8;
        font-size: 0.84rem;
        color: #5a4d41;
      }
      .ody-search-results {
        overflow-y: auto;
        padding: 0.9rem 1.2rem 1.2rem;
        display: flex;
        flex-direction: column;
        gap: 0.7rem;
        flex: 1;
      }
      .ody-result-card {
        display: block;
        text-decoration: none;
        color: inherit;
        background: #fcf9f2;
        border: 1px solid #d8ccb8;
        border-right: 4px solid #b08338;
        border-radius: 9px;
        padding: 0.8rem 1rem;
        transition: transform 0.12s ease, box-shadow 0.15s ease, border-color 0.15s ease, background 0.15s ease;
      }
      .ody-result-card.is-poem { border-right-color: #8b3a2b; }
      .ody-result-card.is-note { border-right-color: #4a5d4e; }
      .ody-result-card.is-intro { border-right-color: #b08338; }
      .ody-result-card:hover,
      .ody-result-card.is-focused {
        background: #fff9ee;
        box-shadow: 0 5px 16px rgba(35, 29, 24, 0.11);
        transform: translateX(-2px);
        outline: none;
      }
      .ody-res-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.45rem;
        margin-bottom: 0.35rem;
        font-size: 0.8rem;
        color: #5a4d41;
      }
      .ody-res-badge {
        font-size: 0.72rem;
        font-weight: 700;
        padding: 0.1rem 0.5rem;
        border-radius: 999px;
        color: #fcf9f2;
      }
      .ody-res-badge.is-poem { background: #8b3a2b; }
      .ody-res-badge.is-note { background: #4a5d4e; }
      .ody-res-badge.is-intro { background: #b08338; color: #231d18; }
      .ody-res-loc { font-weight: 600; color: #231d18; }
      .ody-res-morph-note {
        font-size: 0.74rem;
        color: #8b3a2b;
        background: #f3e2c2;
        padding: 0.08rem 0.48rem;
        border-radius: 999px;
      }
      .ody-res-title {
        font-family: 'Frank Ruhl Libre', serif;
        font-size: 1.06rem;
        font-weight: 700;
        color: #8b3a2b;
        margin: 0 0 0.25rem;
      }
      .ody-res-speaker {
        font-size: 0.77rem;
        color: #8b3a2b;
        font-weight: 600;
        margin-bottom: 0.2rem;
      }
      .ody-res-snippet {
        font-size: 0.96rem;
        line-height: 1.72;
        color: #231d18;
      }
      .ody-res-snippet.is-poem-text {
        font-family: 'Frank Ruhl Libre', serif;
        font-size: 1.2rem;
        line-height: 1.85;
      }
      .ody-res-ctx-line {
        font-family: 'Frank Ruhl Libre', serif;
        font-size: 1.02rem;
        color: #7c6f60;
        line-height: 1.65;
      }
      .ody-res-line-tag {
        font-family: 'Heebo', sans-serif;
        font-size: 0.72rem;
        color: #8c7b67;
        margin-left: 0.45rem;
        display: inline-block;
        min-width: 1.7rem;
      }
      mark.ody-hit {
        background: #f3e2c2;
        color: #7a2618;
        padding: 0 2px;
        border-radius: 3px;
        font-weight: 700;
      }
      .ody-search-empty {
        text-align: center;
        padding: 2.2rem 1rem;
        color: #5a4d41;
      }
      .ody-search-empty h4 {
        font-family: 'Frank Ruhl Libre', serif;
        font-size: 1.3rem;
        color: #8b3a2b;
        margin: 0 0 0.5rem;
      }
      .ody-search-tips {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0.45rem;
        margin-top: 0.9rem;
      }
      .ody-tip-btn {
        background: #efe7d6;
        border: 1px solid #b08338;
        color: #231d18;
        border-radius: 999px;
        padding: 0.28rem 0.8rem;
        font-family: 'Heebo', sans-serif;
        font-size: 0.85rem;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .ody-tip-btn:hover { background: #8b3a2b; color: #fcf9f2; border-color: #8b3a2b; }
      .ody-load-more {
        align-self: center;
        margin-top: 0.4rem;
        background: #2b211a;
        color: #f4dfb6;
        border: 1.5px solid #b08338;
        border-radius: 8px;
        padding: 0.5rem 1.4rem;
        font-family: 'Heebo', sans-serif;
        font-size: 0.9rem;
        font-weight: 700;
        cursor: pointer;
      }
      .ody-load-more:hover { background: #8b3a2b; }

      /* הדגשה בעמוד היעד */
      .ody-arrival-target {
        background-color: rgba(243, 226, 194, 0.55) !important;
        border-radius: 6px;
        box-shadow: 0 0 0 3px rgba(176, 131, 56, 0.5);
        transition: background-color 0.4s ease, box-shadow 0.4s ease;
      }
      .ody-arrival-banner {
        position: fixed;
        bottom: 20px;
        left: 20px;
        z-index: 940;
        background: #2b211a;
        color: #f4dfb6;
        border: 1.5px solid #b08338;
        border-radius: 999px;
        padding: 0.45rem 0.95rem;
        font-family: 'Heebo', sans-serif;
        font-size: 0.85rem;
        display: flex;
        align-items: center;
        gap: 0.65rem;
        box-shadow: 0 6px 20px rgba(0,0,0,0.28);
        direction: rtl;
      }
      .ody-arrival-banner button {
        background: rgba(176, 131, 56, 0.25);
        color: #f4dfb6;
        border: 1px solid #b08338;
        border-radius: 999px;
        padding: 0.14rem 0.6rem;
        font-family: 'Heebo', sans-serif;
        font-size: 0.78rem;
        cursor: pointer;
      }
      .ody-arrival-banner button:hover { background: #8b3a2b; }

      @media (max-width: 640px) {
        .ody-search-overlay { padding: 8px; }
        .ody-search-modal { max-height: 94vh; }
        .ody-search-controls, .ody-search-results, .ody-search-status { padding-left: 0.8rem; padding-right: 0.8rem; }
        .ody-arrival-banner { left: 10px; right: 10px; bottom: 72px; justify-content: space-between; }
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * מרכיב את ממשק החיפוש בתוך אלמנט יעד (מודאל או עמוד search.html)
   */
  function mountSearchWidget(container, engine, opts) {
    injectUIStyles();
    const config = Object.assign(
      { rootPrefix: '', syncUrl: false, isModal: false, onNavigate: null, onUpdateFullLink: null },
      opts || {}
    );

    const state = {
      query: '',
      scope: 'all',
      book: 0,
      exactOnly: false,
      sort: 'relevance',
      visibleCount: 30,
      focusedIdx: -1
    };

    if (config.syncUrl && typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      state.query = sp.get('q') || '';
      if (['all', 'poem', 'note', 'intro'].indexOf(sp.get('scope')) !== -1) state.scope = sp.get('scope');
      const bk = parseInt(sp.get('book') || '0', 10);
      if (!isNaN(bk) && bk >= 0) state.book = bk;
      state.exactOnly = sp.get('exact') === '1';
      if (sp.get('sort') === 'order') state.sort = 'order';
    }

    const bookOptionsHtml =
      '<option value="0">כל השירים (1–' + engine.db.books.length + ')</option>' +
      engine.db.books
        .map(function (b) {
          return '<option value="' + b.num + '">' + escapeHtml(b.short + ' — ' + Morph.stripNikkud(b.title).replace(/\s*\([^)]*\)/, '')) + '</option>';
        })
        .join('');

    container.innerHTML = `
      <div class="ody-search-panel">
        <div class="ody-search-controls">
          <div class="ody-search-input-wrap">
            <span class="ody-search-icon" aria-hidden="true">🔍</span>
            <input type="search" class="ody-search-input" placeholder="חפשו מילה, מילים או ״ביטוי מדויק״ (כולל הטיות וכתיב מלא/חסר)..." aria-label="חיפוש באודיסאה" autocomplete="off" />
            <button type="button" class="ody-search-clear" aria-label="נקה חיפוש">✕</button>
          </div>
          <div class="ody-search-filters-row">
            <div class="ody-scope-chips" role="tablist" aria-label="סינון לפי סוג תוכן">
              <button type="button" class="ody-chip active" data-scope="all">הכול <span class="ody-chip-cnt" data-cnt="all"></span></button>
              <button type="button" class="ody-chip" data-scope="poem">טקסט השירה <span class="ody-chip-cnt" data-cnt="poem"></span></button>
              <button type="button" class="ody-chip" data-scope="note">ביאורים <span class="ody-chip-cnt" data-cnt="note"></span></button>
              <button type="button" class="ody-chip" data-scope="intro">מבואות <span class="ody-chip-cnt" data-cnt="intro"></span></button>
            </div>
            <div class="ody-search-selects">
              <select class="ody-select" data-role="book" aria-label="סינון לפי שיר">${bookOptionsHtml}</select>
              <select class="ody-select" data-role="sort" aria-label="מיון תוצאות">
                <option value="relevance">לפי רלוונטיות</option>
                <option value="order">לפי סדר השירים</option>
              </select>
              <label class="ody-morph-toggle" title="כולל הטיות, שייכות, כתיב מלא וחסר ותעתיקי שמות יווניים">
                <input type="checkbox" data-role="morph" checked />
                <span>חיפוש מורפולוגי</span>
              </label>
            </div>
          </div>
        </div>
        <div class="ody-search-status" aria-live="polite"></div>
        <div class="ody-search-results"></div>
      </div>
    `;

    const inputEl = container.querySelector('.ody-search-input');
    const clearBtn = container.querySelector('.ody-search-clear');
    const scopeBtns = Array.from(container.querySelectorAll('.ody-chip'));
    const bookSel = container.querySelector('[data-role="book"]');
    const sortSel = container.querySelector('[data-role="sort"]');
    const morphChk = container.querySelector('[data-role="morph"]');
    const statusEl = container.querySelector('.ody-search-status');
    const resultsEl = container.querySelector('.ody-search-results');

    inputEl.value = state.query;
    bookSel.value = String(state.book);
    sortSel.value = state.sort;
    morphChk.checked = !state.exactOnly;
    scopeBtns.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-scope') === state.scope);
    });

    let lastSearchOut = null;
    let debounceTimer = null;

    function buildFullSearchUrl() {
      const sp = new URLSearchParams();
      if (state.query.trim()) sp.set('q', state.query.trim());
      if (state.scope !== 'all') sp.set('scope', state.scope);
      if (state.book) sp.set('book', String(state.book));
      if (state.exactOnly) sp.set('exact', '1');
      if (state.sort !== 'relevance') sp.set('sort', state.sort);
      const qs = sp.toString();
      return (config.rootPrefix || '') + 'search.html' + (qs ? '?' + qs : '');
    }

    function syncUrlState() {
      if (config.onUpdateFullLink) config.onUpdateFullLink(buildFullSearchUrl());
      if (!config.syncUrl || typeof window === 'undefined' || !window.history) return;
      const sp = new URLSearchParams();
      if (state.query.trim()) sp.set('q', state.query.trim());
      if (state.scope !== 'all') sp.set('scope', state.scope);
      if (state.book) sp.set('book', String(state.book));
      if (state.exactOnly) sp.set('exact', '1');
      if (state.sort !== 'relevance') sp.set('sort', state.sort);
      const qs = sp.toString();
      const next = window.location.pathname + (qs ? '?' + qs : '');
      window.history.replaceState(null, '', next);
    }

    function renderEmptyStart() {
      statusEl.innerHTML =
        '<span>במאגר: ' +
        engine.db.stats.poemLines.toLocaleString('he-IL') + ' שורות שירה • ' +
        engine.db.stats.notes.toLocaleString('he-IL') + ' ביאורים • ' +
        engine.db.stats.books + ' שירים</span>' +
        '<span>טיפ: השתמשו ב־״מירכאות״ לביטוי מדויק</span>';

      scopeBtns.forEach(function (btn) {
        const cntEl = btn.querySelector('.ody-chip-cnt');
        if (cntEl) cntEl.textContent = '';
      });

      resultsEl.innerHTML = `
        <div class="ody-search-empty">
          <h4>חיפוש חכם בטקסט השירה ובביאורים</h4>
          <p>המנוע מזהה הטיות, שייכות, כתיב מלא וחסר (למרות הניקוד) ותעתיקי שמות יווניים.</p>
          <div class="ody-search-tips">
            <button type="button" class="ody-tip-btn" data-q="סוס העץ">סוס העץ</button>
            <button type="button" class="ody-tip-btn" data-q="אוניות">אוניות (כתיב מלא/חסר)</button>
            <button type="button" class="ody-tip-btn" data-q="דמעות">דמעות והטיות</button>
            <button type="button" class="ody-tip-btn" data-q="פיאקים">פיאקים / פאיאקים</button>
            <button type="button" class="ody-tip-btn" data-q="קליפסו">קליפסו</button>
            <button type="button" class="ody-tip-btn" data-q="לשוב הביתה">לשוב הביתה</button>
          </div>
        </div>
      `;
      resultsEl.querySelectorAll('.ody-tip-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          state.query = b.getAttribute('data-q');
          inputEl.value = state.query;
          state.visibleCount = 30;
          runSearch();
          inputEl.focus();
        });
      });
    }

    function renderResultCard(res, activeTerms) {
      const href = engine.buildTargetUrl(res, state.query.trim(), config.rootPrefix, state.exactOnly);
      const typeCls = TYPE_CLASS[res.type];
      const typeLbl = TYPE_LABELS[res.type];
      const bookShort = res.bookInfo ? res.bookInfo.short : 'מהדורה';

      let locText = '';
      if (res.type === 0) {
        const lStart = res.unit[2];
        const lEnd = res.isWindow ? engine.db.units[res.endUid][2] : lStart;
        const linePart = lStart === lEnd ? 'שורה ' + lStart : 'שורות ' + lStart + '–' + lEnd;
        locText = bookShort + ' • עמוד ' + res.pageNum + ' • ' + linePart;
      } else if (res.type === 1) {
        locText = bookShort + ' • עמוד ' + res.pageNum + (res.unit[3] ? ' • ' + Morph.stripNikkud(res.unit[3]) : '');
      } else {
        locText = (res.bookInfo ? res.bookInfo.short + ' — מבוא' : res.pageTitle);
      }

      let morphBadge = '';
      if (!state.exactOnly && res.hasNonExactMatch && res.matchedSurface.length) {
        morphBadge = '<span class="ody-res-morph-note">הותאם ל־״' + escapeHtml(res.matchedSurface[0]) + '״</span>';
      }

      let bodyHtml = '';
      if (res.type === 0) {
        const spIdx = res.unit[3];
        if (spIdx >= 0 && engine.db.speakers[spIdx]) {
          bodyHtml += '<div class="ody-res-speaker">' + escapeHtml(engine.db.speakers[spIdx]) + '</div>';
        }
        if (res.isWindow) {
          for (let u = res.uid; u <= res.endUid; u++) {
            const lu = engine.db.units[u];
            bodyHtml +=
              '<div class="ody-res-snippet is-poem-text"><span class="ody-res-line-tag">' +
              escapeHtml(lu[2]) + '</span>' +
              engine.highlightSnippet(lu[4], activeTerms, state.exactOnly, 0) + '</div>';
          }
        } else {
          // הצגת שורה תואמת + שורת הקשר עוקבת עדינה אם קיימת באותו עמוד
          bodyHtml +=
            '<div class="ody-res-snippet is-poem-text"><span class="ody-res-line-tag">' +
            escapeHtml(res.unit[2]) + '</span>' +
            engine.highlightSnippet(res.unit[4], activeTerms, state.exactOnly, 0) + '</div>';
          const nextU = engine.db.units[res.uid + 1];
          if (nextU && nextU[0] === res.pageId && nextU[1] === 0 && nextU[3] === res.unit[3]) {
            bodyHtml +=
              '<div class="ody-res-ctx-line"><span class="ody-res-line-tag">' +
              escapeHtml(nextU[2]) + '</span>' + escapeHtml(nextU[4]) + '</div>';
          }
        }
      } else if (res.type === 1) {
        if (res.unit[4]) {
          bodyHtml += '<div class="ody-res-title">' + engine.highlightSnippet(res.unit[4], activeTerms, state.exactOnly, 0) + '</div>';
        }
        bodyHtml += '<div class="ody-res-snippet">' + engine.highlightSnippet(res.unit[5], activeTerms, state.exactOnly, 230) + '</div>';
      } else {
        if (res.unit[3]) {
          bodyHtml += '<div class="ody-res-title">' + engine.highlightSnippet(res.unit[3], activeTerms, state.exactOnly, 0) + '</div>';
        }
        bodyHtml += '<div class="ody-res-snippet">' + engine.highlightSnippet(res.unit[4], activeTerms, state.exactOnly, 230) + '</div>';
      }

      return (
        '<a class="ody-result-card ' + typeCls + '" href="' + escapeHtml(href) + '">' +
          '<div class="ody-res-meta">' +
            '<span class="ody-res-badge ' + typeCls + '">' + typeLbl + '</span>' +
            '<span class="ody-res-loc">' + escapeHtml(locText) + '</span>' +
            morphBadge +
          '</div>' +
          bodyHtml +
        '</a>'
      );
    }

    function renderResults() {
      const out = lastSearchOut;
      if (!out) return;
      state.focusedIdx = -1;

      // עדכון מונים על המסננים
      ['all', 'poem', 'note', 'intro'].forEach(function (sc) {
        const el = container.querySelector('[data-cnt="' + sc + '"]');
        if (el) el.textContent = '(' + out.counts[sc] + ')';
      });

      const modeText = state.exactOnly ? 'התאמה מדויקת' : 'חיפוש מורפולוגי';
      statusEl.innerHTML =
        '<span>נמצאו <strong>' + out.total.toLocaleString('he-IL') + '</strong> תוצאות עבור ״' + escapeHtml(state.query.trim()) + '״</span>' +
        '<span>' + modeText + '</span>';

      if (out.total === 0) {
        let sugHtml = '';
        if (out.suggestions.length) {
          sugHtml =
            '<p style="margin-top:0.65rem;">האם התכוונת ל:</p><div class="ody-search-tips">' +
            out.suggestions
              .map(function (s) {
                return '<button type="button" class="ody-tip-btn" data-q="' + escapeHtml(s) + '">' + escapeHtml(s) + '</button>';
              })
              .join('') +
            '</div>';
        }
        resultsEl.innerHTML =
          '<div class="ody-search-empty">' +
            '<h4>לא נמצאו תוצאות</h4>' +
            '<p>נסו לשנות מילת חיפוש, להסיר מסננים או להפעיל חיפוש מורפולוגי.</p>' +
            sugHtml +
          '</div>';
        resultsEl.querySelectorAll('.ody-tip-btn').forEach(function (b) {
          b.addEventListener('click', function () {
            state.query = b.getAttribute('data-q');
            inputEl.value = state.query;
            runSearch();
          });
        });
        return;
      }

      const slice = out.results.slice(0, state.visibleCount);
      let html = slice
        .map(function (r) {
          return renderResultCard(r, out.activeTerms);
        })
        .join('');

      if (out.results.length > state.visibleCount) {
        const rem = out.results.length - state.visibleCount;
        html +=
          '<button type="button" class="ody-load-more">הצג עוד תוצאות (נותרו ' +
          rem + ')</button>';
      }

      resultsEl.innerHTML = html;

      const loadMoreBtn = resultsEl.querySelector('.ody-load-more');
      if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', function () {
          state.visibleCount += 40;
          renderResults();
        });
      }

      if (config.onNavigate) {
        resultsEl.querySelectorAll('.ody-result-card').forEach(function (a) {
          a.addEventListener('click', function () {
            config.onNavigate(a.getAttribute('href'));
          });
        });
      }
    }

    function runSearch() {
      const q = state.query.trim();
      clearBtn.classList.toggle('visible', q.length > 0);
      syncUrlState();
      if (!q) {
        lastSearchOut = null;
        renderEmptyStart();
        return;
      }
      lastSearchOut = engine.search(q, {
        scope: state.scope,
        book: state.book,
        exactOnly: state.exactOnly,
        sort: state.sort,
        limit: 400
      });
      renderResults();
    }

    inputEl.addEventListener('input', function () {
      state.query = inputEl.value;
      state.visibleCount = 30;
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(runSearch, 110);
    });

    inputEl.addEventListener('keydown', function (e) {
      const cards = resultsEl.querySelectorAll('.ody-result-card');
      if (!cards.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.focusedIdx = Math.min(cards.length - 1, state.focusedIdx + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.focusedIdx = Math.max(0, state.focusedIdx - 1);
      } else if (e.key === 'Enter' && state.focusedIdx >= 0 && cards[state.focusedIdx]) {
        e.preventDefault();
        cards[state.focusedIdx].click();
        return;
      } else {
        return;
      }
      cards.forEach(function (c, idx) {
        c.classList.toggle('is-focused', idx === state.focusedIdx);
      });
      if (cards[state.focusedIdx]) {
        cards[state.focusedIdx].scrollIntoView({ block: 'nearest' });
      }
    });

    clearBtn.addEventListener('click', function () {
      state.query = '';
      inputEl.value = '';
      state.visibleCount = 30;
      runSearch();
      inputEl.focus();
    });

    scopeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.scope = btn.getAttribute('data-scope');
        state.visibleCount = 30;
        scopeBtns.forEach(function (b) { b.classList.toggle('active', b === btn); });
        runSearch();
      });
    });

    bookSel.addEventListener('change', function () {
      state.book = parseInt(bookSel.value, 10) || 0;
      state.visibleCount = 30;
      runSearch();
    });

    sortSel.addEventListener('change', function () {
      state.sort = sortSel.value;
      state.visibleCount = 30;
      runSearch();
    });

    morphChk.addEventListener('change', function () {
      state.exactOnly = !morphChk.checked;
      state.visibleCount = 30;
      runSearch();
    });

    runSearch();

    return {
      focus: function () { inputEl.focus(); inputEl.select(); },
      setQuery: function (q) {
        state.query = q || '';
        inputEl.value = state.query;
        runSearch();
      }
    };
  }

  /**
   * יצירת חלון החיפוש הצף האוניברסלי (Modal)
   */
  function createModal(engine, rootPrefix) {
    injectUIStyles();
    const overlay = document.createElement('div');
    overlay.className = 'ody-search-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'חיפוש באתר האודיסאה');

    overlay.innerHTML = `
      <div class="ody-search-modal">
        <div class="ody-search-modal-head">
          <h3 class="ody-search-modal-title">חיפוש באודיסאה — שירה וביאורים</h3>
          <div class="ody-search-head-actions">
            <a class="ody-search-full-link" href="${escapeHtml((rootPrefix || '') + 'search.html')}">עמוד חיפוש מלא ↗</a>
            <button type="button" class="ody-search-close" aria-label="סגור חיפוש">✕</button>
          </div>
        </div>
        <div class="ody-search-modal-body" style="display:flex;flex-direction:column;min-height:0;flex:1;"></div>
      </div>
    `;
    document.body.appendChild(overlay);

    const fullLink = overlay.querySelector('.ody-search-full-link');
    const closeBtn = overlay.querySelector('.ody-search-close');
    const bodyEl = overlay.querySelector('.ody-search-modal-body');

    const close = function () {
      overlay.classList.remove('open');
      document.body.style.overflow = '';
    };

    const widget = mountSearchWidget(bodyEl, engine, {
      rootPrefix: rootPrefix || '',
      syncUrl: false,
      isModal: true,
      onUpdateFullLink: function (url) {
        fullLink.setAttribute('href', url);
      }
    });

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('open')) close();
    });

    return {
      open: function (initialQuery) {
        overlay.classList.add('open');
        document.body.style.overflow = 'hidden';
        if (typeof initialQuery === 'string') widget.setQuery(initialQuery);
        setTimeout(function () { widget.focus(); }, 20);
      },
      close: close
    };
  }

  /**
   * הדגשה משמרת־ניקוד של מילים תואמות בתוך אלמנט DOM (עובר על צומתי טקסט בלבד, לא שובר קישורי ביאור!)
   */
  function highlightElementTokens(el, analyzer, activeTerms, exactOnly) {
    if (!el || !activeTerms.length) return [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        const tag = parent.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'MARK') return NodeFilter.FILTER_REJECT;
        if (parent.classList.contains('line-num')) return NodeFilter.FILTER_REJECT;
        return node.nodeValue && node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });

    const textNodes = [];
    let n;
    while ((n = walker.nextNode())) textNodes.push(n);

    const marks = [];
    textNodes.forEach(function (node) {
      const txt = node.nodeValue;
      const toks = Morph.tokenizeWithSpans(txt);
      const hits = [];
      for (let i = 0; i < toks.length; i++) {
        for (let t = 0; t < activeTerms.length; t++) {
          if (analyzer.matchTokenLevel(toks[i].raw, activeTerms[t], exactOnly) > 0) {
            hits.push(toks[i]);
            break;
          }
        }
      }
      if (!hits.length) return;

      const frag = document.createDocumentFragment();
      let cursor = 0;
      hits.forEach(function (sp) {
        if (sp.start > cursor) {
          frag.appendChild(document.createTextNode(txt.slice(cursor, sp.start)));
        }
        const mark = document.createElement('mark');
        mark.className = 'ody-hit';
        mark.textContent = txt.slice(sp.start, sp.end);
        frag.appendChild(mark);
        marks.push(mark);
        cursor = sp.end;
      });
      if (cursor < txt.length) {
        frag.appendChild(document.createTextNode(txt.slice(cursor)));
      }
      node.parentNode.replaceChild(frag, node);
    });
    return marks;
  }

  /**
   * גלילה והדגשה בעמוד היעד כאשר המשתמש מגיע מתוצאת חיפוש (?q=...&line=... / note=... / sec=...)
   */
  function applyArrivalHighlight(morphData) {
    if (typeof window === 'undefined' || !window.location.search) return;
    const sp = new URLSearchParams(window.location.search);
    const q = (sp.get('q') || '').trim();
    if (!q) return;

    injectUIStyles();
    const exactOnly = sp.get('exact') === '1';
    const analyzer = Morph.createAnalyzer(morphData || {});
    const parsed = analyzer.parseQuery(q);
    const nonStop = parsed.allTerms.filter(function (t) { return !t.isStop; });
    const activeTerms = nonStop.length ? nonStop : parsed.allTerms;
    if (!activeTerms.length) return;

    const targets = [];
    const lineParam = sp.get('line');
    const noteParam = sp.get('note');

    if (lineParam) {
      const parts = lineParam.split('-');
      const startNum = parseInt(parts[0], 10);
      const endNum = parseInt(parts[1] || parts[0], 10);
      const allLines = document.querySelectorAll('.verse-line');
      allLines.forEach(function (el) {
        const numEl = el.querySelector('.line-num');
        const numVal = numEl ? parseInt(numEl.textContent.trim(), 10) : NaN;
        if (!isNaN(numVal) && numVal >= startNum && numVal <= endNum) {
          targets.push(el);
        }
      });
      if (!targets.length) {
        const byId = document.getElementById('line-' + startNum);
        if (byId) targets.push(byId);
      }
    } else if (noteParam) {
      const card = document.getElementById(noteParam);
      if (card) {
        document.querySelectorAll('.note-card.active').forEach(function (c) { c.classList.remove('active'); });
        document.querySelectorAll('.term.active, .term-link.active').forEach(function (t) { t.classList.remove('active'); });
        card.classList.add('active');
        document.querySelectorAll('[data-note="' + noteParam + '"]').forEach(function (t) { t.classList.add('active'); });
        targets.push(card);
      }
    }

    const createdMarks = [];
    if (targets.length) {
      targets.forEach(function (el) {
        el.classList.add('ody-arrival-target');
        highlightElementTokens(el, analyzer, activeTerms, exactOnly).forEach(function (m) {
          createdMarks.push(m);
        });
      });
      setTimeout(function () {
        targets[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    } else {
      // עמוד מבוא / אודות: הדגשה בתוך <main> וגלילה להתאמה הראשונה
      const mainEl = document.querySelector('main') || document.body;
      highlightElementTokens(mainEl, analyzer, activeTerms, exactOnly).forEach(function (m) {
        createdMarks.push(m);
      });
      if (createdMarks.length) {
        setTimeout(function () {
          createdMarks[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
      }
    }

    // סרגלון צף קטן לניקוי ההדגשה
    const banner = document.createElement('div');
    banner.className = 'ody-arrival-banner';
    banner.innerHTML =
      '<span>תוצאת חיפוש: <strong>״' + escapeHtml(q) + '״</strong></span>' +
      '<button type="button">נקה הדגשה</button>';
    document.body.appendChild(banner);

    banner.querySelector('button').addEventListener('click', function () {
      targets.forEach(function (el) { el.classList.remove('ody-arrival-target'); });
      createdMarks.forEach(function (m) {
        if (m.parentNode) m.parentNode.replaceChild(document.createTextNode(m.textContent), m);
      });
      banner.remove();
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname);
      }
    });
  }

  return {
    createEngine: createEngine,
    mountSearchWidget: mountSearchWidget,
    createModal: createModal,
    applyArrivalHighlight: applyArrivalHighlight,
    TYPE_LABELS: TYPE_LABELS
  };
});
