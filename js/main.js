// Simple structure: one-screen squeeze grid + right glide-in menu + work page.
// Content: /data/works.json (edit in /admin).
(() => {
  const $ = (s) => document.querySelector(s);
  const isTouch = matchMedia('(hover: none)').matches;
  const media = (src) => /\.(mp4|webm|mov)$/i.test(src)
    ? `<video src="${src}" muted loop playsinline preload="metadata"></video>`
    : `<img src="${src}" alt="" loading="lazy">`;
  let works = [], cats = [], focusWork = () => {};
  // pastel fill + dark text of the same hue, per category
  const PAL = {fashion: ['#FBEAF0', '#72243E'], portrait: ['#F1EFE8', '#444441'], interaction: ['#EEEDFE', '#3C3489'], motion: ['#FAECE7', '#712B13'], graphic: ['#E6F1FB', '#0C447C'], brand: ['#E1F5EE', '#085041'], ui: ['#F6EFD9', '#1A2148']};
  const EXTRA = [['#EAF3DE', '#27500A'], ['#FAEEDA', '#633806'], ['#E1F5EE', '#085041']];
  const pal = (id) => PAL[id] || EXTRA[Math.abs([...id].reduce((a, c) => a + c.charCodeAt(0), 0)) % EXTRA.length];
  const catZh = (id) => (cats.find((c) => c.id === id) || {}).nameZh || id;
  const catEn = (id) => (cats.find((c) => c.id === id) || {}).name || id;

  /* book mode (book.html): every tile is a figure plate from an anatomy book.
     Each load picks at random between a figure, a figure with its caption set beside it, or text only. */
  const BOOK = document.body.classList.contains('book');
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const esc = (x) => String(x || '').replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  function lens(src, [x, y], cls) {
    return `<i class="spot" style="left:${x}%;top:${y}%"></i>` +
      `<div class="lens ${cls}"><img src="${src}" alt="" style="--x:${x}%;--y:${y}%"></div>`;
  }
  function plate(w) {
    const demo = /\/images\/demo\//.test(w.cover || '');
    const text = w.note || w.description || '';
    const mode = Math.random() < (demo ? 0.3 : 0.12) && text ? 'text' : pick(['fig', 'fig', 'cap']);
    const head = `<div class="txt"><b>${catZh(w.category)}</b><span>${esc(w.title)}${w.year ? ' · ' + w.year : ''}</span></div>`;
    if (mode === 'text')
      return {cls: 'p-text', html: `<div class="body"><div class="note"><small>${esc(catEn(w.category))}</small><p>${esc(text)}</p></div></div>` + head};
    const side = pick(['left', 'right']), tilt = rnd(-6, 6).toFixed(1);
    let fig;
    if (w.screens && w.screens.length) {            // UI work: phones at different angles + mascot
      const [a, b] = w.screens;
      fig = `<div class="phones">` +
        (b ? `<div class="phone back" style="--r:${(+tilt + 9).toFixed(1)}deg"><img src="${b}" alt=""></div>` : '') +
        `<div class="phone" style="--r:${tilt}deg"><img src="${a}" alt="">${lens(a, w.lens || [50, 30], 'l-phone')}</div>` +
        (w.cutout ? `<img class="buddy" src="${w.cutout}" alt="">` : '') + `</div>`;
    } else if (w.views && w.views.length) {         // logo: main mark + the same mark seen as construction / mono / reverse
      const main = w.cutout || w.cover;
      fig = `<div class="views">` +
        `<div class="mainv" style="--r:${tilt}deg"><img src="${main}" alt="">${lens(main, w.lens || [50, 50], 'l-logo')}</div>` +
        w.views.slice(0, 3).map((v, i) => `<img class="v v${i}" src="${v}" alt="" style="--r:${rnd(-14, 14).toFixed(1)}deg">`).join('') + `</div>`;
    } else {                                         // photo: a mounted print with a magnified detail
      const src = w.tileImage || w.cover;
      if (w.pairs && w.pairs.length) {
        const p = w.pairs[0];
        fig = `<div class="print ba-tile" style="--r:${tilt}deg"><img src="${p.after}" alt=""><img class="ba-before" src="${p.before}" alt=""><i class="ba-bar"></i></div>`;
      } else
      fig = `<div class="print" style="--r:${tilt}deg"><img src="${src}" alt="">${Math.random() < 0.6 ? lens(src, [rnd(35, 65), rnd(25, 55)].map(Math.round), 'l-print') : ''}</div>`;
    }
    const cap = mode === 'cap' && text ? `<p class="cap">${esc(text)}</p>` : '';
    return {cls: `p-fig ${cap ? 'has-cap cap-' + side : ''}`, html: `<div class="body"><div class="fig">${fig}</div>${cap}</div>` + head};
  }

  const portrait = matchMedia('(orientation: portrait)');
  // desktop: same rows as the demo (3, 4, 2, 3 …)
  function desktopRows(n) {
    const pat = [3, 4, 2, 3], out = []; let k = 0, p = 0;
    while (k < n) { let c = pat[p++ % pat.length]; if (n - k - c === 1) c++; c = Math.min(c, n - k); out.push(c); k += c; }
    return out;
  }
  // phone: at most 3 tiles across and 4 rows down; counts spread at random
  function phoneRows(n) {
    n = Math.min(n, 12);
    const r = Math.min(4, Math.max(1, Math.ceil(n / 2.5)));
    const out = Array(r).fill(Math.floor(n / r));
    let rest = n - out.reduce((a, b) => a + b, 0);
    while (rest > 0) { const i = Math.floor(Math.random() * r); if (out[i] < 3) { out[i]++; rest--; } }
    return out;
  }

  /* grid: rows of random-sized tiles; the focused tile grows, the rest squeeze */
  function buildGrid() {
    const grid = $('#grid'), list = works.slice().sort(() => Math.random() - 0.5);
    // both layouts show at most 12 tiles
    // real works always come first so they are never pushed off screen by demo placeholders
    const isDemo = (w) => /\/images\/demo\//.test(w.cover || '');
    list.sort((a, b) => isDemo(a) - isDemo(b));
    const real = list.filter((w) => !isDemo(w)).sort(() => Math.random() - 0.5);
    list.splice(0, real.length, ...real);
    grid.innerHTML = '';
    const rows = [], tiles = [];
    const counts = portrait.matches ? phoneRows(list.length) : desktopRows(Math.min(list.length, 12));
    let k = 0;
    for (const n of counts) {
      const r = document.createElement('div'); r.className = 'row';
      r.base = 0.8 + Math.random() * 0.6; r.style.flexGrow = r.base; grid.appendChild(r); rows.push(r);
      list.slice(k, k + n).forEach((w) => {
        const t = document.createElement('div'); t.className = 'tile';
        t.base = 0.7 + Math.random() * 1.1; t.style.flexGrow = t.base; t.row = r; t.work = w;
        const [bg, fg] = pal(w.category);
        t.style.background = '#FFFFFF'; t.style.color = fg;
        if (BOOK) {
          const p = plate(w); t.className += ' ' + p.cls; t.innerHTML = p.html;
        } else {
          // preview: a cut-out (transparent PNG / SVG) floats on white in its own shape; a photo fills the tile
          const cut = w.cutout || (/\.svg$/i.test(w.cover || '') ? w.cover : '');
          const pic = cut || w.tileImage || w.cover;
          if (pic && !cut) t.classList.add('has-photo');
          if (w.pairs && w.pairs.length) {
            const p = w.pairs[0]; t.classList.add('has-photo', 'ba-tile');
            t.innerHTML = `<img class="pic" src="${p.after}" alt=""><img class="pic ba-before" src="${p.before}" alt=""><i class="ba-bar"></i>` +
              `<div class="txt"><b>${catZh(w.category)}</b><span>${w.title}${w.year ? ' · ' + w.year : ''}</span></div>`;
          } else
          t.innerHTML = (pic ? `<img class="${cut ? 'cut' : 'pic'}" src="${pic}" alt="" loading="lazy">` : '') +
            `<div class="txt"><b>${catZh(w.category)}</b><span>${w.title}${w.year ? ' · ' + w.year : ''}</span></div>`;
        }
        t.onpointerenter = (e) => e.pointerType === 'mouse' && focus(t);
        t.onclick = () => (isTouch && !t.classList.contains('on') ? focus(t) : openWork(w));
        r.appendChild(t); tiles.push(t);
      });
      k += n;
    }
    function focus(f) {
      tiles.forEach((t) => {
        t.classList.toggle('on', t === f);
        t.style.flexGrow = !f ? t.base : t === f ? t.base * 4 : t.row === f.row ? t.base * 0.6 : t.base;
      });
      rows.forEach((r) => (r.style.flexGrow = !f ? r.base : r === f.row ? r.base * 3.2 : r.base * 0.55));
      if (BOOK) {
        $('#pageTitle').textContent = f ? f.work.title : '設計解剖 Design Anatomy';
        $('#pageCap').textContent = f ? `From ${catEn(f.work.category)} · ${catZh(f.work.category)}` : 'From every discipline · 所有範疇';
      }
    }
    grid.onpointerleave = (e) => e.pointerType === 'mouse' && focus(null);
    focusWork = (w) => focus(tiles.find((t) => t.work === w) || null);
  }

  /* right-side menu */
  const menu = $('#menu'), shade = $('#shade'), burger = $('#burger');
  function toggleMenu(open = !menu.classList.contains('open')) {
    [menu, shade, burger].forEach((e) => e.classList.toggle(e === burger ? 'on' : 'open', open));
    burger.setAttribute('aria-expanded', open); menu.setAttribute('aria-hidden', !open);
    if (!open) focusWork(null);
  }
  function buildMenu() {
    $('#menuList').innerHTML = works.map((w, i) =>
      `<div class="item" data-i="${i}" style="transition-delay:${Math.min(i, 10) * 45}ms"><span>${w.title}</span><small>${w.year || ''}</small></div>`).join('');
  }
  burger.onclick = () => toggleMenu();
  $('#shuffle').onclick = () => buildGrid();
  portrait.addEventListener('change', () => buildGrid());
  shade.onclick = () => toggleMenu(false);
  $('#menuList').onclick = (e) => { const it = e.target.closest('.item'); if (it) { toggleMenu(false); setTimeout(() => openWork(works[it.dataset.i]), 250); } };
  $('#menuList').onpointerover = (e) => { const it = e.target.closest('.item'); if (it) focusWork(works[it.dataset.i]); };

  /* work page */
  const ov = $('#overlay');
  /* Before / after slider (Photo Retouch).
     Drag sideways anywhere on the photo (mouse or finger); vertical swipes still scroll the page.
     Arrow keys move it 5% when focused. */
  function baHTML(p, alt) {
    return `<figure class="ba-item"><div class="ba" role="slider" tabindex="0" aria-label="Before / after" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" style="--p:50%">` +
      `<img class="ba-after" src="${p.after}" alt="${alt} after" loading="lazy">` +
      `<img class="ba-before" src="${p.before}" alt="${alt} before" loading="lazy">` +
      `<span class="ba-tag l">Before</span><span class="ba-tag r">After</span><i class="ba-bar"><b></b></i></div>` +
      (p.note ? `<figcaption>${p.note}</figcaption>` : '') + `</figure>`;
  }
  function initBA(el) {
    const set = (v) => { v = Math.max(0, Math.min(100, v)); el.style.setProperty('--p', v + '%'); el.setAttribute('aria-valuenow', Math.round(v)); };
    const at = (e) => { const r = el.getBoundingClientRect(); set(((e.clientX - r.left) / r.width) * 100); };
    let drag = false;
    el.addEventListener('pointerdown', (e) => { drag = true; el.setPointerCapture(e.pointerId); el.classList.add('drag'); at(e); });
    el.addEventListener('pointermove', (e) => { if (drag) at(e); });
    const end = () => { drag = false; el.classList.remove('drag'); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', (e) => {
      const v = parseFloat(el.style.getPropertyValue('--p'));
      if (e.key === 'ArrowLeft') { set(v - 5); e.preventDefault(); }
      if (e.key === 'ArrowRight') { set(v + 5); e.preventDefault(); }
    });
  }

  function openWork(w) {
    $('#overlayInner').innerHTML = `<h2>${w.title}</h2><p>${[catZh(w.category), w.year, w.role].filter(Boolean).join(' · ')}<br>${w.description || ''}</p>` +
      (w.pairs && w.pairs.length ? '<div class="ba-list">' + w.pairs.map((p) => baHTML(p, w.title)).join('') + '</div>' : '') +
      ((w.images && w.images.length) || !(w.pairs && w.pairs.length) ?
        '<div class="gal' + (w.stack ? ' stack' : '') + '">' + (w.images && w.images.length ? w.images : [w.cover]).map((s) => `<img src="${s}" alt="${w.title}" loading="lazy">`).join('') + '</div>' : '');
    $('#overlayInner').querySelectorAll('.ba').forEach(initBA);
    ov.classList.add('open'); ov.scrollTop = 0;
  }
  const closeWork = () => ov.classList.remove('open');
  $('#closeBtn').onclick = closeWork;
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeWork(); toggleMenu(false); } });

  Promise.all([fetch('/data/site.json').then((r) => r.json()), fetch('/data/works.json').then((r) => r.json())]).then(([site, data]) => {
    $('#navName').textContent = site.name || 'Portfolio';
    document.title = site.name || 'Portfolio';
    works = data.works || []; cats = data.categories || [];
    buildGrid(); buildMenu();
  });
})();
