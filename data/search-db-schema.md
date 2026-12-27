# מבנה בסיס הנתונים לחיפוש (`assets/js/search-index.js`)

מכיוון שהאתר סטטי ב־GitHub Pages (ללא שרת וללא `fetch`), בסיס הנתונים של מנוע החיפוש נשמר כמאגר מסמכים ואינדקס הפוך מנורמל בקובץ [`assets/js/search-index.js`](../assets/js/search-index.js) (נטען עצלנית דרך `<script>` רק בעת פתיחת חיפוש).

הקובץ נוצר אוטומטית על ידי [`scripts/build_search_index.py`](../scripts/build_search_index.py) מתוך:
- [`data/toc.json`](toc.json) + סריקה אוטומטית של כל תיקיות `book-XX/`
- כל עמודי הקריאה (`book-XX/page-YY.html`), מבואי השירים (`book-XX/index.html`), [`intro.html`](../intro.html) ו־[`about.html`](../about.html)
- המילון המורפולוגי והתעתיקים ב־[`scripts/hebrew_morph_data.json`](../scripts/hebrew_morph_data.json)

---

## טבלאות ומבנה הנתונים (`window.__ODY_SEARCH_DB__`)

| שדה / טבלה | מבנה | תיאור |
| :--- | :--- | :--- |
| `v` | `number` | גרסת הסכימה (`1`) |
| `generatedAt` | `string` (ISO-8601) | מועד הבנייה האחרון של האינדקס |
| `stats` | `object` | מונים (`books`, `pages`, `units`, `poemLines`, `notes`, `intros`, `exactKeys`, `morphKeys`, `skelKeys`) |
| `books` | `Array<{num, slug, title, short}>` | טבלת השירים הקיימים באתר (למסנן השירים ולתצוגה) |
| `pages` | `Array<[path, bookNum, pageNum, title]>` | טבלת עמודים מנורמלת; המזהה `pageId` הוא האינדקס במערך (`bookNum=0` למבוא כללי/אודות, `pageNum=0` למבוא שיר) |
| `speakers` | `Array<string>` | טבלת כותרות דוברים וקטעי שירה ללא כפילויות (`speakerIdx`) |
| `units` | `Array<tuple>` | טבלת יחידות התוכן ב**סדר כרונולוגי ביצירה** (`unitId` = אינדקס במערך) |
| `avgLen` | `Record<"0"\|"1"\|"2", number>` | אורך ממוצע בטוקנים לכל סוג יחידה (עבור נוסחת BM25) |
| `unitLens` | `Array<number>` | מספר הטוקנים בכל `unitId` (עבור BM25) |
| `morph` | `{sw: string[], g: string[][]}` | מילות קישור רכות וקבוצות שקילות (למות עבריות + תעתיקים יווניים) לשימוש זהה בצד הלקוח |
| `inv` | `{e, m, s}` | אינדקס הפוך תלת־שכבתי (ערכים: מערכי `unitId` ממוינים בדחיסת הפרשים — Delta Encoding) |

### מבנה רשומה בטבלת `units` לפי סוג יחידה (`type`)
- **`type = 0` — שורת שירה (`.verse-line`):**
  `[pageId, 0, lineNum, speakerIdx, pointedText]`
- **`type = 1` — ביאור (`.note-card`):**
  `[pageId, 1, noteId, noteTag, noteTitle, pointedBody]`
- **`type = 2` — פסקת מבוא / אודות:**
  `[pageId, 2, secIdx, secHeading, pointedText]`

### שכבות האינדקס ההפוך (`inv`)
1. **`inv.e` (Exact — משקל מרבי):** צורות מנורמלות מדויקות (ללא ניקוד, מקף עברי `־` כמפריד מילים, מנצפ״ך מנורמל).
2. **`inv.m` (Morphological — משקל גבוה):** הרחבות כתיב מלא מבוססות ניקוד (קובוץ/חולם חסר/חיריק), התאמת א׳ נחה פנימית (עם/בלי א׳ נחה, כגון `אומיוס`/`אומאיוס`, `איסמרוס`/`איסמארוס`, `טלמכוס`/`טלמאכוס`), פירוק תחיליות `מש״ה וכל״ב`, פירוק סיומות נטייה ושייכות, ומזהי קבוצות למה/תעתיק (`~G0`, `~G1`, ...).
3. **`inv.s` (Skeleton — משקל משלים):** שלד עיצורי (הסרת `ו`/`י` פנימיות למילים בנות 3+ עיצורים, וכן בשילוב א׳ נחה מאומתת) לגישור על פערים בכתיב מלא/חסר.

---

## הוספת שירים ועמודים חדשים בעתיד (שירים 9–24)

1. הוסיפו את קובצי ה־HTML החדשים תחת `book-09/` וכו׳, ועדכנו את [`data/toc.json`](toc.json), [`index.html`](../index.html) ו־[`assets/js/site-nav.js`](../assets/js/site-nav.js) כרגיל.
2. (אופציונלי) אם הופיעו דמויות או תעתיקים חדשים (למשל משיר 9 ואילך), ניתן להוסיף אותם ל־[`scripts/hebrew_morph_data.json`](../scripts/hebrew_morph_data.json).
3. הריצו פקודה אחת משורש הפרויקט:
   ```bash
   python3 scripts/build_search_index.py
   ```
   הסקריפט סורק אוטומטית את כל השירים והעמודים הקיימים ומעדכן את [`assets/js/search-index.js`](../assets/js/search-index.js) תוך שניות.
