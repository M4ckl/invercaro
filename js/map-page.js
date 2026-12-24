/* A friend's travel map, sent from Intent: map.html#v=1&name=Anna&c=GRITJP&cities=12. Everything is after the #, so it never reaches the server. */
(function () {
    /* Like the other pages: light from 6:00 to 18:00. In the head, so the page doesn't flash. */
    const hour = new Date().getHours();
    const isDark = hour < 6 || hour >= 18;
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');

    function show() {
        const map = location.hash.slice(1);
        /* Only what Intent writes into a link; it goes into the address that opens the app. */
        const isMap = map.length < 4000 && /^v=\d{1,4}&name=(?:[A-Za-z0-9]|%[0-9A-Fa-f]{2})*&c=(?:[A-Z]{2})*&cities=\d{1,6}$/.test(map);
        document.getElementById('mp-open').hidden = !isMap;
        document.getElementById('mp-note').hidden = !isMap;
        if (!isMap) {
            document.getElementById('mp-open').removeAttribute('href');
            document.getElementById('mp-title').textContent = 'Compare travel maps';
            document.getElementById('mp-text').textContent = 'Open this page from the link your friend sent you.';
            return;
        }

        const values = Object.fromEntries(map.split('&').map((part) => part.split('=')));
        let name = '';
        try { name = decodeURIComponent(values.name).trim().slice(0, 60); } catch (e) {}
        const countries = values.c.length / 2;
        const cities = Number(values.cities);
        const count = (number, one, many) => `${number} ${number === 1 ? one : many}`;

        document.getElementById('mp-title').textContent = name ? `${name}'s travel map` : "Your friend's travel map";
        document.getElementById('mp-text').textContent = `${count(countries, 'country', 'countries')} and ${count(cities, 'city', 'cities')}. Open it in Intent and see where you've both been.`;
        document.getElementById('mp-open').href = `intentmap://compare?${map}`;
    }

    document.addEventListener('DOMContentLoaded', () => {
        if (isDark) document.getElementById('mp-icon').src = 'style/icons/icon_intent_dark.svg';
        window.addEventListener('hashchange', show);
        show();
    });
})();
