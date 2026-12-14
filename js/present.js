/* Shared by the Mono and Sileo presentation pages (mono.html, sileo.html), loaded before the page's own script.
   - Reveals the sections as they come into view.
   - Close, Escape, links to the other pages, and in-page links (#support, #privacy).
   - Embedded in the home page (an iframe) it talks to js/space-window.js: ready, close, open (links), visible, theme,
     support (the menu bar's Support scrolls to this page's Support section), route (a hash to show).
   The page's script registers what to do when the page is shown or hidden: pg.onShow(fn). */
window.pg = (function () {
    const root = document.documentElement;
    const embedded = root.classList.contains('is-embed');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tell = (msg) => window.parent.postMessage({ space: true, ...msg }, '*');
    const showHooks = [];
    const routeHooks = [];
    const pg = {
        root,
        embedded,
        reduceMotion,
        shown: !embedded,
        $: (s, r = document) => r.querySelector(s),
        $$: (s, r = document) => Array.from(r.querySelectorAll(s)),
        clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
        barH: () => { const bar = document.querySelector('.pg-bar'); return bar && bar.offsetParent !== null ? bar.offsetHeight : 0; },
        viewH: () => window.innerHeight - pg.barH(),
        onShow: (fn) => showHooks.push(fn),
        onRoute: (fn) => routeHooks.push(fn),
        showSection,
    };

    /* ---- reveal ---- */
    if (!reduceMotion && 'IntersectionObserver' in window) {
        root.classList.add('pg-reveal');
        const io = new IntersectionObserver((entries) => entries.forEach((en) => {
            if (!en.isIntersecting) return;
            en.target.classList.add('is-in');
            io.unobserve(en.target);
        }), { threshold: 0.12 });
        document.querySelectorAll('.pg-block').forEach((block) => {
            block.querySelectorAll('.rv').forEach((n, i) => { n.style.setProperty('--i', Math.min(i, 6)); io.observe(n); });
        });
    }

    /* ---- in-page sections: Support (also the menu bar's Support) and the Privacy Policy ---- */
    function showSection(id, smooth = true) {
        const sec = document.getElementById(id);
        if (!sec) return;
        sec.querySelectorAll('.rv').forEach((n) => n.classList.add('is-in'));
        const top = () => sec.getBoundingClientRect().top + window.scrollY - pg.barH() - 24;
        window.scrollTo({ top: top(), behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
        /* Late layout (videos, fonts) can move the section: land on it once the scroll has settled. */
        setTimeout(() => { if (Math.abs(sec.getBoundingClientRect().top - pg.barH() - 24) > 40) window.scrollTo({ top: top() }); }, smooth ? 1200 : 300);
    }

    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="#"]');
        if (!a || a.getAttribute('href').length < 2) return;
        e.preventDefault();
        showSection(a.getAttribute('href').slice(1));
    });

    /* ---- page chrome ---- */
    const closeBtn = document.querySelector('[data-close]');
    if (closeBtn) closeBtn.addEventListener('click', () => {
        if (embedded) tell({ type: 'close' });
        else window.location.href = 'index.html';
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && embedded) tell({ type: 'close' });
    });

    /* Links to the other pages open in the home page's view, not inside this one. */
    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="space.html"], a[href^="support.html"], a[href^="intent.html"], a[href^="mono.html"], a[href^="sileo.html"], a[href="index.html"]');
        if (!a || !embedded) return;
        e.preventDefault();
        tell({ type: 'open', href: a.getAttribute('href') });
    }, true);

    function setShown(on) {
        if (on === pg.shown) return;
        pg.shown = on;
        showHooks.forEach((fn) => fn(on));
    }

    window.addEventListener('message', (e) => {
        const msg = e.data;
        if (!msg || !msg.space || e.source !== window.parent) return;
        if (msg.type === 'visible') setShown(!!msg.on);
        if (msg.type === 'support') showSection('support');
        if (msg.type === 'route') {
            if (msg.hash === '#support' || msg.hash === '#privacy') { showSection(msg.hash.slice(1), false); return; }
            window.scrollTo(0, 0);
            routeHooks.forEach((fn) => fn());
        }
        if (msg.type === 'theme' && msg.theme !== root.getAttribute('data-theme')) root.setAttribute('data-theme', msg.theme);
    });

    /* Opened on its own with #support or #privacy. */
    window.addEventListener('load', () => {
        if (!embedded && (location.hash === '#support' || location.hash === '#privacy')) setTimeout(() => showSection(location.hash.slice(1), false), 80);
    });

    /* The page's own script runs next; then the home page is told the page is ready. */
    setTimeout(() => { if (embedded) tell({ type: 'ready' }); }, 0);
    return pg;
})();
