/* Mono presentation page (mono.html). Needs js/present.js first.
   - Hero → tour: the Mono video fills the screen; scrolling on, it fades back to 0.1 (--t: 0 → 1), the big words fade
     out and the iPhone rises from below into the middle.
   - Tour: the view stays pinned. Scrolling scrubs ONE recording of the app (style/videos/mono/live/story.mp4, a
     keyframe every 0.2 s), step by step: each step is a time range in it. Its title, the steps and a chapter bar follow.
   - Statement: the words light up as you read down. Numbers count into place.
   - Widgets: a Home Screen. Pick a size and the widget takes its slots while the apps make room; "iPhone locked" hides
     the amounts, as Mono does. */
(function () {
    const { root, $, $$, clamp, reduceMotion } = window.pg;

    const CH = [
        { title: 'Just three<br>steps.', steps: [
            { from: 2.74, to: 8.6, name: 'Enter the amount.', text: 'Type the number. No forms, no endless categories.' },
            { from: 8.6, to: 15.2, name: 'Add a name.', tag: 'Optional', text: '“Flat white”, “Taxi home”: whatever helps you remember it.' },
            { from: 16.9, to: 19.15, name: 'Swipe right.', text: 'One swipe, and it’s saved.' },
            { from: 19.15, to: 20.55, name: 'Expense added.', text: 'Mono sorts the rest on its own.' },
        ] },
        { title: 'Smart category<br>blocks.', steps: [
            { from: 24.09, to: 27.5, name: 'Every block at a glance.', text: 'Today’s spending per block, and whether it’s more or less than yesterday.' },
            { from: 27.5, to: 31.94, name: 'Tap to edit.', text: 'Rename it, change its currency or set your own rate.' },
            { from: 31.94, to: 34.94, name: 'Every expense, kept.', text: 'The full history. Delete any entry with a swipe.' },
        ] },
        { title: 'Beyond simple<br>totals.', steps: [
            { from: 44.07, to: 48.05, name: 'Your month, per block.', text: 'A total for every block, in its own currency.' },
            { from: 48.05, to: 50.05, name: 'Tap for the details.', text: 'A daily chart shows where the month went.' },
            { from: 50.05, to: 53.45, name: 'Needs, wants, extra.', text: 'Mono learns your daily baseline and sorts every expense.' },
        ] },
        { title: 'Make it<br>yours.', steps: [
            { from: 54.31, to: 58.31, name: 'Set it up once.', text: 'Language, appearance and iCloud Backup in one place.' },
            { from: 58.31, to: 61.01, name: 'Your currencies.', text: 'Three to five main currencies, with your own exchange rates.' },
            { from: 61.01, to: 68.8, name: 'Widgets your way.', text: 'Choose what each widget size shows.' },
        ] },
    ];
    const STEPS = [];
    CH.forEach((c, ci) => c.steps.forEach((s, si) => STEPS.push({ ...s, ci, si })));

    const tour = $('#mo-tour');
    const pin = $('#mo-pin');
    const stage = $('#mo-stage');
    const device = $('#mo-device');
    const video = $('#mo-video');
    const bgVideo = $('#pg-bg-video');
    const titleEl = $('#mo-title');
    const numEl = $('#mo-num');
    const list = $('#mo-steps');
    const bar = $('#mo-bar');

    /* ---- chapter bar ---- */
    CH.forEach((c, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', `Chapter ${i + 1}: ${c.title.replace('<br>', ' ')}`);
        b.innerHTML = '<i></i>';
        b.addEventListener('click', () => goToChapter(i));
        bar.append(b);
    });
    const barBtns = $$('button', bar);

    /* ---- scroll lengths: the hero, then each step gets scroll in proportion to its length in the recording ---- */
    let vh = 0;
    let lens = [];
    let starts = [];
    let total = 0;

    function measure() {
        vh = pin.clientHeight || window.innerHeight;
        lens = STEPS.map((s) => Math.max(vh * 0.55, (s.to - s.from) * vh * 0.16));
        starts = [];
        let acc = 0;
        lens.forEach((l) => { starts.push(acc); acc += l; });
        total = acc;
        // The pinned view stays while: the hero → tour transition (one view), every step, and a short rest at the end.
        tour.style.height = `${vh + vh + total + vh * 0.35}px`;
        fit();
    }

    function fit() {
        const narrow = window.innerWidth <= 760;
        const h = stage.clientHeight - (narrow ? 8 : 40);
        const w = Math.min(h / 2.13, narrow ? window.innerWidth * 0.62 : 330);
        device.style.setProperty('--w', `${Math.max(150, w).toFixed(1)}px`);
    }

    const tourTop = () => tour.getBoundingClientRect().top + window.scrollY - window.pg.barH();

    /* ---- the step in view ---- */
    let curCh = -1;
    let curStep = -1;
    let swapT = 0;

    function renderChapter(ci) {
        const c = CH[ci];
        titleEl.innerHTML = c.title.replace('<br>', ' <br>');
        numEl.textContent = String(ci + 1).padStart(2, '0');
        list.innerHTML = c.steps.map((s) => `<li><strong>${s.name}${s.tag ? `<em>${s.tag}</em>` : ''}</strong><span>${s.text}</span></li>`).join('');
    }

    function setChapter(ci, now) {
        if (ci === curCh) return;
        const first = curCh < 0;
        curCh = ci;
        clearTimeout(swapT);
        if (first || now || reduceMotion) { renderChapter(ci); pin.classList.remove('is-swapping'); return; }
        pin.classList.add('is-swapping');
        swapT = setTimeout(() => {
            renderChapter(ci);
            markSteps();
            pin.classList.remove('is-swapping');
        }, 300);
    }

    let stepP = 0;
    function markSteps() {
        $$('li', list).forEach((li, i) => {
            const s = STEPS[curStep];
            const on = s && s.ci === curCh && i === s.si;
            li.classList.toggle('is-on', on);
            li.classList.toggle('is-done', !!s && s.ci === curCh && i < s.si);
            li.style.setProperty('--p', on ? stepP.toFixed(3) : i < (s ? s.si : 0) ? '1' : '0');
        });
        barBtns.forEach((b, i) => {
            let p = 0;
            if (curStep >= 0) {
                const s = STEPS[curStep];
                const n = CH[i].steps.length;
                p = i < s.ci ? 1 : i > s.ci ? 0 : (s.si + stepP) / n;
            }
            b.querySelector('i').style.setProperty('--p', p.toFixed(3));
            b.setAttribute('aria-current', String(curStep >= 0 && STEPS[curStep].ci === i));
        });
    }

    /* ---- scrubbing: the video chases the time the scroll asks for; one seek at a time ---- */
    let wantTime = STEPS[0].from;
    let shownTime = -1;
    let scrubRaf = 0;

    function scrub() {
        scrubRaf = 0;
        if (!video.readyState) return;
        if (video.seeking) { scrubRaf = requestAnimationFrame(scrub); return; }
        const d = wantTime - shownTime;
        if (Math.abs(d) < 0.02) return;
        // Ease towards the target so fast scrolling still shows the motion in between.
        shownTime = Math.abs(d) < 0.12 || reduceMotion ? wantTime : shownTime < 0 ? wantTime : shownTime + d * 0.35;
        try { video.currentTime = shownTime; } catch (e) { return; }
        scrubRaf = requestAnimationFrame(scrub);
    }

    function wantVideoAt(t) {
        wantTime = t;
        if (!scrubRaf) scrubRaf = requestAnimationFrame(scrub);
    }

    video.addEventListener('loadeddata', () => { shownTime = -1; wantVideoAt(wantTime); });

    /* iOS decodes a video only after it has played once: start it muted and stop at once. */
    let primed = false;
    function prime() {
        if (primed) return;
        primed = true;
        const p = video.play();
        if (p && p.then) p.then(() => { video.pause(); shownTime = -1; wantVideoAt(wantTime); }).catch(() => { primed = false; });
        else video.pause();
    }

    /* ---- scroll ---- */
    let bgPaused = false;

    function onScroll() {
        if (!vh) return;
        const y = window.scrollY - tourTop();
        const t = clamp(y / vh, 0, 1);
        root.style.setProperty('--t', t.toFixed(4));

        // The background video only plays while it can be seen well; a still frame keeps scrolling smooth.
        const past = y > vh * 1.2;
        if (past !== bgPaused) {
            bgPaused = past;
            if (past || !window.pg.shown || reduceMotion) bgVideo.pause();
            else bgVideo.play().catch(() => {});
        }

        const sy = y - vh;
        let k = 0;
        while (k < STEPS.length - 1 && sy >= starts[k + 1]) k++;
        const p = sy <= 0 ? 0 : clamp((sy - starts[k]) / lens[k], 0, 1);
        curStep = sy < 0 ? (t > 0.5 ? 0 : -1) : k;
        stepP = curStep < 0 ? 0 : p;
        const s = STEPS[Math.max(0, curStep)];
        setChapter(s.ci);
        if (!pin.classList.contains('is-swapping')) markSteps();
        wantVideoAt(s.from + (s.to - s.from) * stepP);
    }

    function goToChapter(i) {
        const k = STEPS.findIndex((s) => s.ci === i);
        window.scrollTo({ top: tourTop() + vh + starts[k] + 2, behavior: reduceMotion ? 'auto' : 'smooth' });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', () => { measure(); onScroll(); });
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(stage);

    /* ---- statement: each word lights up as it passes the middle of the screen ---- */
    const say = $('#mo-say');
    const words = [];

    /* data-text holds the sentence; *…* marks the words in the accent colour. */
    function splitSay() {
        const src = say.getAttribute('data-text');
        if (!src) return;
        say.innerHTML = '';
        words.length = 0;
        src.split(/(\*[^*]+\*)/).forEach((chunk) => {
            if (!chunk) return;
            const em = chunk.startsWith('*') ? document.createElement('em') : null;
            const text = em ? chunk.slice(1, -1) : chunk;
            const host = em || say;
            text.split(/(\s+)/).forEach((part) => {
                if (!part) return;
                if (/^\s+$/.test(part)) { host.append(document.createTextNode(part)); return; }
                const sp = document.createElement('span');
                sp.textContent = part;
                words.push(sp);
                host.append(sp);
            });
            if (em) say.append(em);
        });
    }
    splitSay();

    function onSay() {
        const r = say.getBoundingClientRect();
        const vhh = window.innerHeight;
        if (r.bottom < 0 || r.top > vhh) return;
        const p = clamp((vhh * 0.78 - r.top) / (r.height + vhh * 0.3), 0, 1);
        const n = words.length;
        words.forEach((w, i) => w.style.setProperty('--o', clamp(p * (n + 4) - i, 0, 1).toFixed(2)));
    }
    window.addEventListener('scroll', onSay, { passive: true });

    /* ---- numbers count into place once ---- */
    const counters = $$('[data-count]');
    function runCount(b) {
        const to = Number(b.dataset.count);
        const from = Number(b.textContent) || 0;
        if (reduceMotion) { b.textContent = String(to); return; }
        const t0 = performance.now();
        const step = (now) => {
            const k = Math.min(1, (now - t0) / 1100);
            const e = 1 - Math.pow(1 - k, 3);
            b.textContent = String(Math.round(from + (to - from) * e));
            if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }
    if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => entries.forEach((en) => {
            if (!en.isIntersecting) return;
            setTimeout(() => runCount(en.target), 250);
            io.unobserve(en.target);
        }), { threshold: 0.6 });
        counters.forEach((b) => io.observe(b));
    } else counters.forEach((b) => { b.textContent = b.dataset.count; });

    /* ---- widgets on a Home Screen ---- */
    (function widgets() {
        const rootEl = $('.mw');
        if (!rootEl) return;
        const tabs = $$('.mw-sizes [role="tab"]', rootEl);
        const line = $('.mw-sizes-line', rootEl);
        const caption = $('.mw-caption', rootEl);
        const grid = $('.mw-grid', rootEl);
        const widget = $('.mw-widget', rootEl);
        const views = $$('.mw-w', rootEl);
        const phone = $('.mw-device', rootEl);
        const lock = $('.mw-lock input', rootEl);
        const CAPTIONS = {
            small: 'One number: what you spent this month, or on one block you pick.',
            medium: 'Adds a daily chart and your needs, extra and wants.',
            large: 'Two blocks, one above the other, each with its chart and split.',
        };
        const SPAN = { small: [0, 0, 2, 2], medium: [0, 0, 4, 2], large: [0, 0, 4, 4] };
        const COLORS = ['#FF9F0A,#FF6B00', '#64D2FF,#0A84FF', '#30D158,#248A3D', '#FF453A,#C9302C', '#BF5AF2,#8944AB',
            '#FFD60A,#F4B400', '#5E5CE6,#3634A3', '#FF375F,#C21E45', '#66D4CF,#2A9D96', '#AC8E68,#7D6448',
            '#8E8E93,#5A5A5E', '#0A84FF,#0040DD', '#FF9F0A,#E85D04', '#32ADE6,#1A73B0', '#34C759,#1E7F3A', '#FF2D55,#B0103A'];
        const apps = COLORS.map((c) => {
            const el = document.createElement('i');
            el.className = 'mw-app';
            el.style.setProperty('--g', `linear-gradient(160deg, ${c})`);
            grid.appendChild(el);
            return el;
        });
        let size = 'medium';
        let counted = false;

        function place() {
            const W = grid.clientWidth;
            const H = grid.clientHeight;
            if (!W) return;
            const padX = W * 0.075;
            const top = H * 0.115;
            const gap = (W - padX * 2) * 0.09;
            const cell = (W - padX * 2 - gap * 3) / 4;
            const rowGap = cell * 0.42;
            const at = (c, r) => [padX + c * (cell + gap), top + r * (cell + rowGap)];
            const [wc, wr, cols, rows] = SPAN[size];
            const [wx, wy] = at(wc, wr);
            widget.style.width = `${cols * cell + (cols - 1) * gap}px`;
            widget.style.height = `${rows * cell + (rows - 1) * rowGap}px`;
            widget.style.transform = `translate(${wx}px, ${wy}px)`;
            const free = [];
            for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
                if (!(c >= wc && c < wc + cols && r >= wr && r < wr + rows)) free.push([c, r]);
            }
            const bottom = H * 0.8;
            apps.forEach((el, i) => {
                const slot = free[i];
                const [x, y] = slot ? at(slot[0], slot[1]) : at(i % 4, 6);
                const out = !slot || y + cell > bottom;
                el.style.width = el.style.height = `${cell}px`;
                el.style.transform = `translate(${x}px, ${y}px) scale(${out ? 0.6 : 1})`;
                el.classList.toggle('is-out', out);
            });
        }

        function countUp(view) {
            view.querySelectorAll('[data-n]').forEach((b) => {
                const to = parseFloat(b.dataset.n);
                const dec = String(b.dataset.n).includes('.') ? 2 : 0;
                const fmt = (v) => v.toFixed(dec).replace('.', ',');
                if (reduceMotion || !to) { b.textContent = fmt(to); return; }
                const t0 = performance.now();
                const tick = (now) => {
                    const k = Math.min(1, (now - t0) / 900);
                    b.textContent = fmt(to * (1 - Math.pow(1 - k, 3)));
                    if (k < 1) requestAnimationFrame(tick);
                };
                requestAnimationFrame(tick);
            });
        }

        function pick(next, focus) {
            size = next;
            tabs.forEach((tab) => {
                const on = tab.dataset.size === next;
                tab.setAttribute('aria-selected', on ? 'true' : 'false');
                tab.tabIndex = on ? 0 : -1;
                if (on) {
                    line.style.setProperty('--lx', `${tab.offsetLeft}px`);
                    line.style.setProperty('--lw', `${tab.offsetWidth}px`);
                    if (focus) tab.focus();
                }
            });
            views.forEach((v) => {
                const on = v.dataset.size === next;
                v.classList.toggle('is-shown', on);
                v.classList.remove('is-drawn');
                if (on && counted) {
                    void v.offsetWidth;
                    v.classList.add('is-drawn');
                    countUp(v);
                }
            });
            caption.classList.add('is-swapping');
            setTimeout(() => { caption.textContent = CAPTIONS[next]; caption.classList.remove('is-swapping'); }, 200);
            place();
        }

        tabs.forEach((tab) => tab.addEventListener('click', () => pick(tab.dataset.size)));
        $('.mw-sizes', rootEl).addEventListener('keydown', (e) => {
            const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
            if (!step) return;
            e.preventDefault();
            const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
            pick(tabs[(i + step + tabs.length) % tabs.length].dataset.size, true);
        });
        lock.addEventListener('change', () => rootEl.classList.toggle('is-locked', lock.checked));
        if ('ResizeObserver' in window) new ResizeObserver(() => { place(); pick(size); }).observe(grid);
        // The numbers count and the chart draws the first time the phone comes into view.
        if ('IntersectionObserver' in window) {
            const io = new IntersectionObserver((entries) => {
                if (!entries.some((en) => en.isIntersecting)) return;
                counted = true;
                pick(size);
                io.disconnect();
            }, { threshold: 0.4 });
            io.observe(phone);
        } else counted = true;
        if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
            rootEl.addEventListener('pointermove', (e) => {
                const r = phone.getBoundingClientRect();
                const x = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
                const y = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
                phone.style.setProperty('--ry', `${(x * 22).toFixed(2)}deg`);
                phone.style.setProperty('--rx', `${(-y * 14).toFixed(2)}deg`);
            });
            rootEl.addEventListener('pointerleave', () => {
                phone.style.removeProperty('--ry');
                phone.style.removeProperty('--rx');
            });
        }
        pick('medium');
    })();

    /* ---- shown / hidden in the home page ---- */
    window.pg.onShow((on) => {
        if (!on) { bgVideo.pause(); return; }
        prime();
        requestAnimationFrame(() => { measure(); onScroll(); onSay(); });
        if (!bgPaused && !reduceMotion) bgVideo.play().catch(() => {});
    });
    window.pg.onRoute(() => onScroll());

    /* ---- start ---- */
    measure();
    onScroll();
    onSay();
    if (window.pg.shown) prime();
    else bgVideo.pause();
    if (reduceMotion) bgVideo.pause();
    // On a phone, the first touch also counts as permission to decode the video.
    window.addEventListener('touchstart', prime, { once: true, passive: true });
})();
