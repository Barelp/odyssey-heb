# האודיסאה להומרוס — מהדורה מאוירת ומבוארת

אתר סטטי ב־GitHub Pages המציג את תרגום *האודיסאה* לעברית ישירות מן המקור היווני, כולל ביאורים לחיצים, מפות ותרשימי דמויות.

## מבנה התיקיות
- `index.html` — שער הספר (דף הבית)
- `intro.html` — מבוא כללי
- `about.html` — אודות המהדורה
- `book-01/` עד `book-04/` — עמוד המבוא (`index.html`) ועמודי הקריאה (`page-01.html` וכו')
- `data/toc.json` — אינדקס מרכזי של כל השירים והעמודים
- `assets/js/site-nav.js` — תפריט ניווט צף (תוכן העניינים) עם נתוני תוכן העניינים מוטמעים ישירות בקובץ (מסונכרן עם `data/toc.json` ו־`index.html`)
- `.nojekyll` — מבטיח הגשה ישירה ב־GitHub Pages ללא עיבוד Jekyll

## פריסה ב־GitHub Pages
1. העלו את כל תכולת התיקייה לשורש מאגר `odyssey-heb` ב־GitHub.
2. היכנסו אל **Settings → Pages**.
3. תחת **Build and deployment**, בחרו **Deploy from a branch** → הענף **`main`** והתיקייה **`/ (root)`** → לחצו **Save**.
