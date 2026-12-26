#!/usr/bin/env node
/**
 * בדיקות אוטומטיות למנוע החיפוש המורפולוגי של האודיסאה (odyssey-heb)
 * הרצה: node scripts/test_search.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const Morph = require(path.join(root, 'assets/js/hebrew-morph.js'));
const Search = require(path.join(root, 'assets/js/search-engine.js'));

// טעינת search-index.js לתוך sandbox נקי בדיוק כמו בדפדפן
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/js/search-index.js'), 'utf8'), sandbox);
const db = sandbox.window.__ODY_SEARCH_DB__;
assert.ok(db && db.units && db.units.length > 4000, 'DB loaded with >4000 units');

const engine = Search.createEngine(db);

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('✓', name);
  } catch (err) {
    console.error('✗', name);
    console.error('  ', err.message);
    process.exitCode = 1;
  }
}

function anyTextMatches(resList, regex) {
  return resList.some((r) => {
    const txt = r.type === 0 ? r.unit[4] : r.type === 1 ? r.unit[4] + ' ' + r.unit[5] : r.unit[3] + ' ' + r.unit[4];
    return regex.test(txt);
  });
}

// 1. כתיב מלא מול כתיב חסר מנוקד
test('כתיב מלא/חסר: אוניות מוצא אֳנִיּוֹת / בָּאֳנִיּוֹת', () => {
  const out = engine.search('אוניות');
  assert.ok(out.total >= 5, `expected >=5, got ${out.total}`);
  assert.ok(anyTextMatches(out.results, /אֳנִי|אניה|אניות/), 'should match pointed אניה/אניות');
});

test('כתיב מלא/חסר: חורבן מוצא חֻרְבַּן', () => {
  const out = engine.search('חורבן');
  assert.ok(out.total >= 5, `expected >=5, got ${out.total}`);
  assert.ok(anyTextMatches(out.results, /חֻרְבַּן|חֻרְבָּן/), 'should match pointed חורבן');
});

test('כתיב מלא/חסר: אלוהי מוצא הָאֱלֹהִי', () => {
  const out = engine.search('אלוהי');
  assert.ok(out.total >= 20, `expected >=20, got ${out.total}`);
  assert.ok(anyTextMatches(out.results, /אֱלֹהִי/), 'should match pointed אלהי');
});

test('כתיב מלא/חסר: ביאורים מוצא בֵּאוּרִים', () => {
  const out = engine.search('ביאורים');
  assert.ok(out.total >= 1, `expected >=1, got ${out.total}`);
});

test('כתיב מלא/חסר: כוח מוצא בְּכֹחַ', () => {
  const out = engine.search('כוח');
  assert.ok(out.total >= 10, `expected >=10, got ${out.total}`);
  assert.ok(anyTextMatches(out.results, /כֹחַ|כּוֹחַ/), 'should match כח/כוח');
});

test('כתיב מלא/חסר: תפילה מוצא תְּפִלָּתָהּ / תְּפִלָּה', () => {
  const out = engine.search('תפילה');
  assert.ok(out.total >= 5, `expected >=5, got ${out.total}`);
  assert.ok(anyTextMatches(out.results, /תְּפִל/), 'should match pointed תפלה');
});

test('כתיב מלא/חסר: כולם מוצא כֻּלָּם', () => {
  const out = engine.search('כולם');
  assert.ok(out.total >= 20, `expected >=20, got ${out.total}`);
  assert.ok(anyTextMatches(out.results, /כֻּלָּם/), 'should match pointed כלם');
});

// 2. הטיות, שייכות, פעלים
test('הטיות ושייכות: ספינה מוצא סְפִינָתוֹ / בִּסְפִינוֹת', () => {
  const out = engine.search('ספינה');
  assert.ok(out.counts.poem >= 20 && out.counts.note >= 5, `poem=${out.counts.poem}, note=${out.counts.note}`);
  assert.ok(anyTextMatches(out.results, /סְפִינָתוֹ|סְפִינוֹתָיו|סְפִינוֹת/), 'should match inflected ספינה');
});

test('הטיות ושייכות: דמעות מוצא דִּמְעַת / דִּמְעוֹתָיו', () => {
  const out = engine.search('דמעות');
  assert.ok(out.total >= 20, `expected >=20, got ${out.total}`);
  assert.ok(anyTextMatches(out.results, /דִּמְעַת|דִּמְעוֹתָיו|דִּמְעָה/), 'should match inflected דמעה');
});

test('משפחת פועל: בוכה מוצא בְּכִי ו־לִבְכּוֹת', () => {
  const out = engine.search('בוכה');
  assert.ok(out.total >= 15, `expected >=15, got ${out.total}`);
  assert.ok(anyTextMatches(out.results, /בְּכִי|לִבְכּוֹת/), 'should match בכי/לבכות');
});

test('משפחת פועל: לשוב מוצא שָׁבוּ / בְּשׁוּבוֹ / שִׁיבָה', () => {
  const out = engine.search('לשוב');
  assert.ok(out.total >= 40, `expected >=40, got ${out.total}`);
  assert.ok(anyTextMatches(out.results, /בְּשׁוּבוֹ|שִׁיבָה|שָׁבוּ/), 'should match שוב family');
});

test('שמות חריגים: אישה מוצא אִשְׁתּוֹ ו־נָשִׁים', () => {
  const out = engine.search('אישה');
  assert.ok(out.total >= 20, `expected >=20, got ${out.total}`);
  assert.ok(anyTextMatches(out.results, /אִשְׁתּוֹ|נָשִׁים/), 'should match אשתו/נשים');
});

// 3. מקף עברי
test('מקף עברי (־): תחבולות מוצא רַב־הַתַּחְבּוּלוֹת', () => {
  const out = engine.search('תחבולות');
  assert.ok(out.total >= 5, `expected >=5, got ${out.total}`);
  assert.ok(anyTextMatches(out.results, /רַב־הַתַּחְבּוּלוֹת/), 'should split on Hebrew maqaf');
});

// 4. תעתיקי שמות יווניים
test('תעתיקים: פיאקים מוצא גם פַּאיָאקִים וגם פֵּיאָקִים', () => {
  const out = engine.search('פיאקים');
  assert.ok(out.total >= 50, `expected >=50, got ${out.total}`);
  assert.ok(anyTextMatches(out.results, /פַּאיָאקִים/), 'should match פאיאקים');
  assert.ok(anyTextMatches(out.results, /פֵּיאָקִים|פֵיָאקִים|פִּיאָקִים|פֵיאָקִים/), 'should match פיאקים');
});

test('תעתיקים: טלמכוס מוצא טֵלֵמָאכוֹס', () => {
  const out = engine.search('טלמכוס');
  assert.ok(out.total >= 100, `expected >=100, got ${out.total}`);
});

test('תעתיקים: אודיסיאוס וציקלופ מוצאים אודיסאוס וקיקלופ', () => {
  const o1 = engine.search('אודיסיאוס');
  const o2 = engine.search('ציקלופ');
  assert.ok(o1.total >= 200, `expected >=200 for אודיסיאוס, got ${o1.total}`);
  assert.ok(o2.total >= 3, `expected >=3 for ציקלופ, got ${o2.total}`);
});

// 5. כיסוי כפול שירה + ביאורים וסינונים
test('שירה + ביאורים: קליפסו מופיעה גם בשירה וגם בביאורים', () => {
  const all = engine.search('קליפסו');
  assert.ok(all.counts.poem > 10 && all.counts.note > 5, `poem=${all.counts.poem}, note=${all.counts.note}`);
  const poemOnly = engine.search('קליפסו', { scope: 'poem' });
  assert.ok(poemOnly.results.every((r) => r.type === 0), 'poem filter only returns poem lines');
  const noteOnly = engine.search('קליפסו', { scope: 'note' });
  assert.ok(noteOnly.results.every((r) => r.type === 1), 'note filter only returns notes');
  const book5 = engine.search('קליפסו', { book: 5 });
  assert.ok(book5.total > 10 && book5.results.every((r) => r.bookNum === 5), 'book filter restricts to book 5');
});

test('מיון לפי סדר השירים (קונקורדנציה)', () => {
  const out = engine.search('פוסידון', { sort: 'order' });
  assert.ok(out.results.length >= 20);
  for (let i = 1; i < out.results.length; i++) {
    assert.ok(out.results[i].uid >= out.results[i - 1].uid, 'results sorted chronologically');
  }
});

// 6. מרובה מילים, מירכאות וחלון שורות סמוכות
test('חיפוש מרובה מילים + ביטוי במירכאות: "סוס העץ"', () => {
  const phrase = engine.search('"סוס העץ"');
  assert.ok(phrase.total >= 4, `expected >=4, got ${phrase.total}`);
  assert.ok(phrase.counts.poem >= 1 && phrase.counts.note >= 1, 'found in both poem and notes');
});

test('חיפוש מרובה מילים חוצה שורות סמוכות בשירה', () => {
  // בשיר 1 עמוד 1 שורה 1: "ספרי לי מוזה..." שורה 2: "אחרי שהחריב את טרויה"
  const out = engine.search('מוזה טרויה', { scope: 'poem' });
  assert.ok(out.total >= 1, `expected >=1 cross-line poem hit, got ${out.total}`);
  assert.ok(out.results.some((r) => r.isWindow), 'should include adjacent-line window hit');
});

// 7. דיוק ומניעת false positives + שגיאות הקלדה
test('מניעת התאמות שווא: אש לא מדורגת מתחת לאיש', () => {
  const out = engine.search('אש');
  assert.ok(out.total >= 5, `expected >=5, got ${out.total}`);
  const top3 = out.results.slice(0, 3);
  assert.ok(anyTextMatches(top3, /אֵשׁ|בָּאֵשׁ|הָאֵשׁ|לֶהָב/), 'top results should be fire');
});

test('מצב התאמה מדויקת (exactOnly) מכבה הרחבה מורפולוגית', () => {
  const morph = engine.search('יוליסס', { exactOnly: false });
  const exact = engine.search('יוליסס', { exactOnly: true });
  assert.ok(morph.total > 200 && exact.total === 1, `morph=${morph.total}, exact=${exact.total}`);
});

test('כתיב חסר של שם יווני: אודסאוס מוצא אודיסאוס דרך שלד עיצורי', () => {
  const out = engine.search('אודסאוס');
  assert.ok(out.total >= 200, `expected >=200, got ${out.total}`);
});

test('הצעת תיקון שגיאת הקלדה (טעות עיצור): אודישאוס -> אודיסאוס', () => {
  const out = engine.search('אודישאוס');
  assert.equal(out.total, 0);
  assert.ok(out.suggestions.includes('אודיסאוס'), `suggestions: ${JSON.stringify(out.suggestions)}`);
});

test('הדגשת ניקוד שמורה ב־highlightSnippet', () => {
  const parsed = engine.analyzer.parseQuery('אוניות');
  const html = engine.highlightSnippet('הִפְלִיגוּ בָּאֳנִיּוֹת הַשְּׁחוֹרוֹת', parsed.allTerms, false, 0);
  assert.ok(html.includes('<mark class="ody-hit">בָּאֳנִיּוֹת</mark>'), `got: ${html}`);
});

console.log(`\nPassed ${passed} tests.`);
