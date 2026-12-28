// ==UserScript==
// @name         Mucronix Shorts Redirect for YouTube
// @name:ru      Mucronix Shorts Redirect — Shorts в обычном плеере YouTube
// @name:uk      Mucronix Shorts Redirect — Shorts у звичайному плеєрі YouTube
// @name:de      Mucronix Shorts Redirect – Shorts im normalen YouTube-Player
// @namespace    https://mucronix.com/
// @version      2.0.0
// @description  Opens YouTube Shorts in the normal YouTube player: seek bar, speed, quality, full screen. No reload loop.
// @description:ru  Открывает YouTube Shorts в обычном плеере: перемотка, скорость, качество, полный экран. Без бесконечной перезагрузки.
// @description:uk  Відкриває YouTube Shorts у звичайному плеєрі: перемотування, швидкість, якість, повний екран. Без нескінченного перезавантаження.
// @description:de  Öffnet YouTube Shorts im normalen Player: Spulen, Geschwindigkeit, Qualität, Vollbild. Ohne Endlosschleife.
// @author       Mucronix
// @license      MIT
// @homepageURL  https://mucronix.com/products/scripts/mucronix-shorts-redirect
// @supportURL   https://github.com/mucronix/shorts-redirect/issues
// @updateURL    https://raw.githubusercontent.com/mucronix/shorts-redirect/main/mucronix-shorts-redirect.user.js
// @downloadURL  https://raw.githubusercontent.com/mucronix/shorts-redirect/main/mucronix-shorts-redirect.user.js
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @run-at       document-start
// @noframes
// @grant        none
// ==/UserScript==

/*
 * There are two ways to open a Short in the normal player:
 *
 * 1. Page load: replace /shorts/ID with /watch?v=ID. Used when a Short is opened
 *    directly (a link from another site, a new tab).
 * 2. In-page navigation: ask YouTube's own app to open the video, as a click on
 *    an ordinary video does. Used for clicks inside YouTube.
 *
 * Since December 2026 YouTube's server sends some viewers from /watch?v=ID back to
 * /shorts/ID. For them way 1 would reload the page forever, so the script notices
 * the first return and switches to way 2, which the server does not redirect.
 */
(function () {
    'use strict';

    const LOG = '[Mucronix Shorts Redirect]';
    const SHORTS = /^\/shorts\/([\w-]{6,})\/?$/;

    const PENDING_KEY = 'mucronixShorts:pending'; // sessionStorage: the redirect in progress
    const BOUNCED_KEY = 'mucronixShorts:bouncedAt'; // localStorage: when YouTube last sent us back
    const PENDING_TTL = 20 * 1000;
    const BOUNCED_TTL = 12 * 60 * 60 * 1000; // then page loads are tried again
    const START_TIMEOUT = 2000; // for YouTube to start our navigation
    const FINISH_TIMEOUT = 15000; // for YouTube to finish it
    const BUSY_LIMIT = 10000; // a navigation older than this no longer blocks ours

    // ---------- Addresses ----------

    // {id, path} for a link to a Short on YouTube, otherwise null
    function parseShort(href) {
        let url;
        try { url = new URL(href, location.origin); } catch { return null; }
        if (!/(^|\.)youtube\.com$/.test(url.hostname)) return null;
        const m = url.pathname.match(SHORTS);
        if (!m) return null;
        const t = url.searchParams.get('t');
        return { id: m[1], path: `/watch?v=${m[1]}${t ? `&t=${encodeURIComponent(t)}` : ''}` };
    }

    function isWatching(id) {
        return location.pathname === '/watch' && new URLSearchParams(location.search).get('v') === id;
    }

    // ---------- Storage (may be blocked by the browser) ----------

    function read(store, key) {
        try { return JSON.parse(window[store].getItem(key)); } catch { return null; }
    }
    function write(store, key, value) {
        try { window[store].setItem(key, JSON.stringify(value)); return true; } catch { return false; }
    }
    function remove(store, key) {
        try { window[store].removeItem(key); } catch { /* nothing to remove */ }
    }

    let bouncedHere = false;
    function isBounced() {
        const at = read('localStorage', BOUNCED_KEY);
        return bouncedHere || (typeof at === 'number' && Math.abs(Date.now() - at) < BOUNCED_TTL);
    }

    // ---------- Way 1: page load ----------

    // Returns false when the redirect could end in an endless loop
    function loadWatchPage(short, keepHistory) {
        if (isBounced()) return false;
        // No note about the redirect means no way to notice a loop
        if (!write('sessionStorage', PENDING_KEY, { id: short.id, at: Date.now() })) return false;
        if (keepHistory) location.assign(short.path);
        else location.replace(short.path);
        return true;
    }

    // Did YouTube just send us back from /watch to the same Short?
    function noticeBounce(short) {
        const pending = read('sessionStorage', PENDING_KEY);
        remove('sessionStorage', PENDING_KEY);
        if (!short || !pending || pending.id !== short.id) return;
        if (Date.now() - pending.at > PENDING_TTL) return;
        bouncedHere = true;
        write('localStorage', BOUNCED_KEY, Date.now());
        console.info(LOG, 'YouTube returned the video to the Shorts player, switching to in-page navigation.');
    }

    // ---------- Way 2: in-page navigation ----------

    let appReady = false; // YouTube's app has finished its first navigation
    let busySince = 0; // when YouTube's current navigation started, 0 = none
    let current = null; // our navigation: {short, started, fail, timer}
    let fromHistory = false; // the current navigation came from Back/Forward
    const gaveUp = new Set(); // videos YouTube refused to open, left in the Shorts player

    function findApp() {
        return document.querySelector('ytd-app, ytm-app');
    }

    function appIsIdle() {
        const app = findApp();
        if (!app || !appReady || current) return false;
        if (busySince && Date.now() - busySince < BUSY_LIMIT) return false;
        // The mobile site can do this only after the page has fully loaded
        return app.localName !== 'ytm-app' || document.readyState === 'complete';
    }

    function finish(ok) {
        const { timer, fail, short } = current;
        clearTimeout(timer);
        current = null;
        if (!ok) fail(short);
    }

    function openInPage(short, fail) {
        const app = findApp();
        const endpoint = {
            commandMetadata: {
                webCommandMetadata: { url: short.path, webPageType: 'WEB_PAGE_TYPE_WATCH', rootVe: 3832 },
            },
            watchEndpoint: { videoId: short.id },
        };
        const seconds = parseInt(new URLSearchParams(short.path.split('?')[1]).get('t'), 10);
        if (seconds > 0) endpoint.watchEndpoint.startTimeSeconds = seconds;

        current = { short, fail, started: false };
        current.timer = setTimeout(() => {
            if (isWatching(short.id)) finish(true);
            else if (!current.started) finish(false);
            else current.timer = setTimeout(() => finish(isWatching(short.id)), FINISH_TIMEOUT);
        }, START_TIMEOUT);

        if (app.localName === 'ytm-app') {
            window.dispatchEvent(new CustomEvent('navigate', { detail: { href: short.path, endpoint } }));
        } else {
            app.dispatchEvent(new CustomEvent('yt-navigate', { detail: { endpoint }, bubbles: true, composed: true }));
        }
    }

    // ---------- Back and Forward ----------

    // After way 2 from a Short's own page the tab's history is "/shorts/ID, /watch".
    // Back would lead into the Shorts player, so the Short's entry is stepped over.
    const stepOver = new Set();
    let direction = 0; // -1 = Back, 1 = Forward, 0 = neither or unknown

    window.navigation?.addEventListener('currententrychange', (e) => {
        direction = e.navigationType === 'traverse'
            ? Math.sign(window.navigation.currentEntry.index - e.from.index)
            : 0;
    });

    function onPopState(e) {
        const short = parseShort(location.href);
        if (short && stepOver.has(short.id) && direction) {
            e.stopImmediatePropagation();
            if (direction < 0) history.back();
            else history.forward();
            return;
        }
        fromHistory = true;
    }

    // ---------- When to act ----------

    // We are on a Short: open it in the normal player
    function leaveShort() {
        const short = parseShort(location.href);
        if (!short || gaveUp.has(short.id) || !appIsIdle()) return;
        if (history.length > 1) stepOver.add(short.id); // otherwise there is nothing to go back to
        openInPage(short, () => {
            stepOver.delete(short.id);
            if (parseShort(location.href)?.id !== short.id) return; // the viewer has moved on
            if (loadWatchPage(short)) return;
            gaveUp.add(short.id);
            console.info(LOG, 'YouTube did not open this video in the normal player:', short.id);
        });
    }

    function onNavigateStart(url) {
        busySince = Date.now();
        if (!current || typeof url !== 'string') return;
        const next = new URL(url, location.origin);
        if (next.pathname === '/watch' && next.searchParams.get('v') === current.short.id) {
            current.started = true;
        } else if (parseShort(url)?.id !== current.short.id) {
            // The viewer went somewhere else, do not drag them back
            clearTimeout(current.timer);
            current = null;
        }
    }

    function onNavigateFinish() {
        appReady = true;
        busySince = 0;
        if (current && isWatching(current.short.id)) finish(true);
        const back = fromHistory;
        fromHistory = false;
        // Back/Forward to a Short: leave the viewer there, otherwise Back would never work
        if (!back) leaveShort();
    }

    // 1. A Short opened directly
    const direct = parseShort(location.href);
    noticeBounce(direct);
    // Back/Forward from another page: leave the viewer there, as in onNavigateFinish
    fromHistory = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
    if (direct && !fromHistory && loadWatchPage(direct)) return;

    // 2. A click on a Short inside YouTube, caught before YouTube sees it
    window.addEventListener('click', (e) => {
        if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        const link = e.composedPath().find(el => el instanceof HTMLAnchorElement);
        if (!link || link.target === '_blank') return;
        const short = parseShort(link.href);
        if (!short) return;
        if (appIsIdle()) {
            openInPage(short, () => {
                // Better the Shorts player than a click that does nothing
                if (!loadWatchPage(short, true)) location.assign(`/shorts/${short.id}`);
            });
        } else if (!loadWatchPage(short, true)) {
            return; // YouTube opens the Short itself, step 3 takes over
        }
        e.preventDefault();
        e.stopImmediatePropagation();
    }, true);

    // 3. YouTube's own navigation: www, then m.youtube.com
    document.addEventListener('yt-navigate-start', e => onNavigateStart(e.detail?.url));
    document.addEventListener('yt-navigate-finish', onNavigateFinish);
    window.addEventListener('state-navigatestart', e => onNavigateStart(e.detail?.href));
    window.addEventListener('state-navigateend', onNavigateFinish);
    window.addEventListener('load', () => setTimeout(() => { if (!fromHistory) leaveShort(); }, 0));
    window.addEventListener('popstate', onPopState, true);
})();
