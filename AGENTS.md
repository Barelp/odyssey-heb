# כללי הפרויקט — האודיסאה להומרוס (`odyssey-heb`)

אתר סטטי בעברית המציג מהדורה מאוירת ומבוארת של *האודיסאה* להומרוס, מתארח ב־GitHub Pages בכתובת:
https://barelp.github.io/odyssey-heb/

## כללים קבועים

- **שפה וכיווניות:** עברית מלאה ב־RTL (`dir="rtl" lang="he"`), שימוש בגרשיים עבריים (`״...״`) ובמקף עברי (`־`).
- **נאמנות לטקסט:** לעולם אין לשנות את הטקסט השירי, הניקוד, מספור השורות או הביאורים כאשר מתבקש תיקון עיצוב או ניווט.
- **באנר עליון נקי:** בעמודים הפנימיים של השיר הראשון (`book-01/page-01.html` עד `book-01/page-07.html`) אין כפתורים בבאנר העליון ואין איורים.
- **שפה עיצובית:**
  - פונטים: `Frank Ruhl Libre` (כותרות ושירה) ו־`Heebo` (ממשק וביאורים).
  - פלטת צבעים:
    - קלף (רקע ראשי): `#f7f2e7`
    - כרטיס: `#fcf9f2`
    - סרגל צד: `#efe7d6`
    - דיו ראשי: `#231d18`
    - דיו משני: `#5a4d41`
    - טרקוטה (הדגשה): `#8b3a2b`
    - זהב: `#b08338` / `#f4dfb6`
    - זית: `#4a5d4e`
- **ניווט:**
  - תוכן העניינים הגלוי נמצא ב־`index.html` כקישורים סטטיים בלבד, ללא `fetch`.
  - הכפתור הצף (בצד ימין למטה) נטען מ־`assets/js/site-nav.js` כאשר נתוני תוכן העניינים מוטמעים ישירות בתוך הקובץ (ללא `fetch`).
  - בעדכון עמודים או שירים חדשים, יש לשמור על סנכרון מלא בין `index.html`, `assets/js/site-nav.js` ו־`data/toc.json`.
- **מנוע חיפוש מורפולוגי:**
  - כפתור החיפוש הצף (לצד כפתור תוכן העניינים) נטען דרך `assets/js/site-nav.js` וטוען עצלנית (ללא `fetch`) את `assets/js/hebrew-morph.js`, `assets/js/search-engine.js` ו־`assets/js/search-index.js`.
  - עמוד החיפוש המלא נמצא ב־`search.html` (אין תיבת חיפוש נפרדת בשער `index.html`).
  - **בכל שינוי תוכן** (שירה, ביאורים, כותרות, תגיות, מבואות, אודות, תיקוני ניקוד/כתיב, שינוי מבנה HTML או הוספת שיר/עמוד חדש), יש להריץ `python3 scripts/build_search_index.py` כדי לבנות מחדש את אינדקס החיפוש (`assets/js/search-index.js`) ולוודא תקינות (`node scripts/test_search.mjs`). פירוט מבנה בסיס הנתונים ב־`data/search-db-schema.md`.
- **מפתח השמות, מפתח המקומות ומפתח המונחים המיתולוגיים:**
  - קובצי המקור העריכתיים הם `data/characters.json` (דמויות), `data/places.json` (מקומות) ו־`data/terms.json` (מונחים מיתולוגיים והומריים): השמות מנוקדים וההסבר הקצר ללא ניקוד. במפתח השמות והמקומות ההפניות הן לטקסט השירה בלבד (`.verse-line`, ללא ביאורים וללא מבואות), ובמפתח המונחים המיתולוגיים ההפניות הן לביאורי העמוד (`.note-card`) ולטקסט השירה.
  - העמודים הסטטיים `names.html`, `places.html` ו־`terms.html` (וקובצי הנתונים `assets/js/names-data.js`, `assets/js/places-data.js`, `assets/js/terms-data.js`) נוצרים אוטומטית ע״י `python3 scripts/build_indexes.py` (אין לערוך אותם ידנית).
  - **חובת עדכון אחרי כל עדכון בשירים** (הוספת שיר חדש, הוספה או שינוי עמודים, תיקון ניקוד/איות בטקסט השירה או שינוי מספור שורות):
    1. מריצים `python3 scripts/build_indexes.py --discover` כדי לעדכן אוטומטית את כל ההפניות הקיימות ולאתר שמות, מקומות ומונחים חדשים שטרם הוגדרו.
    2. מוסיפים ל־`data/characters.json`, `data/places.json` ו־`data/terms.json` כל דמות, מקום או מונח מיתולוגי חדש (שם מנוקד + הסבר קצר ללא ניקוד; בשמות דו־משמעיים משתמשים ב־`pointedForms` או `excludePhrases` למניעת התאמות שווא).
    3. מריצים מחדש `python3 scripts/build_indexes.py` ומאמתים תקינות באמצעות `node scripts/test_indexes.mjs` (ובנוסף מריצים `python3 scripts/build_search_index.py` ו־`node scripts/test_search.mjs`).
  - קישורים למפתחות נמצאים בתפריט/תוכן העניינים בלבד (`assets/js/site-nav.js`, `data/toc.json`, ואזור תוכן העניינים ב־`index.html`), ולא בבאנרים העליונים.
- **מפת אתר, תגיות SEO ואימות Google:**
  - קובץ מפת האתר `sitemap.xml` נוצר אוטומטית ע״י `python3 scripts/build_sitemap.py` מתוך `data/toc.json` והיסטוריית `git`, וקובץ `robots.txt` מפנה אליו.
  - תגיות `meta description`, `canonical`, Open Graph, Twitter Card ונתונים מובנים (`JSON-LD`) מנוהלות אוטומטית ע״י `python3 scripts/build_seo_tags.py` (ועבור עמודי המפתחות ע״י `scripts/build_indexes.py`).
  - קובץ אימות Google Search Console בשורש המאגר (`googled31e83bf5bb8de1e.html`) חייב להישאר ללא שינוי ומוחרג אוטומטית מ־`sitemap.xml`.
  - בכל הוספת שיר, עמוד או עדכון ב־`data/toc.json`, יש להריץ גם `python3 scripts/build_seo_tags.py` וגם `python3 scripts/build_sitemap.py`.

