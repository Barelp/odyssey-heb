(function() {
  const scriptEl = document.currentScript || document.querySelector('script[src*="site-nav.js"]');
  const root = (scriptEl && scriptEl.getAttribute('data-root')) || '';

  const style = document.createElement('style');
  style.textContent = `
    .ody-fab {
      position: fixed;
      bottom: 20px;
      left: 20px;
      z-index: 950;
      background: #2b211a;
      color: #f4dfb6;
      border: 2px solid #b08338;
      border-radius: 999px;
      padding: 0.55rem 1.1rem;
      font-family: 'Heebo', sans-serif;
      font-size: 0.92rem;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 6px 18px rgba(0,0,0,0.28);
      transition: transform 0.15s ease, background 0.15s ease;
    }
    .ody-fab:hover { background: #3e2f24; transform: translateY(-2px); }
    .ody-drawer-backdrop {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(20, 16, 13, 0.55);
      z-index: 960;
    }
    .ody-drawer-backdrop.open { display: block; }
    .ody-drawer {
      position: fixed;
      top: 0;
      right: -340px;
      width: min(320px, 88vw);
      height: 100vh;
      background: #fcf9f2;
      border-left: 3px solid #b08338;
      box-shadow: -8px 0 24px rgba(0,0,0,0.22);
      z-index: 970;
      transition: right 0.25s ease;
      overflow-y: auto;
      padding: 1.25rem;
      direction: rtl;
      font-family: 'Heebo', sans-serif;
      color: #231d18;
    }
    .ody-drawer.open { right: 0; }
    .ody-drawer-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #d8ccb8;
      padding-bottom: 0.75rem;
      margin-bottom: 1rem;
    }
    .ody-drawer-head h3 {
      margin: 0;
      font-family: 'Frank Ruhl Libre', serif;
      font-size: 1.25rem;
      color: #8b3a2b;
    }
    .ody-drawer-close {
      background: transparent;
      border: 1px solid #d8ccb8;
      border-radius: 6px;
      padding: 0.2rem 0.6rem;
      cursor: pointer;
      font-size: 1rem;
      color: #231d18;
    }
    .ody-drawer a {
      display: block;
      text-decoration: none;
      color: #231d18;
      padding: 0.42rem 0.6rem;
      border-radius: 6px;
      font-size: 0.92rem;
    }
    .ody-drawer a:hover { background: #efe7d6; color: #8b3a2b; }
    .ody-drawer-section { margin-top: 1rem; }
    .ody-drawer-book {
      font-family: 'Frank Ruhl Libre', serif;
      font-weight: 700;
      color: #2b211a;
      background: #efe7d6;
      border-right: 3px solid #b08338;
      margin-top: 0.6rem;
    }
    .ody-drawer-pages { padding-right: 0.75rem; margin-top: 0.2rem; }
    .ody-drawer-pages a { font-size: 0.85rem; color: #5a4d41; }
  `;
  document.head.appendChild(style);

  const fab = document.createElement('button');
  fab.className = 'ody-fab';
  fab.type = 'button';
  fab.textContent = '☰ תוכן העניינים';

  const backdrop = document.createElement('div');
  backdrop.className = 'ody-drawer-backdrop';

  const drawer = document.createElement('aside');
  drawer.className = 'ody-drawer';
  drawer.innerHTML = `
    <div class="ody-drawer-head">
      <h3>ניווט מהיר באודיסאה</h3>
      <button class="ody-drawer-close" type="button" aria-label="סגור">✕</button>
    </div>
    <a href="${root}index.html"><strong>שער הספר (דף הבית)</strong></a>
    <a href="${root}intro.html">מבוא כללי לאודיסאה</a>
    <a href="${root}about.html">אודות המהדורה והתרגום</a>
    <div class="ody-drawer-section" id="odyTocContainer">טוען תוכן עניינים...</div>
  `;

  document.body.appendChild(fab);
  document.body.appendChild(backdrop);
  document.body.appendChild(drawer);

  const close = () => { drawer.classList.remove('open'); backdrop.classList.remove('open'); };
  fab.addEventListener('click', () => { drawer.classList.add('open'); backdrop.classList.add('open'); });
  backdrop.addEventListener('click', close);
  drawer.querySelector('.ody-drawer-close').addEventListener('click', close);

  fetch(root + 'data/toc.json')
    .then(r => r.json())
    .then(data => {
      const box = drawer.querySelector('#odyTocContainer');
      box.innerHTML = '';
      data.books.forEach(book => {
        const bLink = document.createElement('a');
        bLink.className = 'ody-drawer-book';
        bLink.href = root + book.intro;
        bLink.textContent = book.title + ' — מבוא';
        box.appendChild(bLink);

        const pWrap = document.createElement('div');
        pWrap.className = 'ody-drawer-pages';
        book.pages.forEach(pg => {
          const pl = document.createElement('a');
          pl.href = root + pg.path;
          pl.textContent = `עמוד ${pg.num}: ${pg.title}`;
          pWrap.appendChild(pl);
        });
        box.appendChild(pWrap);
      });
    })
    .catch(() => {
      drawer.querySelector('#odyTocContainer').textContent = 'לא ניתן לטעון את תוכן העניינים מקומית.';
    });
})();
