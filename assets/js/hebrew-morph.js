/**
 * OdyMorph — מנוע נרמול וניתוח מורפולוגי לעברית (צד לקוח + Node)
 * מתמודד עם ניקוד, מקף עברי (־), מנצפ״ך, כתיב מלא וחסר,
 * תחיליות מש״ה וכל״ב, סיומות נטייה ושייכות, למות ותעתיקי שמות יווניים.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OdyMorph = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ניקוד וטעמים — ללא מקף עברי (\u05BE) שמשמש מפריד מילים!
  const NIKKUD_RE = /[\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]/g;
  const FINAL_MAP = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  const FINAL_RE = /[ךםןףץ]/g;
  const HEBREW_WORD_RE = /^[\u05D0-\u05EA]+$/;

  // תחיליות מש״ה וכל״ב תקניות (מסודרות מהארוך לקצר)
  const PROCLITIC_PREFIXES = [
    'ולכש', 'וכשב', 'וכשה', 'וכשל', 'וכשמ',
    'וכש', 'לכש', 'מכש', 'ובה', 'וכה', 'ולה', 'ומה',
    'ושב', 'ושה', 'ושכ', 'ושל', 'ושמ', 'ובש', 'ולש', 'ומש', 'והש',
    'כשב', 'כשה', 'כשכ', 'כשל', 'כשמ', 'שבה', 'שלה', 'שמה', 'שבכ',
    'וה', 'וב', 'וכ', 'ול', 'ומ', 'וש', 'כש', 'לש', 'מש',
    'שה', 'שב', 'שכ', 'של', 'שמ', 'מה', 'בה', 'כה', 'לה',
    'ה', 'ו', 'ב', 'כ', 'ל', 'מ', 'ש'
  ];

  // שמות ושורשים דו־אותיים אמיתיים שמותר להישאר איתם לאחר הסרת תחילית (מניעת פירוק־יתר כגון מלך -> מ+לך)
  const SHORT_VALID_BASES = new Set([
    'אב', 'אח', 'אי', 'אל', 'אמ', 'אש', 'בא', 'בנ', 'בת', 'גג', 'גל', 'גנ',
    'דג', 'דמ', 'הר', 'חג', 'חד', 'חי', 'חמ', 'יד', 'ימ', 'כח', 'כב', 'לב',
    'מת', 'נס', 'סל', 'עד', 'עז', 'עמ', 'עפ', 'עצ', 'פה', 'צד', 'קמ', 'קל',
    'קר', 'רב', 'רמ', 'רע', 'שד', 'שמ', 'שנ', 'שר', 'תל', 'תמ', 'שב', 'קם',
    'עף', 'שח', 'טס', 'זז', 'רץ', 'דן', 'גז', 'נח'
  ]);

  // סיומות נטייה, ריבוי, סמיכות וכינויי שייכות/מושא
  // [סיומת (מנורמלת מנצפ"ך), אורך גזע מינימלי, האם לנסות שחזור נקבה +ה]
  const SUFFIX_RULES = [
    ['ותיהמ', 2, true], ['ותיהנ', 2, true], ['ותינו', 2, true], ['ותיכמ', 2, true], ['ותיכנ', 2, true],
    ['ותיו', 2, true], ['ותיה', 2, true], ['ותיכ', 2, true], ['ותי', 2, true],
    ['יהמ', 2, false], ['יהנ', 2, false], ['יכמ', 2, false], ['יכנ', 2, false], ['ינו', 2, false],
    ['יות', 2, false], ['יימ', 2, false], ['תימ', 2, true], ['תיה', 2, true], ['תיו', 2, true], ['תיכ', 2, true],
    ['ימ', 2, false], ['ות', 2, true], ['ית', 2, false], ['יו', 2, false], ['יה', 2, false],
    ['יכ', 2, false], ['נו', 3, false], ['כמ', 3, false], ['כנ', 3, false], ['המ', 3, false],
    ['הנ', 3, false], ['הו', 3, false], ['מו', 3, false],
    ['תי', 3, true], ['תו', 2, true], ['תה', 2, true], ['תכ', 2, true], ['תמ', 2, true], ['תנ', 2, true],
    ['ה', 3, false], ['ת', 3, true], ['ו', 3, false], ['י', 3, false], ['כ', 3, false], ['מ', 3, false], ['נ', 3, false]
  ];

  // תבנית טוקניזציה: מילים עבריות (כולל ניקוד וגרשיים פנימיים) או מילים לטיניות/יווניות/מספרים
  // מקף עברי (\u05BE) מוחרג במפורש כדי להפריד מילים מחוברות כמו רב־התחבולות
  const TOKEN_RE = /(?:[\u05D0-\u05EA][\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7\u05D0-\u05EA]*(?:[״׳"'][\u05D0-\u05EA][\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7\u05D0-\u05EA]*)?)|(?:[A-Za-z\u0370-\u03FF\u1F00-\u1FFF0-9]+)/g;

  function stripNikkud(str) {
    return str.replace(NIKKUD_RE, '');
  }

  function normalizeFinals(str) {
    return str.replace(FINAL_RE, function (ch) {
      return FINAL_MAP[ch] || ch;
    });
  }

  function collapseMatres(str) {
    return str.replace(/וו+/g, 'ו').replace(/יי+/g, 'י');
  }

  function normalizeToken(raw) {
    if (!raw) return '';
    const stripped = stripNikkud(raw).replace(/[״׳"']/g, '').trim();
    if (!stripped) return '';
    if (HEBREW_WORD_RE.test(stripped)) {
      return normalizeFinals(stripped);
    }
    return stripped.toLowerCase();
  }

  /**
   * שלד עיצורי לכתיב מלא/חסר — משמר ו'/י' תחילית ומסיר אמות קריאה פנימיות.
   * מופעל רק אם נותרים לפחות 3 עיצורים (כדי למנוע התנגשויות שווא במילים קצרות כמו איש/אש).
   */
  function getSkeleton(normWord) {
    if (!normWord || !HEBREW_WORD_RE.test(normWord)) return '';
    const collapsed = collapseMatres(normWord);
    if (collapsed.length < 3) return '';
    const head = collapsed[0];
    const tail = collapsed.slice(1).replace(/[וי]/g, '');
    const skel = head + tail;
    return skel.length >= 3 ? skel : '';
  }

  /**
   * טוקניזציה משמרת מיקומים מדויקים בטקסט המקורי (כולל ניקוד) לטובת הדגשה נקייה
   */
  function tokenizeWithSpans(text) {
    const out = [];
    if (!text) return out;
    TOKEN_RE.lastIndex = 0;
    let m;
    while ((m = TOKEN_RE.exec(text)) !== null) {
      const raw = m[0];
      const norm = normalizeToken(raw);
      if (norm) {
        out.push({
          raw: raw,
          norm: norm,
          start: m.index,
          end: m.index + raw.length
        });
      }
    }
    return out;
  }

  /**
   * הרחבת מילה מנוקדת לצורות כתיב מלא תקניות לפי הניקוד:
   * קובוץ (\u05BB), חולם חסר (\u05B9 ללא ו'), חטף־קמץ (\u05B3) -> הוספת ו'
   * חיריק חסר (\u05B4 ללא י' עוקבת) -> וריאנט אופציונלי עם י'
   */
  function expandNikkudVariants(raw) {
    const out = [];
    if (!raw || !NIKKUD_RE.test(raw)) return out;
    NIKKUD_RE.lastIndex = 0;

    // פירוק לצמדי [אות עברית, סימני ניקוד]
    const units = [];
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      const code = raw.charCodeAt(i);
      if (code >= 0x05D0 && code <= 0x05EA) {
        units.push([ch, '']);
      } else if (units.length > 0 && ((code >= 0x0591 && code <= 0x05BD) || code === 0x05BF || code === 0x05C1 || code === 0x05C2 || code === 0x05C4 || code === 0x05C5 || code === 0x05C7)) {
        units[units.length - 1][1] += ch;
      }
    }
    if (units.length < 2) return out;

    let vavForm = '';
    let vavYodForm = '';
    for (let i = 0; i < units.length; i++) {
      const ch = units[i][0];
      const marks = units[i][1];
      const nextCh = i + 1 < units.length ? units[i + 1][0] : '';
      const nextMarks = i + 1 < units.length ? units[i + 1][1] : '';

      vavForm += ch;
      vavYodForm += ch;

      const hasKubbutz = marks.indexOf('\u05BB') !== -1;
      const hasHatafQamatz = marks.indexOf('\u05B3') !== -1;
      const hasHolam = marks.indexOf('\u05B9') !== -1;
      const hasHiriq = marks.indexOf('\u05B4') !== -1;

      const isLo = (ch === 'ל' && nextCh === 'א');
      const addVav = (hasKubbutz || hasHatafQamatz || (hasHolam && ch !== 'ו' && !isLo)) && nextCh !== 'ו';
      if (addVav) {
        vavForm += 'ו';
        vavYodForm += 'ו';
      }

      // חיריק חסר (לא בסוף מילה, לא לפני י', ולא לפני שווא נח מובהק)
      const nextHasShva = nextMarks.indexOf('\u05B0') !== -1;
      const addYod = hasHiriq && i < units.length - 1 && nextCh !== 'י' && !nextHasShva;
      if (addYod) {
        vavYodForm += 'י';
      }
    }

    const baseNorm = normalizeFinals(stripNikkud(raw).replace(/[״׳"']/g, ''));
    const nv = normalizeFinals(vavForm);
    const nvy = normalizeFinals(vavYodForm);
    if (nv && nv !== baseNorm) out.push(nv);
    if (nvy && nvy !== baseNorm && nvy !== nv) out.push(nvy);
    return out;
  }

  /**
   * בניית טבלאות מיפוי מהירות מתוך morphData (שמגיע מאינדקס החיפוש או מ־hebrew_morph_data.json)
   */
  function createAnalyzer(morphData) {
    const wordToGroups = new Map();
    const stopwords = new Set();

    if (morphData) {
      if (Array.isArray(morphData.sw || morphData.stopwords)) {
        (morphData.sw || morphData.stopwords).forEach(function (w) {
          const nw = normalizeToken(w);
          if (nw) stopwords.add(nw);
        });
      }
      // תמיכה במבנה הדחוס מהאינדקס ({ g: [["אודיסאוס",...], ...] }) או המלא ({ transliterations, lemmaGroups })
      const allGroups = [];
      if (Array.isArray(morphData.g)) {
        morphData.g.forEach(function (grp, idx) {
          allGroups.push(['~G' + idx, grp]);
        });
      } else {
        (morphData.transliterations || []).forEach(function (grp, idx) {
          allGroups.push(['~T' + idx, grp]);
        });
        (morphData.lemmaGroups || []).forEach(function (grp, idx) {
          allGroups.push(['~L' + idx, grp]);
        });
      }

      allGroups.forEach(function (entry) {
        const gid = entry[0];
        const words = entry[1];
        words.forEach(function (w) {
          const nw = normalizeToken(w);
          if (!nw) return;
          const forms = [nw, collapseMatres(nw)];
          forms.forEach(function (f) {
            let list = wordToGroups.get(f);
            if (!list) {
              list = [];
              wordToGroups.set(f, list);
            }
            if (list.indexOf(gid) === -1) list.push(gid);
          });
        });
      });
    }

    function addGroupKeys(word, targetSet) {
      const g1 = wordToGroups.get(word);
      if (g1) {
        for (let i = 0; i < g1.length; i++) targetSet.add(g1[i]);
      }
      const col = collapseMatres(word);
      if (col !== word) {
        const g2 = wordToGroups.get(col);
        if (g2) {
          for (let i = 0; i < g2.length; i++) targetSet.add(g2[i]);
        }
      }
    }

    function generateStems(word) {
      const stems = new Set();
      const core = new Set();
      stems.add(word);
      core.add(word);
      const col = collapseMatres(word);
      if (col !== word) {
        stems.add(col);
        core.add(col);
      }

      // 1. פירוק תחיליות מש״ה וכל״ב — שמירת עד 2 הפירוקים העמוקים ביותר
      const prefixBases = [];
      for (let i = 0; i < PROCLITIC_PREFIXES.length; i++) {
        const pref = PROCLITIC_PREFIXES[i];
        if (word.length > pref.length && word.startsWith(pref)) {
          const rest = word.slice(pref.length);
          if (rest.length >= 3 || (rest.length === 2 && SHORT_VALID_BASES.has(rest))) {
            stems.add(rest);
            const colRest = collapseMatres(rest);
            if (colRest !== rest) stems.add(colRest);
            prefixBases.push(rest);
            if (prefixBases.length >= 2) break;
          }
        }
      }

      const suffixTargets = [word].concat(prefixBases);
      for (let p = 0; p < prefixBases.length; p++) core.add(prefixBases[p]);

      // 2. פירוק סיומות נטייה ושייכות
      for (let c = 0; c < suffixTargets.length; c++) {
        const cand = suffixTargets[c];
        let matchedSuf = 0;
        for (let s = 0; s < SUFFIX_RULES.length; s++) {
          const suf = SUFFIX_RULES[s][0];
          const minLen = SUFFIX_RULES[s][1];
          const tryFemHe = SUFFIX_RULES[s][2];
          if (cand.length - suf.length >= minLen && cand.endsWith(suf)) {
            const base = cand.slice(0, cand.length - suf.length);
            if (base.length >= 3 || (base.length === 2 && SHORT_VALID_BASES.has(base))) {
              stems.add(base);
              core.add(base);
              const colBase = collapseMatres(base);
              if (colBase !== base) stems.add(colBase);
            }
            if (tryFemHe && base.length >= 2 && !base.endsWith('ה')) {
              const fem = base + 'ה';
              stems.add(fem);
              core.add(fem);
              const colFem = collapseMatres(fem);
              if (colFem !== fem) stems.add(colFem);
            }
            matchedSuf++;
            if (matchedSuf >= 2) break;
          }
        }
      }

      return { stems: stems, core: core };
    }

    /**
     * ניתוח מלא של טוקן: מחזיר exact, morphs (למות/גזעים/תעתיקים/כתיב) ו־skeletons (שלד עיצורי)
     */
    function analyzeToken(raw) {
      const exact = normalizeToken(raw);
      const morphs = new Set();
      const skeletons = new Set();

      if (!exact) {
        return { exact: '', morphs: morphs, skeletons: skeletons, isStop: false };
      }

      const isHeb = HEBREW_WORD_RE.test(exact);
      if (!isHeb) {
        morphs.add(exact);
        return { exact: exact, morphs: morphs, skeletons: skeletons, isStop: false };
      }

      const baseForms = [exact].concat(expandNikkudVariants(raw));
      for (let b = 0; b < baseForms.length; b++) {
        const res = generateStems(baseForms[b]);
        res.stems.forEach(function (st) {
          morphs.add(st);
          addGroupKeys(st, morphs);
        });
        if (b === 0) {
          res.core.forEach(function (c) {
            const sk = getSkeleton(c);
            if (sk) skeletons.add(sk);
          });
        }
      }

      return {
        exact: exact,
        morphs: morphs,
        skeletons: skeletons,
        isStop: stopwords.has(exact)
      };
    }

    /**
     * פירוק שאילתת חיפוש למונחים ולביטויים במירכאות ("..." או ״...״)
     */
    function parseQuery(queryStr) {
      const phrases = [];
      const terms = [];
      if (!queryStr || !queryStr.trim()) {
        return { phrases: phrases, terms: terms, allTerms: [] };
      }

      // חילוץ ביטויים במירכאות כפולות או גרשיים עבריים
      const stripped = queryStr.replace(/["״]([^"״]+)["״]/g, function (_, inner) {
        const toks = tokenizeWithSpans(inner);
        if (toks.length >= 2) {
          const phraseTerms = toks.map(function (t) {
            return Object.assign({ raw: t.raw }, analyzeToken(t.raw));
          });
          phrases.push(phraseTerms);
        } else if (toks.length === 1) {
          terms.push(Object.assign({ raw: toks[0].raw }, analyzeToken(toks[0].raw)));
        }
        return ' ';
      });

      const looseToks = tokenizeWithSpans(stripped);
      looseToks.forEach(function (t) {
        terms.push(Object.assign({ raw: t.raw }, analyzeToken(t.raw)));
      });

      const allTerms = terms.slice();
      phrases.forEach(function (ph) {
        ph.forEach(function (pt) {
          allTerms.push(pt);
        });
      });

      return { phrases: phrases, terms: terms, allTerms: allTerms };
    }

    /**
     * בדיקת התאמה של טוקן מנוקד מתוך טקסט מול מונחי שאילתה (עבור הדגשה ושכבת ציון)
     * מחזיר: 3 = exact, 2 = morph/ktiv/lemma, 1 = skeleton, 0 = no match
     */
    function matchTokenLevel(rawToken, queryTerm, exactOnly) {
      const norm = normalizeToken(rawToken);
      if (!norm || !queryTerm || !queryTerm.exact) return 0;

      if (norm === queryTerm.exact) return 3;
      if (collapseMatres(norm) === collapseMatres(queryTerm.exact)) return 3;

      if (exactOnly) return 0;

      // בדיקת חפיפת שכבה מורפולוגית
      const tokAnalysis = analyzeToken(rawToken);
      if (tokAnalysis.morphs.has(queryTerm.exact)) return 2;
      if (queryTerm.morphs.has(tokAnalysis.exact)) return 2;

      for (const m of queryTerm.morphs) {
        if (tokAnalysis.morphs.has(m)) {
          // קבוצות למה/תעתיק (~G / ~L / ~T) או גזע באורך 3+ (או דו־אותי תקין)
          if (m[0] === '~' || m.length >= 3 || SHORT_VALID_BASES.has(m)) {
            return 2;
          }
        }
      }

      // בדיקת שלד עיצורי (שכבה 3)
      for (const sk of queryTerm.skeletons) {
        if (tokAnalysis.skeletons.has(sk)) return 1;
      }

      return 0;
    }

    return {
      analyzeToken: analyzeToken,
      parseQuery: parseQuery,
      matchTokenLevel: matchTokenLevel,
      stopwords: stopwords,
      wordToGroups: wordToGroups
    };
  }

  return {
    stripNikkud: stripNikkud,
    normalizeFinals: normalizeFinals,
    collapseMatres: collapseMatres,
    normalizeToken: normalizeToken,
    expandNikkudVariants: expandNikkudVariants,
    getSkeleton: getSkeleton,
    tokenizeWithSpans: tokenizeWithSpans,
    createAnalyzer: createAnalyzer,
    PROCLITIC_PREFIXES: PROCLITIC_PREFIXES,
    SHORT_VALID_BASES: SHORT_VALID_BASES
  };
});
