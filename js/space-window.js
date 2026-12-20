/* Home — app pages. An app's dock icon (or its widget on a phone) opens its presentation page full size under the menu
   bar, inside this window: intent.html, mono.html, sileo.html. Old links (space.html#mono, space.html#privacy …) open
   the new pages. Support scrolls to the page's own Support section.
   Each page is an iframe in `.space-hosts`, kept loaded once opened. Only one page is shown at a time: opening another one
   swaps the page inside the same view. While a page is open the menu bar is its header: Close and Support. */
(function () {
  const hosts = document.getElementById('space-hosts');
  if (!hosts) return;
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const APPS = ['mono', 'intent', 'sileo'];
  const pages = new Map();
  let current = null;
    let hideT = 0;

  /* intent.html, mono.html#privacy, space.html#sileo, support.html#intent … → which page, and the hash to route to. */
  const PAGE = (app, hash) => ({ key: app, src: `${app}.html`, app, hash: hash || null });
  function resolve(href) {
    const url = new URL(href, window.location.href);
    const hash = url.hash;
    const file = url.pathname.split('/').pop();
    if (file === 'support.html') {
      const app = APPS.includes(hash.slice(1)) ? hash.slice(1) : (current && current.app) || 'mono';
      return { key: 'support', src: 'support.html', app, hash: '#' + app };
    }
    const named = APPS.find((app) => file === `${app}.html`);
    if (named) return PAGE(named, hash);
    /* The old Space page: each app has its own presentation page now. */
    const OLD = {
      '#mono': ['mono'], '#privacy': ['mono', '#privacy'], '#mono-support': ['mono', '#support'],
      '#intent': ['intent'], '#intent-privacy': ['intent', '#privacy'],
      '#sileo': ['sileo'], '#sileo-support': ['sileo', '#support'],
    };
    const [app, h] = OLD[hash] || ['mono'];
    return PAGE(app, h);
  }

  function makePage(key, src) {
    const host = document.createElement('div');
    host.className = 'space-host';
    host.hidden = true;
    const frame = document.createElement('iframe');
    frame.className = 'space-frame';
    frame.tabIndex = -1;
    frame.src = src;
    frame.title = { intent: 'Intent', mono: 'Mono', sileo: 'Sileo', support: 'Support' }[key] || 'Page';
    host.append(frame);
    hosts.append(host);
    return { key, host, frame, ready: false, pending: null, app: null, route: null };
  }

  function getPage(key, src, app) {
    let p = pages.get(key);
    if (p) return p;
    p = makePage(key, key === 'support' ? `${src}#${app}` : src);
    pages.set(key, p);
    return p;
  }

  const send = (p, msg) => {
    if (p && p.ready && p.frame.contentWindow) p.frame.contentWindow.postMessage({ space: true, ...msg }, '*');
  };

  /* ---- the menu bar as the open page's header ---- */
  const menubar = document.querySelector('.menubar');
  const siteGroup = document.getElementById('menubar-site');
  const appGroup = document.getElementById('menubar-app');
  const supportBtn = document.getElementById('menubar-support');
  const statusEl = document.getElementById('menubar-status');
  /* On the right while a page is open: where the app is, a link when it's out. Intent has its App Store button in the page itself. */
  const STATUS = { mono: 'App Store', sileo: 'In design' };
  const STORE = { mono: 'https://apps.apple.com/pl/app/monospend-expense-tracker/id6822778025' };

  function setBar(p) {
    if (!menubar || !appGroup) return;
    if (!p) {
      menubar.classList.remove('is-app');
      if (statusEl) statusEl.hidden = true;
      appGroup.inert = true;
      siteGroup.inert = false;
      return;
    }
    document.querySelectorAll('.menu.is-open > .menu-trigger').forEach((t) => t.click());
    siteGroup.inert = true;
    appGroup.inert = false;
    menubar.classList.add('is-app');
    supportBtn.classList.toggle('nav-current', p.key === 'support');
    if (statusEl) {
      statusEl.textContent = STATUS[p.app] || '';
      statusEl.hidden = !STATUS[p.app];
      statusEl.classList.toggle('is-design', p.app === 'sileo');
      if (STORE[p.app]) statusEl.href = STORE[p.app]; else statusEl.removeAttribute('href');
    }
  }

  if (supportBtn) supportBtn.addEventListener('click', () => {
    if (!current) return;
    /* Every app page has its own Support section: the page scrolls there. */
    if (current.key !== 'support') send(current, { type: 'support' });
  });
  const closeBtn = document.getElementById('menubar-close');
  if (closeBtn) closeBtn.addEventListener('click', () => close());

  function markDock() {
    document.querySelectorAll('.dock-app').forEach((b) => b.classList.toggle('is-running', !!current && current.app === b.dataset.app));
  }

  function open(href) {
    const r = resolve(href);
    const p = getPage(r.key, r.src, r.app);
    p.app = r.app;
    if (!p.ready) { p.pending = r; return; }
    show(p, r);
  }

  function show(p, r) {
    clearTimeout(hideT);
    const route = r.hash || p.route;
    p.route = null;
    if (route) send(p, { type: 'route', hash: route });
    send(p, { type: 'theme', theme: root.getAttribute('data-theme') || 'light' });

    const prev = current;
    current = p;
    if (prev && prev !== p) {
      send(prev, { type: 'visible', on: false });
      prev.host.classList.remove('is-open');
      prev.host.classList.add('is-leaving');
      setTimeout(() => {
        if (current !== prev) { prev.host.hidden = true; prev.host.classList.remove('is-leaving'); }
      }, reduceMotion ? 0 : 420);
    }
    p.host.hidden = false;
    p.host.classList.remove('is-leaving', 'is-closing');
    p.host.style.zIndex = '2';
    if (prev && prev !== p) prev.host.style.zIndex = '1';
    void p.host.offsetWidth;
    p.host.classList.add('is-open');
    root.classList.add('space-open');
    send(p, { type: 'visible', on: true });
    setBar(p);
    markDock();
    p.frame.focus();
  }

  function close() {
    if (!current) return;
    const p = current;
    current = null;
    send(p, { type: 'visible', on: false });
    root.classList.remove('space-open');
    setBar(null);
    markDock();
    p.host.classList.remove('is-open');
    p.host.classList.add('is-closing');
    hideT = setTimeout(() => {
      p.host.hidden = true;
      p.host.classList.remove('is-closing');
    }, reduceMotion ? 0 : 520);
  }

  /* ---- messages from the pages ---- */
  window.addEventListener('message', (e) => {
    const msg = e.data;
    if (!msg || !msg.space) return;
    const p = [...pages.values()].find((x) => x.frame.contentWindow === e.source);
    if (!p) return;
    if (msg.type === 'ready') {
      p.ready = true;
      if (p.pending) { const r = p.pending; p.pending = null; show(p, r); }
    }
    if (msg.type === 'close' && p === current) close();
    if (msg.type === 'open' && msg.href) {
      if (msg.href === 'index.html') close();
      else open(msg.href);
    }
  });

  /* ---- an app's dock icon (or its Home Screen widget on a phone) opens its page ---- */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.dock-app, [data-open-app]');
    if (!btn) return;
    open(`${btn.dataset.app || btn.dataset.openApp}.html`);
  });

  /* ---- links to an app's page or Support open in the view ---- */
  document.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const a = e.target.closest('a[href^="space.html"], a[href^="support.html"], a[href^="intent.html"], a[href^="mono.html"], a[href^="sileo.html"]');
    if (!a) return;
    e.preventDefault();
    open(a.getAttribute('href'));
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && current && !document.querySelector('.menu-trigger[aria-expanded="true"]')) close();
  });

  document.addEventListener('themechange', (e) => pages.forEach((p) => send(p, { type: 'theme', theme: e.detail })));

  /* ---- a direct link (intent.html, support.html#mono, space.html#privacy …) arrives as index.html?open=…: open that page ---- */
  const opening = new URLSearchParams(window.location.search).get('open');
  if (opening && /^(space|support|intent|mono|sileo)\.html(#[\w-]+)?$/.test(opening)) {
    history.replaceState(null, '', 'index.html');
    open(opening);
  }

  /* ---- warm up after the home page has loaded: the pages load in the background, so they open at once ---- */
  window.addEventListener('load', () => setTimeout(() => {
    ['intent', 'mono'].forEach((app) => { if (!pages.has(app)) pages.set(app, makePage(app, `${app}.html`)); });
  }, 1200));
})();
