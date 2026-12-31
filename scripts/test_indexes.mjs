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
const toc = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/toc.json'), 'utf8'));
const validPageKeys = new Set();
for (const b of toc.books) {
  for (const p of b.pages) {
    validPageKeys.add(`${b.num}:${p.num}`);
  }
}

console.log('מריץ בדיקות מפתח השמות ומפתח המקומות…');

for (const [label, db, htmlFile, jsonFile] of [
  ['מפתח השמות', namesDb, 'names.html', 'data/characters.json'],
  ['מפתח המקומות', placesDb, 'places.html', 'data/places.json'],
]) {
  test(`${label}: קיום עמוד HTML סטטי עם RTL וללא fetch`, () => {
    const html = fs.readFileSync(path.join(ROOT, htmlFile), 'utf8');
    assert.match(html, /<html dir="rtl" lang="he">/);
    assert.ok(!/\bfetch\s*\(/.test(html), `${htmlFile} must not call fetch()`);
    assert.ok(html.includes('site-nav.js?v=16'), `${htmlFile} must load site-nav.js?v=16`);
  });

  test(`${label}: שמות מנוקדים וביאורים ללא ניקוד`, () => {
    assert.ok(db.entries.length > 0);
    for (const e of db.entries) {
      assert.ok(NIKKUD_RE.test(e.name), `${e.id}: name must have nikkud (${e.name})`);
      assert.ok(!NIKKUD_RE.test(e.summary), `${e.id}: summary must NOT have nikkud`);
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

  test(`${label}: כל ההפניות תקפות ומצביעות לעמודי שירה קיימים בלבד`, () => {
    for (const e of db.entries) {
      assert.ok(e.refs.length > 0, `${e.id} has 0 poetry references`);
      for (const [b, p, line] of e.refs) {
        assert.ok(validPageKeys.has(`${b}:${p}`), `${e.id}: invalid page ref ${b}:${p}`);
        assert.ok(b >= 1 && p >= 1, `${e.id}: must reference poetry pages only, got ${b}:${p}`);
        assert.ok(String(line).length > 0, `${e.id}: missing first line number on ${b}:${p}`);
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
  assert.ok(ares.refs.every(([b]) => b === 8 || b === 11 || b === 14 || b === 15), `Unexpected ares refs: ${JSON.stringify(ares.refs)}`);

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

  // אומיוס, דודונה, תספרוטיה והרפיות בשיר 14
  const eumaeus = byId(namesDb, 'eumaeus');
  assert.ok(eumaeus.refs.some(([b]) => b === 14), 'eumaeus must appear in Book 14');
  assert.ok(eumaeus.refs.some(([b]) => b === 15), 'eumaeus must appear in Book 15');
  const harpies = byId(namesDb, 'harpies');
  assert.deepEqual(harpies.refs.map(([b, p]) => `${b}:${p}`), ['14:6']);
  const dodona = byId(placesDb, 'dodona');
  assert.deepEqual(dodona.refs.map(([b, p]) => `${b}:${p}`), ['14:5']);
  const thesprotia = byId(placesDb, 'thesprotia');
  assert.deepEqual(thesprotia.refs.map(([b, p]) => `${b}:${p}`), ['14:5']);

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
});

test('סנכרון ניווט: קישורים בתפריט בלבד ולא בבאנר השער', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const heroMatch = indexHtml.match(/<header class="cover-hero">[\s\S]*?<\/header>/);
  assert.ok(heroMatch, 'cover-hero not found');
  assert.ok(!heroMatch[0].includes('names.html'), 'Banner must NOT link to names.html');
  assert.ok(!heroMatch[0].includes('places.html'), 'Banner must NOT link to places.html');

  const navJs = fs.readFileSync(path.join(ROOT, 'assets/js/site-nav.js'), 'utf8');
  assert.ok(navJs.includes('"path": "names.html"'), 'site-nav.js must include names.html');
  assert.ok(navJs.includes('"path": "places.html"'), 'site-nav.js must include places.html');

  const guidePaths = toc.guides.map((g) => g.path);
  assert.ok(guidePaths.includes('names.html'), 'data/toc.json must include names.html');
  assert.ok(guidePaths.includes('places.html'), 'data/toc.json must include places.html');
});

console.log(`\nכל ${passed} הבדיקות עברו בהצלחה! (${namesDb.entries.length} דמויות, ${placesDb.entries.length} מקומות)`);
