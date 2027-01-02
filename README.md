# האודיסאה להומרוס — מהדורה מאוירת ומבוארת

אתר סטטי ב־GitHub Pages המציג את תרגום *האודיסאה* לעברית ישירות מן המקור היווני, כולל ביאורים לחיצים, מפות ותרשימי דמויות.

## מבנה התיקיות
- `index.html` — שער הספר (דף הבית)
- `intro.html` — מבוא כללי
- `about.html` — אודות המהדורה
- `book-01/` עד `book-14/` — עמוד המבוא (`index.html`) ועמודי הקריאה (`page-01.html` וכו') לכל ארבעה־עשר השירים הראשונים
- `data/toc.json` — אינדקס מרכזי של כל השירים והעמודים
- `data/search-db-schema.md` — תיעוד מבנה בסיס הנתונים והאינדקס המורפולוגי
- `search.html` — עמוד חיפוש מורפולוגי ייעודי (טקסט שירה, ביאורים ומבואות)
- `assets/js/site-nav.js` — תפריט ניווט צף (תוכן העניינים + כפתור חיפוש אוניברסלי) עם נתוני תוכן העניינים מוטמעים ישירות בקובץ (מסונכרן עם `data/toc.json` ו־`index.html`)
- `assets/js/hebrew-morph.js`, `assets/js/search-engine.js`, `assets/js/search-index.js` — מנוע החיפוש המורפולוגי ובסיס הנתונים
- `scripts/build_search_index.py` ו־`scripts/hebrew_morph_data.json` — כלי בניית אינדקס החיפוש (ללא תלויות חיצוניות)
- `sitemap.xml`, `robots.txt`, `scripts/build_sitemap.py` ו־`scripts/build_seo_tags.py` — מפת האתר, תגיות SEO/JSON-LD וסקריפטי הבנייה האוטומטיים
- `.nojekyll` — מבטיח הגשה ישירה ב־GitHub Pages ללא עיבוד Jekyll

## עדכון אינדקס החיפוש, תגיות SEO ומפת האתר (בעת הוספת שירים או עמודים חדשים)
```bash
python3 scripts/build_search_index.py
python3 scripts/build_seo_tags.py
python3 scripts/build_sitemap.py
```

## פריסה ב־GitHub Pages
1. העלו את כל תכולת התיקייה לשורש מאגר `odyssey-heb` ב־GitHub.
2. היכנסו אל **Settings → Pages**.
3. תחת **Build and deployment**, בחרו **Deploy from a branch** → הענף **`main`** והתיקייה **`/ (root)`** → לחצו **Save**.
