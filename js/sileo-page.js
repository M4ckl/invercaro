/* Sileo presentation page (sileo.html). Needs js/present.js first.
   - Hero → story: the Sileo video fills the screen; scrolling on, it fades back to 0.1 (--t: 0 → 1) and a soft light
     starts to breathe. Then one sentence per screen: its words come out of a blur one by one. The dots on the right
     name the moment you're in and take you to it.
   - Design: the two screens lean a little towards the cursor.
   - Try one now: a sphere of points to press and hold. It opens for 4 s and settles for 6 s while held; a full
     breath counts as a small win, as in the app. */
(function () {
    const { root, $, $$, clamp, reduceMotion } = window.pg;
    const story = $('#si-story');
    const stopsEl = $('#si-stops');
    const nav = $('#si-nav');
    const scenes = $$('.si-scene');
    const bgVideo = $('#pg-bg-video');

    /* ---- build: a stop for the hero and one per sentence; words wrapped for the blur-in; the dots ---- */
    for (let i = 0; i <= scenes.length; i++) stopsEl.insertAdjacentHTML('beforeend', '<div class="si-stop"></div>');
    scenes.forEach((sc, i) => {
        const line = $('.si-line', sc);
        const words = line.textContent.trim().split(/\s+/);
        line.innerHTML = words.map((w, k) => `<span style="--i:${k}">${w}</span>`).join(' ');
        sc.style.setProperty('--n', words.length);
        const b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = `<span>${sc.dataset.label}</span><i></i>`;
        b.setAttribute('aria-label', sc.dataset.label);
        b.addEventListener('click', () => goTo(i));
        nav.append(b);
    });
    const dots = $$('button', nav);

    const stopH = () => $('.si-stop', stopsEl).offsetHeight || window.innerHeight;
    const storyTop = () => story.getBoundingClientRect().top + window.scrollY - window.pg.barH();

    let cur = -2;
    let bgPaused = false;

    function onScroll() {
        const h = stopH();
        const y = window.scrollY - storyTop();
        const s = y / h;
        root.style.setProperty('--t', clamp(s, 0, 1).toFixed(4));
        const i = s < 0.5 ? -1 : Math.min(scenes.length - 1, Math.floor(s - 0.5));
        if (i !== cur) {
            cur = i;
            scenes.forEach((sc, k) => sc.classList.toggle('is-on', k === i));
            dots.forEach((d, k) => d.setAttribute('aria-current', String(k === Math.max(0, i))));
        }
        const past = y > h * 1.2;
        if (past !== bgPaused) {
            bgPaused = past;
            if (past || !window.pg.shown || reduceMotion) bgVideo.pause();
            else bgVideo.play().catch(() => {});
        }
    }

    function goTo(i) {
        window.scrollTo({ top: storyTop() + (i + 1) * stopH(), behavior: reduceMotion ? 'auto' : 'smooth' });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    /* ---- the two screens lean towards the cursor ---- */
    const phones = $$('.si-phone');
    if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
        const area = $('#si-phones');
        area.addEventListener('pointermove', (e) => {
            phones.forEach((p) => {
                const r = p.getBoundingClientRect();
                const x = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
                const y = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
                p.style.setProperty('--ry', `${(x * 18).toFixed(2)}deg`);
                p.style.setProperty('--rx', `${(-y * 10).toFixed(2)}deg`);
            });
        });
        area.addEventListener('pointerleave', () => phones.forEach((p) => { p.style.removeProperty('--ry'); p.style.removeProperty('--rx'); }));
    }

    /* ---- try one now: a sphere of points. Idle it breathes slowly and turns; it leans towards the cursor.
       Press and hold: it opens for 4 s (breathe in) and settles for 6 s (breathe out), the points shimmer while you
       hold, and a full breath counts as a small win. Let go and the points scatter a little, then gather again. ---- */
    const orb = $('#si-orb');
    const canvas = $('.si-orb-canvas', orb);
    const ctx = canvas.getContext('2d');
    const label = $('.si-orb-label', orb);
    const time = $('.si-orb-time', orb);
    const wins = $('#si-wins');
    const winsOut = $('b', wins);
    const IN = 4000;
    const OUT = 6000;
    const N = window.innerWidth < 700 ? 700 : 1100;

    // Points spread evenly over a sphere (a Fibonacci lattice), each with its own little drift.
    const PTS = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
        const y = 1 - (i / (N - 1)) * 2;
        const r = Math.sqrt(1 - y * y);
        const th = golden * i;
        PTS.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r, ph: Math.random() * Math.PI * 2, sp: 0.6 + Math.random() * 0.8 });
    }

    // The size the sphere eases to: idle breathing, or the breath you're holding.
    let size = 0.8;
    let ease = null; // { from, to, t0, dur }
    let holding = false;
    let shimmer = 0;
    let scatter = 0;
    let yaw = 0;
    let lean = { x: 0, y: 0, sx: 0, sy: 0 };
    let last = 0;
    let raf = 0;
    let onScreen = false;
    let W = 0;
    let H = 0;
    let dpr = 1;

    const easeInOut = (k) => 0.5 - Math.cos(Math.PI * k) / 2;

    function goSize(to, dur) {
        ease = { from: size, to, t0: performance.now(), dur };
    }

    function resize() {
        const r = canvas.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = r.width;
        H = r.height;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
    }

    function accent() {
        return root.getAttribute('data-theme') === 'dark' ? [176, 160, 255] : [98, 74, 214];
    }

    function draw(now) {
        raf = 0;
        const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
        last = now;
        if (!W) resize();
        if (ease) {
            const k = Math.min(1, (now - ease.t0) / ease.dur);
            size = ease.from + (ease.to - ease.from) * easeInOut(k);
            if (k >= 1) ease = null;
        } else if (!holding && !reduceMotion) {
            size = 0.8 + Math.sin(now / 1000 * (Math.PI * 2 / 9)) * 0.05; // idle: one slow breath every 9 s
        }
        shimmer += ((holding ? 1 : 0) - shimmer) * (1 - Math.exp(-3 * dt));
        scatter *= Math.exp(-1.6 * dt);
        yaw += dt * (0.22 + shimmer * 0.25);
        lean.sx += (lean.x - lean.sx) * (1 - Math.exp(-3 * dt));
        lean.sy += (lean.y - lean.sy) * (1 - Math.exp(-3 * dt));

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        const R = Math.min(W, H) * 0.33 * size;
        const cx = W / 2;
        const cy = H / 2;
        const [cr, cg, cb] = accent();
        const cyw = Math.cos(yaw + lean.sx * 0.6);
        const syw = Math.sin(yaw + lean.sx * 0.6);
        const cp = Math.cos(lean.sy * 0.5);
        const sp = Math.sin(lean.sy * 0.5);
        const t = now / 1000;

        // A soft glow under the points, as large as the breath.
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.6);
        g.addColorStop(0, `rgba(${cr},${cg},${cb},${0.16 + shimmer * 0.12})`);
        g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
        for (let i = 0; i < PTS.length; i++) {
            const p = PTS[i];
            const wob = 1 + Math.sin(t * p.sp + p.ph) * (0.015 + shimmer * 0.045) + scatter * (0.4 + 0.6 * Math.sin(p.ph * 3));
            // Turn (yaw), then tilt (pitch).
            let x = (p.x * cyw - p.z * syw) * wob;
            let z = (p.x * syw + p.z * cyw) * wob;
            let y = p.y * wob;
            const y2 = y * cp - z * sp;
            z = y * sp + z * cp;
            y = y2;
            const persp = 1 / (1.9 - z * 0.6);
            const px = cx + x * R * persp * 1.6;
            const py = cy + y * R * persp * 1.6;
            const depth = (z + 1) / 2; // 0 at the back, 1 at the front
            ctx.globalAlpha = 0.18 + depth * 0.82;
            const s = (0.8 + depth * 1.7) * (W / 420 + 0.4);
            ctx.fillRect(px - s / 2, py - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
        if (onScreen && window.pg.shown && !reduceMotion) raf = requestAnimationFrame(draw);
    }

    function kick() {
        if (!raf) raf = requestAnimationFrame(draw);
    }

    if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
            onScreen = entries[0].isIntersecting;
            if (onScreen) { resize(); kick(); }
        }).observe(orb);
    } else onScreen = true;
    window.addEventListener('resize', () => { resize(); kick(); });

    if (window.matchMedia('(hover: hover)').matches) {
        $('.si-try').addEventListener('pointermove', (e) => {
            const r = orb.getBoundingClientRect();
            lean.x = clamp((e.clientX - (r.left + r.width / 2)) / r.width, -1.5, 1.5);
            lean.y = clamp((e.clientY - (r.top + r.height / 2)) / r.height, -1.5, 1.5);
        });
        $('.si-try').addEventListener('pointerleave', () => { lean.x = 0; lean.y = 0; });
    }

    let count = 0;
    let timer = 0;
    let clock = 0;
    let t0 = 0;
    let breaths = 0;

    function phase(inhale) {
        goSize(inhale ? 1.22 : 0.72, inhale ? IN : OUT);
        label.textContent = inhale ? 'Breathe in' : 'Breathe out';
        kick();
        timer = setTimeout(() => {
            if (!holding) return;
            if (!inhale) {
                breaths += 1;
                count += 1;
                winsOut.textContent = count === 1 ? '1 pause' : `${count} pauses`;
                wins.classList.remove('is-bump');
                void wins.offsetWidth;
                wins.classList.add('is-bump');
            }
            phase(!inhale);
        }, inhale ? IN : OUT);
    }

    function start(e) {
        if (holding) return;
        if (e && e.pointerId !== undefined) { try { orb.setPointerCapture(e.pointerId); } catch (err) {} }
        holding = true;
        breaths = 0;
        orb.classList.add('is-holding');
        t0 = performance.now();
        const tick = () => {
            const sec = Math.floor((performance.now() - t0) / 1000);
            time.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
        };
        tick();
        clock = setInterval(tick, 250);
        phase(true);
    }

    function stop() {
        if (!holding) return;
        holding = false;
        clearTimeout(timer);
        clearInterval(clock);
        orb.classList.remove('is-holding');
        scatter = reduceMotion ? 0 : 0.35;
        goSize(0.8, 1400);
        label.textContent = breaths ? 'Well done' : 'Press and hold';
        time.textContent = '';
        kick();
        setTimeout(() => { if (!holding) label.textContent = 'Press and hold'; }, 2200);
    }

    orb.addEventListener('pointerdown', (e) => { e.preventDefault(); start(e); });
    orb.addEventListener('pointerup', stop);
    orb.addEventListener('pointercancel', stop);
    orb.addEventListener('lostpointercapture', stop);
    orb.addEventListener('keydown', (e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); }
    });
    orb.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') stop(); });
    orb.addEventListener('blur', stop);
    orb.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('themechange', kick);
    new MutationObserver(kick).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

    /* ---- shown / hidden in the home page ---- */
    window.pg.onShow((on) => {
        if (!on) { bgVideo.pause(); stop(); return; }
        kick();
        requestAnimationFrame(onScroll);
        if (!bgPaused && !reduceMotion) bgVideo.play().catch(() => {});
    });
    window.pg.onRoute(onScroll);

    onScroll();
    if (!window.pg.shown || reduceMotion) bgVideo.pause();
})();
