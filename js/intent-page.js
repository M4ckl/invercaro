/* Intent presentation page (intent.html).
   - Hero: the Intent video fills the screen with the big words over it. Scrolling on, the video fades back to 0.1 and stays
     behind the page (--t: 0 → 1), the hero's words fade out in place, the chapter's words fade in, and the iPhone rises
     from below the screen into the middle.
   - Tour: the view stays pinned, one screen height per chapter. Each chapter plays its recording of the app in the
     phone. Play runs the chapters one after another (each one to the end of its video).
   - Two presentations share the pinned view (the switch on top): "1.1" plays the new version in one phone, "Compare to
     older version" (#compare) plays 1.0 and 1.1 side by side, with the full list of changes below.
   Embedded in the home page (an iframe) it talks to js/space-window.js: ready, close, open (links), visible, theme,
   support (the menu bar's Support scrolls to this page's Support section). */
(function () {
    const root = document.documentElement;
    const embedded = root.classList.contains('is-embed');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
    const tell = (msg) => window.parent.postMessage({ space: true, ...msg }, '*');
    const NEW = 'style/videos/intent/v11/';       // recorded from Intent 1.1
    const OLD = 'style/videos/intent/features/';  // recorded from Intent 1.0
    const file = (dir, name) => `${dir}${name}.mp4?v=3`;

    /* What's new in 1.1. */
    const TOUR = [
        { label: 'My Trips', video: 'trips', title: 'Your trips,<br>by season.', lead: 'Move through the year with one tap. Trips of one journey stack together, and a swipe goes through them.' },
        { label: 'Passport', video: 'passport', title: 'A sticker for<br>every country.', lead: 'Your own 3D passport. Every country you visit adds a sticker, so its pages fill in as you travel.' },
        { label: 'Your cover', video: 'cover', title: 'Make it yours.', lead: 'Pick a colour for the cover, then add your name, a photo and a motto to the first page.' },
        { label: 'Achievements', video: 'achievements', title: 'Milestones worth<br>collecting.', lead: '24 achievements to unlock along the way, each with its own illustrated postcard.' },
        { label: 'Globe', video: 'globe', title: 'Your world,<br>in the round.', lead: 'Turn the map into a globe and spin it. Show your cities and the routes between them.' },
        { label: 'Share', video: 'share', title: 'Your map,<br>ready to share.', lead: 'New backgrounds and cards for your map. Send it as an image or a short video.' },
        { label: 'Friends', video: 'friend', title: 'Compare maps<br>with a friend.', lead: 'Scan a friend’s code and see your travel match, the places you’ve both been to, and ideas for the next trip.' },
        { label: 'New trip', video: 'newtrip', title: 'Pick a country<br>and the dates.', lead: 'The note is ready in a second, with a photo of the country, and it lands in its season.' },
        { label: 'Steps', video: 'route', title: 'City by city.', lead: 'Tokyo, then Kyoto, then Osaka. Each city is a step, in order, with the days you’ll spend there.' },
        { label: 'Calendar', video: 'days', title: 'The whole trip,<br>by day.', lead: 'Tap through the days and see what’s planned, when, and in which city.' },
    ];
    /* 1.0 next to 1.1. No `old`: it wasn't there yet. */
    const COMPARE = [
        { label: 'My Trips', old: 'trips_list', video: 'trips', title: 'From a list<br>to seasons.', lead: 'In 1.0, every trip sat in one long list. Now a bar on top takes you to its season, and journeys stack.' },
        { label: 'Map', old: 'map_flat', video: 'globe', title: 'From a map<br>to a globe.', lead: 'The flat map is still there. Now it also turns into a globe, with your cities and routes on it.' },
        { label: 'Share', old: 'share', video: 'share', title: 'More ways<br>to share.', lead: 'The card is now the whole screen. Swipe through the designs, and send an image or a video.' },
        { label: 'New trip', old: 'newtrip', video: 'newtrip', title: 'A smoother<br>start.', lead: 'The same few taps, in a cleaner sheet. Your new trip lands right in its season.' },
        { label: 'Passport', old: null, video: 'passport', title: 'New: your<br>passport.', lead: 'A 3D book with a sticker for every country you visit, and a cover you choose.' },
        { label: 'Achievements', old: null, video: 'achievements', title: 'New:<br>achievements.', lead: '24 milestones, from your first plan to a trip around the world, each with its own postcard.' },
    ];
    let mode = 'new';
    let CH = TOUR;

    const tour = $('#ix-tour');
    const stops = $('#ix-stops');
    const railList = $('#ix-rail-list');
    const playBtn = $('#ix-play');
    const copy = $('#ix-copy');
    const stage = $('#ix-stage');
    const device = $('#ix-device');
    const oldDevice = $('#ix-old');
    const bgVideo = $('#ix-bg-video');
    /* A phone has two videos: one shown, the other loading what comes next. `front` is the shown one. */
    const phone = { videos: $$('.ix-video', device), front: 0 };
    const oldPhone = { videos: $$('.ix-video', oldDevice), front: 0 };
    const shownVideo = (p) => p.videos[p.front];
    let cur = -1; // -1: the hero
    let playing = false;
    let shown = !embedded;
    let swapT = 0;
    let target = null;
    let targetT = 0;
    let bgPaused = false;

    /* ---- build: a stop for the hero and one per chapter; the rail ---- */
    let railBtns = [];
    function build() {
        stops.innerHTML = '<div class="ix-stop"></div>'.repeat(CH.length + 1);
        railList.innerHTML = CH.map((c, i) => `<li><button type="button" class="ix-rail-btn" data-ch="${i}" aria-current="false"><span class="ix-rail-bar"><i></i></span><span class="ix-rail-name">${c.label}</span></button></li>`).join('');
        railBtns = $$('.ix-rail-btn', railList);
    }
    build();
    railList.addEventListener('click', (e) => {
        const btn = e.target.closest('.ix-rail-btn');
        if (btn) goTo(Number(btn.dataset.ch));
    });

    const barH = () => { const bar = $('.ix-bar'); return bar ? bar.offsetHeight : 0; };
    const stopH = () => $('.ix-stop', stops).offsetHeight || window.innerHeight;
    const tourTop = () => tour.getBoundingClientRect().top + window.scrollY - barH();

    /* ---- chapters ---- */
    function setProgress(i, p) {
        railBtns.forEach((b, j) => {
            b.classList.toggle('is-done', j < i);
            b.querySelector('i').style.setProperty('--p', j === i ? p.toFixed(3) : j < i ? '1' : '0');
        });
    }

    function swapCopy(c, now) {
        clearTimeout(swapT);
        const fill = () => {
            $('#ix-title').innerHTML = c.title.replace('<br>', ' <br>');
            $('#ix-lead').textContent = c.lead;
            copy.classList.remove('is-swapping');
        };
        if (now) { fill(); return; }
        copy.classList.add('is-swapping');
        swapT = setTimeout(fill, 260);
    }

    /* The next recording loads in the hidden video, then cross-fades in. */
    function swapVideo(p, src, following, loop) {
        const next = p.videos[1 - p.front];
        const prev = p.videos[p.front];
        prev.pause();
        if (next.getAttribute('src') !== src) next.src = src;
        try { next.currentTime = 0; } catch (e) {}
        next.loop = loop;
        next.classList.add('is-on');
        prev.classList.remove('is-on');
        p.front = 1 - p.front;
        if (shown && !reduceMotion) next.play().catch(() => {});
        // The hidden one loads the following chapter, so scrolling on starts it at once.
        if (following) setTimeout(() => {
            if (p.videos[1 - p.front] === prev && prev.paused) { prev.preload = 'auto'; prev.src = following; }
        }, 600);
    }

    function playChapter(i) {
        const c = CH[i];
        const after = CH[i + 1];
        swapVideo(phone, file(NEW, c.video), after && file(NEW, after.video), !playing);
        if (mode !== 'compare') return;
        oldDevice.classList.toggle('is-none', !c.old);
        if (c.old) swapVideo(oldPhone, file(OLD, c.old), after && after.old && file(OLD, after.old), true);
        else oldPhone.videos.forEach((v) => v.pause());
    }

    const playShown = () => {
        shownVideo(phone).play().catch(() => {});
        if (mode === 'compare' && CH[cur] && CH[cur].old) shownVideo(oldPhone).play().catch(() => {});
    };
    const pausePhones = () => [...phone.videos, ...oldPhone.videos].forEach((v) => v.pause());

    let shownChapter = -1;
    function enter(i, force) {
        i = Math.max(-1, Math.min(CH.length - 1, i));
        if (i === cur && !force) return;
        cur = i;
        railBtns.forEach((b, j) => b.setAttribute('aria-current', String(j === Math.max(0, i))));
        if (i < 0) {
            // Back on the hero: the phone (sliding away) keeps the first chapter ready.
            if (shownChapter !== 0) { swapCopy(CH[0], true); playChapter(0); shownChapter = 0; }
            pausePhones();
            setProgress(0, 0);
            return;
        }
        swapCopy(CH[i], shownChapter === i || shownChapter === -1);
        setProgress(i, 0);
        if (shownChapter !== i || force) playChapter(i);
        else if (shown && !reduceMotion) { [phone, oldPhone].forEach((p) => { try { shownVideo(p).currentTime = 0; } catch (e) {} }); playShown(); }
        shownChapter = i;
    }

    phone.videos.forEach((v) => {
        v.addEventListener('timeupdate', () => {
            if (v !== shownVideo(phone) || cur < 0 || !v.duration) return;
            setProgress(cur, Math.min(1, v.currentTime / v.duration));
        });
        v.addEventListener('ended', () => {
            if (v !== shownVideo(phone) || !playing) return;
            setProgress(cur, 1);
            if (cur < CH.length - 1) setTimeout(() => { if (playing) goTo(cur + 1); }, 500);
            else setPlaying(false);
        });
    });

    function goTo(i) {
        target = i;
        clearTimeout(targetT);
        targetT = setTimeout(() => { target = null; }, 1200);
        window.scrollTo({ top: Math.max(0, tourTop() + (i + 1) * stopH()), behavior: reduceMotion ? 'auto' : 'smooth' });
        enter(i);
    }

    function setPlaying(on) {
        playing = on;
        playBtn.setAttribute('aria-pressed', String(on));
        playBtn.setAttribute('aria-label', on ? 'Pause the feature tour' : 'Play the feature tour');
        $('.ix-play-label', playBtn).textContent = on ? 'Pause' : 'Play tour';
        const v = shownVideo(phone);
        v.loop = !on;
        if (!on) return;
        if (cur < 0 || (cur === CH.length - 1 && railBtns[cur].classList.contains('is-done'))) { goTo(0); return; }
        if (window.scrollY > tourTop() + CH.length * stopH() + 40) goTo(cur);
        if (v.ended) { try { v.currentTime = 0; } catch (e) {} }
        v.play().catch(() => {});
    }

    playBtn.addEventListener('click', () => setPlaying(!playing));

    /* ---- the two presentations: 1.1, or 1.0 next to 1.1 ---- */
    const versionBtns = $$('.ix-version');
    function setMode(next, jump = true) {
        if (next !== mode) {
            if (playing) setPlaying(false);
            pausePhones();
            mode = next;
            CH = mode === 'compare' ? COMPARE : TOUR;
            root.classList.toggle('is-compare', mode === 'compare');
            oldDevice.setAttribute('aria-hidden', String(mode !== 'compare'));
            versionBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
            if (!embedded) history.replaceState(null, '', mode === 'compare' ? '#compare' : location.pathname + location.search);
            build();
            fit();
            buildRoute(); // hidden while comparing
            cur = -1;
            // The words fade over to the new ones (no swap on the very first chapter otherwise).
            shownChapter = -2;
        }
        if (jump) {
            target = 0;
            clearTimeout(targetT);
            targetT = setTimeout(() => { target = null; }, 300);
            window.scrollTo({ top: tourTop() + stopH(), behavior: 'instant' });
            root.style.setProperty('--t', '1');
        }
        enter(0, true);
    }
    versionBtns.forEach((b) => b.addEventListener('click', () => { if (b.dataset.mode !== mode) setMode(b.dataset.mode); }));

    /* ---- scroll: the hero → tour transition, and the chapter in view ---- */
    function onScroll() {
        const h = stopH();
        const y = window.scrollY - tourTop();
        const t = Math.max(0, Math.min(1, y / h));
        root.style.setProperty('--t', t.toFixed(4));
        // Past the tour, the glass blocks blur what's behind them: a still background keeps scrolling smooth.
        const past = y > (CH.length + 0.6) * h;
        if (past !== bgPaused) {
            bgPaused = past;
            if (past) bgVideo.pause();
            else if (shown && !reduceMotion) bgVideo.play().catch(() => {});
        }
        const i = Math.round(y / h) - 1;
        if (target !== null) {
            if (i !== target) return;
            target = null;
        }
        if (y < CH.length * h + h * 0.5) enter(i);
    }
    window.addEventListener('scroll', onScroll, { passive: true });

    /* ---- phone size: smaller, leaving room for the App Store button under it ---- */
    function fit() {
        const narrow = window.innerWidth <= 760;
        const two = mode === 'compare';
        const pad = parseFloat(getComputedStyle(stage).paddingTop) || 0;
        // Under the phones: the App Store button, and the version names while comparing.
        const h = stage.clientHeight - pad - (narrow ? 70 : 110) - (two ? 42 : 0);
        const maxW = narrow ? (stage.clientWidth - (two ? 20 : 0)) / (two ? 2 : 1) : window.innerWidth * (two ? 0.19 : 0.3);
        const s = Math.max(two ? 0.24 : 0.3, Math.min(h / 700, maxW / 330, 0.86));
        $('#ix-phones').style.setProperty('--s', s.toFixed(4));
    }
    window.addEventListener('resize', () => { fit(); onScroll(); });
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(stage);
    fit();

    /* ---- reveal for the presentation below ---- */
    if (!reduceMotion && 'IntersectionObserver' in window) {
        root.classList.add('ix-reveal');
        const io = new IntersectionObserver((entries) => entries.forEach((en) => {
            if (!en.isIntersecting) return;
            en.target.classList.add('is-in');
            io.unobserve(en.target);
        }), { threshold: 0.15 });
        $$('.ix-block').forEach((block) => $$('.rv', block).forEach((n, i) => { n.style.setProperty('--i', Math.min(i, 6)); io.observe(n); }));
    }

    /* ---- in-page sections: Support (also the menu bar's Support) and the Privacy Policy ---- */
    function showSection(id, smooth = true) {
        const sec = document.getElementById(id);
        if (!sec) return;
        if (playing) setPlaying(false);
        sec.querySelectorAll('.rv').forEach((n) => n.classList.add('is-in'));
        window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY - barH() - 24, behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
    }
    const showSupport = () => showSection('support');
    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="#"]');
        if (!a || a.getAttribute('href').length < 2) return;
        e.preventDefault();
        showSection(a.getAttribute('href').slice(1));
    });

    /* ---- How it works: the plane flies the route as the section scrolls by ---- */
    const route = $('#ix-route');
    const routeSvg = $('.ix-route-svg', route);
    const routeLine = $('.ix-route-line', route);
    const routeDone = $('.ix-route-done', route);
    const plane = $('.ix-plane', route);
    const stepsLi = $$('.ix-steps li', route);
    let routeLen = 0;
    let stopAt = [];
    let flown = 0;
    let flyTo = 0;
    let flyRaf = 0;

    function buildRoute() {
        const box = { width: route.offsetWidth, height: route.offsetHeight };
        if (!box.width) return;
        // Layout positions (offsets), so the reveal's movement doesn't bend the route.
        const pts = stepsLi.map((li) => {
            const n = li.querySelector('.ix-step-n');
            let x = n.offsetWidth / 2;
            let y = n.offsetHeight / 2;
            for (let el = n; el && el !== route; el = el.offsetParent) { x += el.offsetLeft; y += el.offsetTop; }
            return { x, y };
        });
        let d = `M${pts[0].x} ${pts[0].y}`;
        const prefix = [d];
        for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1];
            const b = pts[i];
            const across = Math.abs(b.x - a.x) > Math.abs(b.y - a.y);
            // Across: a wave (level at each stop, so the stops are its crests and troughs). Down (narrow screens): a line.
            const k = (b.x - a.x) / 2;
            d += across ? ` C${a.x + k} ${a.y} ${b.x - k} ${b.y} ${b.x} ${b.y}` : ` L${b.x} ${b.y}`;
            prefix.push(d);
        }
        routeSvg.setAttribute('width', box.width);
        routeSvg.setAttribute('height', box.height);
        routeSvg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
        routeLine.setAttribute('d', d);
        routeDone.setAttribute('d', d);
        routeLen = routeLine.getTotalLength();
        const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        routeSvg.append(probe);
        stopAt = prefix.map((pd) => { probe.setAttribute('d', pd); return probe.getTotalLength(); });
        probe.remove();
        drawPlane();
    }

    function drawPlane() {
        if (!routeLen || !Number.isFinite(flown)) return;
        const L = flown * routeLen;
        const p = routeLine.getPointAtLength(L);
        const q = routeLine.getPointAtLength(Math.min(routeLen, L + 2));
        const o = L + 2 > routeLen ? routeLine.getPointAtLength(L - 2) : p;
        const ang = Math.atan2(q.y - o.y, q.x - o.x) * 180 / Math.PI;
        plane.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${ang}deg)`;
        plane.style.opacity = String(Math.min(1, L / 36, (routeLen - L) / 36));
        routeDone.style.strokeDasharray = `${L} ${routeLen + 10}`;
        stepsLi.forEach((li, i) => li.classList.toggle('is-reached', L >= stopAt[i] - 8));
    }

    function onRouteScroll() {
        const r = route.getBoundingClientRect();
        const vh = window.innerHeight;
        if (!vh || !route.offsetWidth) return; // hidden (warming up in the home page)
        flyTo = Math.max(0, Math.min(1, (vh * 0.82 - r.top) / (vh * 0.5)));
        if (reduceMotion) { flown = flyTo; drawPlane(); return; }
        if (!flyRaf) flyRaf = requestAnimationFrame(function step() {
            flown += (flyTo - flown) * 0.09;
            if (Math.abs(flyTo - flown) < 0.0005) flown = flyTo;
            drawPlane();
            flyRaf = flown === flyTo ? 0 : requestAnimationFrame(step);
        });
    }
    window.addEventListener('scroll', onRouteScroll, { passive: true });
    window.addEventListener('resize', buildRoute);
    if ('ResizeObserver' in window) new ResizeObserver(buildRoute).observe(route);
    buildRoute();
    onRouteScroll();

    /* ---- videos only play while the page is on screen ---- */
    function setShown(on) {
        shown = on;
        if (!on) {
            if (playing) setPlaying(false);
            bgVideo.pause();
            pausePhones();
            return;
        }
        if (reduceMotion) return;
        if (!bgPaused) bgVideo.play().catch(() => {});
        if (cur >= 0) playShown();
    }

    /* ---- page chrome ---- */
    const closeBtn = $('[data-close]');
    if (closeBtn) closeBtn.addEventListener('click', () => {
        if (embedded) tell({ type: 'close' });
        else window.location.href = 'index.html';
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && embedded) tell({ type: 'close' });
    });

    /* Links to the other pages open in the home page's view, not inside this one. */
    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="space.html"], a[href^="support.html"], a[href="index.html"]');
        if (!a || !embedded) return;
        e.preventDefault();
        tell({ type: 'open', href: a.getAttribute('href') });
    }, true);

    window.addEventListener('message', (e) => {
        const msg = e.data;
        if (!msg || !msg.space || e.source !== window.parent) return;
        if (msg.type === 'visible') {
            if (msg.on && !shown) { setShown(true); requestAnimationFrame(() => { fit(); onScroll(); buildRoute(); onRouteScroll(); }); }
            else if (!msg.on && shown) setShown(false);
        }
        if (msg.type === 'support') showSupport();
        if (msg.type === 'route') {
            if (msg.hash === '#support' || msg.hash === '#privacy') { showSection(msg.hash.slice(1), false); return; }
            if (msg.hash === '#compare') { setMode('compare'); return; }
            window.scrollTo(0, 0);
            onScroll();
        }
        if (msg.type === 'theme' && msg.theme !== root.getAttribute('data-theme')) root.setAttribute('data-theme', msg.theme);
    });

    /* ---- start ---- */
    enter(-1, true);
    onScroll();
    if (!embedded && (location.hash === '#support' || location.hash === '#privacy')) setTimeout(() => showSection(location.hash.slice(1), false), 60);
    if (!embedded && location.hash === '#compare') setTimeout(() => setMode('compare'), 60);
    if (!shown || reduceMotion) bgVideo.pause();
    if (embedded) tell({ type: 'ready' });
})();
