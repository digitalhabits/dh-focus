// A small stand-in for a browser: real popup.html/popup.js, content.js and
// background.js, with fake chrome.* APIs and a clock the tests move forward.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const RES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'Shared (Extension)', 'Resources');
const read = file => fs.readFileSync(path.join(RES, file), 'utf8');
const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

class Clock {
    now = Date.UTC(2026, 11, 30, 12); jobs = new Map(); id = 1;
    add(fn, ms, args, every) { const id = this.id++; this.jobs.set(id, { fn, at: this.now + Math.max(0, ms || 0), every: every ? Math.max(1, ms) : 0, args }); return id; }
    async advance(ms) {
        const end = this.now + ms;
        await flush();
        for (;;) {
            const due = [...this.jobs].filter(([, j]) => j.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
            if (!due) break;
            const [id, job] = due;
            this.now = Math.max(this.now, job.at);
            if (job.every) job.at = this.now + job.every; else this.jobs.delete(id);
            job.fn(...job.args);
            await flush();
        }
        this.now = end;
        await flush();
    }
    install(target) {
        const clock = this, RealDate = Date;
        const own = new Set();
        target.setTimeout = (fn, ms, ...args) => { const id = clock.add(fn, ms, args); own.add(id); return id; };
        target.setInterval = (fn, ms, ...args) => { const id = clock.add(fn, ms, args, true); own.add(id); return id; };
        target.clearTimeout = target.clearInterval = id => clock.jobs.delete(id);
        target.requestAnimationFrame = fn => target.setTimeout(fn, 16);
        target.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [clock.now])); } static now() { return clock.now; } };
        return () => own.forEach(id => clock.jobs.delete(id));
    }
}

export class Browser {
    constructor(sync = {}) {
        this.clock = new Clock();
        this.data = { sync: clone(sync), local: { reddfocus_eula: { acceptedRevision: 1 } }, session: {} }; // test profile only
        this.changed = new Set(); this.background = new Set(); this.tabs = new Map(); this.nextTab = 1; this.active = null; this.errors = [];
        this.systemDark = false; this.themeListeners = new Set();
        this.startBackground();
    }
    area(name) {
        const later = (value, cb) => { const p = Promise.resolve().then(() => value); if (cb) p.then(cb); return p; };
        const write = (set, remove) => {
            const changes = {};
            for (const [k, v] of Object.entries(set)) { if (v === undefined) continue; if (JSON.stringify(this.data[name][k]) !== JSON.stringify(v)) changes[k] = { oldValue: this.data[name][k], newValue: clone(v) }; this.data[name][k] = clone(v); }
            for (const k of remove) if (k in this.data[name]) { changes[k] = { oldValue: this.data[name][k] }; delete this.data[name][k]; }
            if (Object.keys(changes).length) Promise.resolve().then(() => this.changed.forEach(l => l(changes, name)));
        };
        return {
            get: (keys, cb) => { const all = this.data[name]; const out = {}; for (const k of keys === null ? Object.keys(all) : [].concat(keys)) if (k in all) out[k] = clone(all[k]); return later(out, cb); },
            set: (obj, cb) => { write(obj, []); return later(undefined, cb); },
            remove: (keys, cb) => { write({}, [].concat(keys)); return later(undefined, cb); },
        };
    }
    chrome(own, sender) {
        const event = set => ({ addListener: l => { set.add(l); own.push(() => set.delete(l)); } });
        const none = { addListener() {} };
        const deliver = (listeners, message, from, cb) => Promise.resolve().then(() => {
            let done = false;
            const reply = value => { if (!done) { done = true; if (cb) Promise.resolve().then(() => cb(clone(value))); } };
            let open = false;
            listeners.forEach(l => { if (l(clone(message), from, reply) === true) open = true; });
            if (!open && !done && cb) reply(undefined);
        });
        const messages = sender === 'background' ? this.background : sender && sender.tab ? sender.tab.listeners : new Set();
        return {
            storage: { sync: this.area('sync'), local: this.area('local'), session: this.area('session'), onChanged: event(this.changed) },
            runtime: {
                id: 'test', lastError: undefined, getURL: p => 'chrome-extension://test/' + p, getManifest: () => JSON.parse(read('manifest.json')),
                sendMessage: (m, cb) => { deliver(this.background, m, sender && sender.tab ? { tab: { id: sender.tab.id, url: sender.tab.url } } : {}, cb); },
                onMessage: event(messages), onStartup: none,
            },
            tabs: {
                query: (q, cb) => cb([{ id: this.active.id, url: this.active.url }]),
                sendMessage: (id, m, cb) => { deliver(this.tabs.get(id).listeners, m, {}, cb); },
                onUpdated: none, onRemoved: event(this.removed ||= new Set()), update() {}, create() {}, reload() {},
            },
            management: { getSelf: async () => ({ installType: 'development' }) },
        };
    }
    startBackground() {
        const box = { console: { log() {}, info() {}, error: console.error }, URL, URLSearchParams, navigator: { userAgent: 'Chrome' }, crypto, fetch: () => { throw new Error('no network'); } };
        this.clock.install(box);
        box.chrome = this.chrome([], 'background');
        vm.runInNewContext(read('background.js'), box);
    }
    window(url, html, sender) {
        const cleanup = [];
        const virtualConsole = new VirtualConsole();
        virtualConsole.on('jsdomError', e => { if (!/Not implemented/.test(e.message)) this.errors.push(e.message + (e.detail?.stack || '')); });
        virtualConsole.on('error', e => this.errors.push(String(e)));
        const dom = new JSDOM(html, {
            url, runScripts: 'outside-only', virtualConsole,
            beforeParse: w => {
                cleanup.push(this.clock.install(w));
                w.chrome = this.chrome(cleanup, sender);
                w.matchMedia = query => {
                    const dark = /prefers-color-scheme: dark/.test(query), browser = this;
                    return {
                        get matches() { return dark && browser.systemDark; },
                        addEventListener(type, l) { if (dark) { browser.themeListeners.add(l); cleanup.push(() => browser.themeListeners.delete(l)); } },
                        addListener() {},
                    };
                };
                w.CSS = { escape: s => s };
                w.scrollTo = () => {};
            },
        });
        return { dom, close: () => { cleanup.forEach(f => f()); dom.window.close(); } };
    }
    /** Open an address in a tab: a new one, or the given one. */
    async open(url, tab) {
        if (tab) { tab.page.close(); tab.listeners.clear(); }
        else { tab = { id: this.nextTab++, listeners: new Set(), hidden: false }; this.tabs.set(tab.id, tab); }
        tab.url = url; this.active = tab;
        tab.page = this.window(url, '<body><h1 id="feed">feed</h1><input id="box"><video id="v"></video></body>', { tab });
        const w = tab.window = tab.page.dom.window;
        Object.defineProperty(w.document, 'visibilityState', { get: () => tab.hidden ? 'hidden' : 'visible' });
        const video = w.document.getElementById('v');
        tab.playing = true;
        Object.defineProperty(video, 'paused', { get: () => !tab.playing });
        video.pause = () => { tab.playing = false; };
        video.play = async () => { tab.playing = true; video.dispatchEvent(new w.Event('play')); };
        w.eval(['shared_data.js', 'selectors.js', 'content.js'].map(read).join('\n'));
        await this.clock.advance(50);
        return tab;
    }
    async show(tab, hidden) { tab.hidden = hidden; if (!hidden) this.active = tab; tab.window.document.dispatchEvent(new tab.window.Event('visibilitychange')); await this.clock.advance(10); }
    closeTab(tab) { tab.page.close(); this.tabs.delete(tab.id); this.removed.forEach(l => l(tab.id)); }
    async setSystemDark(dark) { this.systemDark = dark; this.themeListeners.forEach(l => l({ matches: dark })); await this.clock.advance(10); }
    paused(tab) { return !!tab.window.document.getElementById('redd-focus-access-delay'); }
    grey(tab) { return tab.window.document.documentElement.classList.contains('redd-focus-grayscale'); }
    /** Open the toolbar popup on the active tab. */
    async popup() {
        const page = this.window('https://popup.test/popup.html', read('popup.html').replace(/<script src.*?<\/script>/g, ''), null);
        const w = page.dom.window, d = w.document;
        w.eval(['shared_data.js', 'review_store_url.js', 'popup.js'].map(read).join('\n'));
        d.dispatchEvent(new w.Event('DOMContentLoaded'));
        await this.clock.advance(900);
        const el = id => d.getElementById(id);
        const settle = () => this.clock.advance(300);
        return {
            window: w, el, close: () => page.close(),
            click: async id => { (typeof id === 'string' ? el(id) : id).click(); await settle(); },
            type: async (id, value) => { el(id).value = value; el(id).dispatchEvent(new w.Event('input', { bubbles: true })); el(id).dispatchEvent(new w.Event('change', { bubbles: true })); await settle(); },
            card: async feature => { d.querySelector(`.feature-card[data-feature="${feature}"]`).click(); await settle(); },
            cardState: feature => d.querySelector(`.feature-card[data-feature="${feature}"] .feature-card-state`).textContent,
            turnOff: async n => { d.querySelectorAll('.feature-panel-off')[n].click(); await settle(); },
            toast: () => el('popup-toast')?.textContent || '',
        };
    }
}
