#!/usr/bin/env node
/**
 * test_indexes.mjs — בדיקות אוטומטיות לתקינות מפתח השמות (names.html) ומפתח המקומות (places.html).
 *
 * הרצה:
 *   node scripts/test_indexes.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const NIKKUD_RE = /[\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]/;
const HEB_LETTERS = 'אבגדהוזחטיכלמנסעפצקרשת';
const HEB_ORDER = Object.fromEntries([...HEB_LETTERS].map((c, i) => [c, i + 1]));
const FINALS = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };

function normPlain(s) {
  return s.replace(new RegExp(NIKKUD_RE, 'g'), '').replace(/[ךםןףץ]/g, (c) => FINALS[c] || c);
}

function cmpHeb(a, b) {
  const na = normPlain(a).replace(/־/g, ' ');
  const nb = normPlain(b).replace(/־/g, ' ');
  const len = Math.max(na.length, nb.length);
  for (let i = 0; i < len; i++) {
    const ca = na[i];
    const cb = nb[i];
    if (ca === cb) continue;
    if (ca === undefined) return -1;
    if (cb === undefined) return 1;
    const va = ca === ' ' ? 0 : (HEB_ORDER[ca] || 100 + ca.charCodeAt(0));
    const vb = cb === ' ' ? 0 : (HEB_ORDER[cb] || 100 + cb.charCodeAt(0));
    if (va !== vb) return va - vb;
  }
  return 0;
}

function loadGlobal(jsRelPath, globalName) {
  const code = fs.readFileSync(path.join(ROOT, jsRelPath), 'utf8');
  const ctx = { window: {} };
  vm.runInNewContext(code, ctx);
  assert.ok(ctx.window[globalName], `${globalName} missing in ${jsRelPath}`);
  return JSON.parse(JSON.stringify(ctx.window[globalName]));
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

const namesDb = loadGlobal('assets/js/names-data.js', '__ODY_NAMES_DB__');
const placesDb = loadGlobal('assets/js/places-data.js', '__ODY_PLACES_DB__');
const termsDb = loadGlobal('assets/js/terms-data.js', '__ODY_TERMS_DB__');
const toc = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/toc.json'), 'utf8'));
const validPageKeys = new Set();
const pageNoteIds = new Map();
for (const b of toc.books) {
  for (const p of b.pages) {
    const key = `${b.num}:${p.num}`;
    validPageKeys.add(key);
    const pageHtml = fs.readFileSync(path.join(ROOT, p.path), 'utf8');
    const ids = new Set();
    for (const m of pageHtml.matchAll(/class="[^"]*\bnote-card\b[^"]*"[^>]*\bid="([^"]+)"|id="([^"]+)"[^>]*class="[^"]*\bnote-card\b[^"]*"/g)) {
      ids.add(m[1] || m[2]);
    }
    pageNoteIds.set(key, ids);
  }
}

console.log('מריץ בדיקות מפתח השמות, מפתח המקומות ומפתח המונחים המיתולוגיים…');

for (const [label, db, htmlFile, jsonFile, isTerms] of [
  ['מפתח השמות', namesDb, 'names.html', 'data/characters.json', false],
  ['מפתח המקומות', placesDb, 'places.html', 'data/places.json', false],
  ['מפתח המונחים', termsDb, 'terms.html', 'data/terms.json', true],
]) {
  test(`${label}: קיום עמוד HTML סטטי עם RTL, סוויצ׳ר משולש וללא fetch`, () => {
    const html = fs.readFileSync(path.join(ROOT, htmlFile), 'utf8');
    assert.match(html, /<html dir="rtl" lang="he">/);
    assert.ok(!/\bfetch\s*\(/.test(html), `${htmlFile} must not call fetch()`);
    assert.ok(html.includes('site-nav.js?v=22'), `${htmlFile} must load site-nav.js?v=22`);
    assert.ok(html.includes('href="names.html"'), `${htmlFile} must link to names.html`);
    assert.ok(html.includes('href="places.html"'), `${htmlFile} must link to places.html`);
    assert.ok(html.includes('href="terms.html"'), `${htmlFile} must link to terms.html`);
  });

  test(`${label}: שמות מנוקדים וביאורים ללא ניקוד`, () => {
    assert.ok(db.entries.length > 0);
    for (const e of db.entries) {
      assert.ok(NIKKUD_RE.test(e.name), `${e.id}: name must have nikkud (${e.name})`);
      assert.ok(!NIKKUD_RE.test(e.summary), `${e.id}: summary must NOT have nikkud`);
      if (e.gloss) {
        assert.ok(!NIKKUD_RE.test(e.gloss), `${e.id}: gloss must NOT have nikkud`);
      }
    }
  });

  test(`${label}: מיון אלפביתי עברי תקין וללא כפילויות`, () => {
    const ids = new Set();
    for (let i = 0; i < db.entries.length; i++) {
      const e = db.entries[i];
      assert.ok(!ids.has(e.id), `Duplicate id ${e.id}`);
      ids.add(e.id);
      if (i > 0) {
        const prev = db.entries[i - 1];
        assert.ok(
          cmpHeb(prev.sortKey, e.sortKey) <= 0,
          `Out of alphabetical order: "${prev.sortKey}" before "${e.sortKey}"`
        );
      }
    }
  });

  test(`${label}: כל ההפניות תקפות ומצביעות לעמודי קריאה קיימים בלבד`, () => {
    for (const e of db.entries) {
      assert.ok(e.refs.length > 0, `${e.id} has 0 references`);
      for (const ref of e.refs) {
        const [b, p, line, noteId] = ref;
        const key = `${b}:${p}`;
        assert.ok(validPageKeys.has(key), `${e.id}: invalid page ref ${key}`);
        assert.ok(b >= 1 && p >= 1, `${e.id}: must reference reading pages only, got ${key}`);
        if (isTerms) {
          assert.ok(
            String(line || '').length > 0 || String(noteId || '').length > 0,
            `${e.id}: missing both line and noteId on ${key}`
          );
          if (noteId) {
            assert.ok(
              pageNoteIds.get(key).has(noteId),
              `${e.id}: note id "${noteId}" not found on ${key}`
            );
          }
        } else {
          assert.ok(String(line).length > 0, `${e.id}: missing first line number on ${key}`);
        }
      }
    }
  });

  test(`${label}: קישורי related תקינים ב־${jsonFile}`, () => {
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, jsonFile), 'utf8'));
    const ids = new Set(raw.entries.map((e) => e.id));
    for (const e of raw.entries) {
      for (const r of e.related || []) {
        assert.ok(ids.has(r), `${e.id} -> missing related target ${r}`);
      }
    }
  });
}

test('בדיקות רגרסיה: אין התנגשויות שווא בשמות דו־משמעיים', () => {
  const byId = (db, id) => db.entries.find((e) => e.id === id);

  // נלאוס לא מתנגש עם מנלאוס
  const neleus = byId(namesDb, 'neleus');
  assert.ok(neleus.refs.length <= 8, `neleus has too many refs (${neleus.refs.length})`);

  // פיסטוס לא מתנגש עם הפיסטוס
  const phaestus = byId(placesDb, 'phaestus');
  assert.deepEqual(phaestus.refs.map(([b, p]) => `${b}:${p}`), ['3:5']);

  // ארגוס לא מתנגש עם "קוטל־ארגוס" (הרמס)
  const argos = byId(placesDb, 'argos');
  const argosKeys = new Set(argos.refs.map(([b, p]) => `${b}:${p}`));
  assert.ok(!argosKeys.has('5:3'), 'argos must not match Hermes epithet in B05P03');
  assert.ok(!argosKeys.has('7:3'), 'argos must not match Hermes epithet in B07P03');

  // אינו לא מתנגש עם "אינו" (שלילה)
  const ino = byId(namesDb, 'ino');
  assert.deepEqual(ino.refs.map(([b, p]) => `${b}:${p}`), ['5:5', '5:7']);

  // ארס לא מתנגש עם "ארס" (רעל)
  const ares = byId(namesDb, 'ares');
  assert.ok(ares.refs.every(([b]) => b === 8 || b === 11 || b === 14 || b === 15 || b === 16), `Unexpected ares refs: ${JSON.stringify(ares.refs)}`);

  // הרה לא מתנגש עם "מהרה" / "ומהרה"
  const hera = byId(namesDb, 'hera');
  const heraKeys = new Set(hera.refs.map(([b, p]) => `${b}:${p}`));
  assert.ok(!heraKeys.has('15:1'), 'hera must not match מהרה in B15P01');
  assert.ok(!heraKeys.has('16:7'), 'hera must not match מהרה in B16P07');

  // כף מלאה לא מתנגש עם "מלאה" (full)
  const malea = byId(placesDb, 'malea');
  assert.deepEqual(malea.refs.map(([b, p]) => `${b}:${p}`), ['3:5', '4:6', '9:2']);

  // לדה לא מתנגש עם "לידה"
  const leda = byId(namesDb, 'leda');
  assert.deepEqual(leda.refs.map(([b, p]) => `${b}:${p}`), ['11:4']);

  // הבה לא מתנגש עם "הבה"
  const hebe = byId(namesDb, 'hebe');
  assert.deepEqual(hebe.refs.map(([b, p]) => `${b}:${p}`), ['11:9']);

  // דיה לא מתנגש עם "ידיה"
  const dia = byId(placesDb, 'dia');
  assert.deepEqual(dia.refs.map(([b, p]) => `${b}:${p}`), ['11:5']);

  // קסטור הדיוסקורוס לא מתנגש עם קסטור בן הילאקס בשיר 14
  const castor = byId(namesDb, 'castor');
  assert.deepEqual(castor.refs.map(([b, p]) => `${b}:${p}`), ['11:4']);
  const castorHyl = byId(namesDb, 'castor_hylacides');
  assert.deepEqual(castorHyl.refs.map(([b, p]) => `${b}:${p}`), ['14:4']);

  // אומיוס, דודונה, תספרוטיה והרפיות בשיר 14–16
  const eumaeus = byId(namesDb, 'eumaeus');
  assert.ok(eumaeus.refs.some(([b]) => b === 14), 'eumaeus must appear in Book 14');
  assert.ok(eumaeus.refs.some(([b]) => b === 15), 'eumaeus must appear in Book 15');
  assert.ok(eumaeus.refs.some(([b]) => b === 16), 'eumaeus must appear in Book 16');
  const harpies = byId(namesDb, 'harpies');
  assert.deepEqual(harpies.refs.map(([b, p]) => `${b}:${p}`), ['14:6']);
  const dodona = byId(placesDb, 'dodona');
  assert.deepEqual(dodona.refs.map(([b, p]) => `${b}:${p}`), ['14:5']);
  const thesprotia = byId(placesDb, 'thesprotia');
  assert.deepEqual(thesprotia.refs.map(([b, p]) => `${b}:${p}`), ['14:5', '16:1', '16:7']);

  // אנטיפטס מלך הליסטריגונים (שיר 10) לא מתנגש עם אנטיפטס בן מלמפוס (שיר 15)
  const antiphates = byId(namesDb, 'antiphates');
  assert.ok(antiphates.refs.every(([b]) => b === 10), `Unexpected antiphates refs: ${JSON.stringify(antiphates.refs)}`);
  const antiphatesMel = byId(namesDb, 'antiphates_melampodides');
  assert.deepEqual(antiphatesMel.refs.map(([b, p]) => `${b}:${p}`), ['15:4']);

  // דמויות ומקומות מרכזיים בשיר 15
  const theoclymenus = byId(namesDb, 'theoclymenus');
  assert.deepEqual(theoclymenus.refs.map(([b, p]) => `${b}:${p}`), ['15:4', '15:8']);
  const melampus = byId(namesDb, 'melampus');
  assert.deepEqual(melampus.refs.map(([b, p]) => `${b}:${p}`), ['15:4']);
  const ctimene = byId(namesDb, 'ctimene');
  assert.deepEqual(ctimene.refs.map(([b, p]) => `${b}:${p}`), ['15:5']);
  const ctesius = byId(namesDb, 'ctesius');
  assert.deepEqual(ctesius.refs.map(([b, p]) => `${b}:${p}`), ['15:6']);
  const piraeus = byId(namesDb, 'piraeus');
  assert.deepEqual(piraeus.refs.map(([b, p]) => `${b}:${p}`), ['15:8']);
  const syrie = byId(placesDb, 'syrie');
  assert.deepEqual(syrie.refs.map(([b, p]) => `${b}:${p}`), ['15:6']);
  const pheae = byId(placesDb, 'pheae');
  assert.deepEqual(pheae.refs.map(([b, p]) => `${b}:${p}`), ['15:4']);
  const thoae = byId(placesDb, 'thoae');
  assert.deepEqual(thoae.refs.map(([b, p]) => `${b}:${p}`), ['15:4']);

  // דמויות ומקומות מרכזיים בשיר 16
  const amphinomus = byId(namesDb, 'amphinomus');
  assert.deepEqual(amphinomus.refs.map(([b, p]) => `${b}:${p}`), ['16:6']);
  const eupeithes = byId(namesDb, 'eupeithes');
  assert.deepEqual(eupeithes.refs.map(([b, p]) => `${b}:${p}`), ['1:7', '4:8', '16:6']);
  const nisus = byId(namesDb, 'nisus');
  assert.deepEqual(nisus.refs.map(([b, p]) => `${b}:${p}`), ['16:6']);
  const aretias = byId(namesDb, 'aretias');
  assert.deepEqual(aretias.refs.map(([b, p]) => `${b}:${p}`), ['16:6']);
  const hermaeanHill = byId(placesDb, 'hermaean_hill');
  assert.deepEqual(hermaeanHill.refs.map(([b, p]) => `${b}:${p}`), ['16:7']);
});

test('בדיקות רגרסיה: מפתח המונחים המיתולוגיים (קסניה, נקיה, קלאוס, היבריס ועוד)', () => {
  const byId = (id) => {
    const found = termsDb.entries.find((e) => e.id === id);
    assert.ok(found, `Missing mythological term "${id}"`);
    return found;
  };
  const refKeys = (e) => new Set(e.refs.map(([b, p]) => `${b}:${p}`));

  // קסניה — ערך הליבה עם הופעות נרחבות משיר א׳ ועד שיר ט״ז
  const xenia = byId('xenia');
  assert.ok(xenia.refs.length >= 20, `xenia should have >=20 refs, got ${xenia.refs.length}`);
  assert.ok(refKeys(xenia).has('1:3'), 'xenia must include B01P03');
  assert.ok(refKeys(xenia).has('9:4'), 'xenia must include B09P04');
  assert.ok(refKeys(xenia).has('15:2'), 'xenia must include B15P02');
  assert.ok(refKeys(xenia).has('16:1'), 'xenia must include B16P01');

  // נקיה — שירים י׳–י״א כולל עמוד 1 של שיר י״א
  const nekyia = byId('nekyia');
  assert.ok(refKeys(nekyia).has('10:8'), 'nekyia must include B10P08');
  assert.ok(refKeys(nekyia).has('11:1'), 'nekyia must include B11P01');
  assert.ok(refKeys(nekyia).has('11:2'), 'nekyia must include B11P02');

  // קלאוס — תהילה נצחית
  const kleos = byId('kleos');
  assert.ok(kleos.refs.length >= 8, `kleos should have >=8 refs, got ${kleos.refs.length}`);
  assert.ok(refKeys(kleos).has('3:2'), 'kleos must include B03P02');
  assert.ok(refKeys(kleos).has('7:5'), 'kleos must include B07P05');
  assert.ok(refKeys(kleos).has('8:2'), 'kleos must include B08P02');
  assert.ok(refKeys(kleos).has('16:4'), 'kleos must include B16P04');

  // היבריס — כולל שיר ג׳ עמ׳ 5, שיר ט׳ ושיר ט״ז
  const hubris = byId('hubris');
  assert.ok(hubris.refs.length >= 6, `hubris should have >=6 refs, got ${hubris.refs.length}`);
  assert.ok(refKeys(hubris).has('3:5'), 'hubris must include B03P05');
  assert.ok(refKeys(hubris).has('9:4'), 'hubris must include B09P04');
  assert.ok(refKeys(hubris).has('9:8'), 'hubris must include B09P08');
  assert.ok(refKeys(hubris).has('16:2'), 'hubris must include B16P02');
  assert.ok(refKeys(hubris).has('16:6'), 'hubris must include B16P06');

  // אוטיס ("שום-איש") — שיר ח׳ עמ׳ 8 (הכנה אירונית) ושיר ט׳ בלבד ללא התאמות שווא ל"שום איש" סתמי
  const outis = byId('outis');
  assert.deepEqual(outis.refs.map(([b, p]) => `${b}:${p}`), ['8:8', '9:6', '9:7', '9:8']);

  // מונחים מרכזיים נוספים (כולל שיר ט״ז)
  assert.ok(refKeys(byId('nostos')).has('9:1'), 'nostos must include B09P01');
  assert.ok(refKeys(byId('metis')).has('9:6'), 'metis must include B09P06');
  assert.ok(refKeys(byId('hiketeia')).has('7:3'), 'hiketeia must include B07P03');
  assert.ok(refKeys(byId('hiketeia')).has('16:7'), 'hiketeia must include B16P07');
  assert.ok(refKeys(byId('ambrosia')).has('5:2'), 'ambrosia must include B05P02');
  assert.ok(refKeys(byId('skeptron')).has('2:1'), 'skeptron must include B02P01');
  assert.ok(refKeys(byId('ananke')).has('10:4'), 'ananke must include B10P04');
  assert.ok(refKeys(byId('tlemosyne')).has('10:1'), 'tlemosyne must include B10P01');
  assert.ok(refKeys(byId('tlemosyne')).has('16:5'), 'tlemosyne must include B16P05');
  assert.ok(refKeys(byId('anagnorisis')).has('16:3'), 'anagnorisis must include B16P03');
  assert.ok(refKeys(byId('themistes')).has('16:6'), 'themistes must include B16P06');
  assert.ok(refKeys(byId('kredemnon')).has('16:7'), 'kredemnon must include B16P07');
});

test('סנכרון ניווט: פריט "מפתחות" אחד בתפריט הצד (ולא בבאנר השער)', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const heroMatch = indexHtml.match(/<header class="cover-hero">[\s\S]*?<\/header>/);
  assert.ok(heroMatch, 'cover-hero not found');
  assert.ok(!heroMatch[0].includes('names.html'), 'Banner must NOT link to names.html');
  assert.ok(!heroMatch[0].includes('places.html'), 'Banner must NOT link to places.html');
  assert.ok(!heroMatch[0].includes('terms.html'), 'Banner must NOT link to terms.html');
  assert.ok(indexHtml.includes('href="terms.html"'), 'index.html TOC must link to terms.html');

  const navJs = fs.readFileSync(path.join(ROOT, 'assets/js/site-nav.js'), 'utf8');
  assert.ok(navJs.includes('<strong>🏠 שער הספר (דף הבית)</strong>'), 'site-nav.js must include home icon for Home item');
  assert.ok(navJs.includes('"slug": "indexes"'), 'site-nav.js must include single indexes group');
  assert.ok(navJs.includes('"title": "מַפְתְּחוֹת"'), 'site-nav.js must label the group מַפְתְּחוֹת');
  assert.ok(!navJs.includes('"slug": "names"'), 'site-nav.js must NOT have separate top-level names item');
  assert.ok(!navJs.includes('"slug": "places"'), 'site-nav.js must NOT have separate top-level places item');
  assert.ok(!navJs.includes('"slug": "terms"'), 'site-nav.js must NOT have separate top-level terms item');
  assert.ok(navJs.includes('"path": "names.html"'), 'site-nav.js must include names.html');
  assert.ok(navJs.includes('"path": "places.html"'), 'site-nav.js must include places.html');
  assert.ok(navJs.includes('"path": "terms.html"'), 'site-nav.js must include terms.html');

  const indexesGuide = toc.guides.find((g) => g.slug === 'indexes');
  assert.ok(indexesGuide, 'data/toc.json must include single indexes guide');
  assert.equal(indexesGuide.title, 'מַפְתְּחוֹת');
  assert.equal(
    toc.guides.filter((g) => ['indexes', 'names', 'places', 'terms'].includes(g.slug)).length,
    1,
    'data/toc.json must have exactly one top-level indexes guide'
  );
  const indexSectionPaths = (indexesGuide.sections || []).map((s) => s.path);
  assert.deepEqual(indexSectionPaths, ['names.html', 'places.html', 'terms.html']);

  assert.ok(navJs.includes('"slug": "appendices"'), 'site-nav.js must include appendices group');
  assert.ok(navJs.includes('"title": "נִסְפָּחִים"'), 'site-nav.js must label the group נִסְפָּחִים');
  assert.ok(navJs.includes('"path": "iliad.html"'), 'site-nav.js must include iliad.html');

  const appendicesGuide = toc.guides.find((g) => g.slug === 'appendices');
  assert.ok(appendicesGuide, 'data/toc.json must include appendices guide');
  assert.equal(appendicesGuide.title, 'נִסְפָּחִים');
  assert.equal(appendicesGuide.path, 'iliad.html');
  assert.ok(indexHtml.includes('href="iliad.html"'), 'index.html TOC must link to iliad.html');
});

console.log(
  `\nכל ${passed} הבדיקות עברו בהצלחה! (${namesDb.entries.length} דמויות, ${placesDb.entries.length} מקומות, ${termsDb.entries.length} מונחים מיתולוגיים)`
);
