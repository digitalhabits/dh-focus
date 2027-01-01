/*
 * Setting up a class on the real page (Digital Habits: Classroom).
 *
 * A teacher making a class on the Classroom website can open an allowed website
 * here, choose what to hide while seeing the result, and save it to that class:
 * our ready-made parts where we have them, or anything they pick. The
 * class keeps the choice; the teacher's own Focus settings are never changed, and
 * the Classroom page is only told what they hide on the websites the class allows. background.js opens the tab and carries the answer back.
 *
 * On the Classroom page we only pass messages on. On the website we show a bar,
 * and only in the tab that was opened for this. content.js does the hiding.
 */
(function () {
    const PAGE = 'dh-classroom', FOCUS = 'dh-focus';

    // The live site, or a local copy of it when Focus runs unpacked.
    function isClassroomSite() {
        if (location.origin === 'https://classroom.digitalhabits.org') return true;
        return !chrome.runtime.getManifest().update_url && /^http:\/\/(localhost|127\.0\.0\.1):39\d\d$/.test(location.origin);
    }

    function ask(message) {
        return new Promise(resolve => {
            try {
                chrome.runtime.sendMessage(message, answer => resolve(chrome.runtime.lastError ? null : answer));
            } catch (e) {
                resolve(null); // Focus was updated or removed while the page was open.
            }
        });
    }

    // --- The Classroom page ---

    function bridge() {
        const tell = message => window.postMessage({ source: FOCUS, ...message }, location.origin);
        const waiting = new Map();
        const hello = async () => {
            if (await ask({ type: 'classSetupHello' })) tell({ type: 'ready' });
        };
        window.addEventListener('message', async event => {
            const message = event.data;
            if (event.source !== window || !message || message.source !== PAGE) return;
            if (message.type === 'hello') hello();
            if (message.type === 'own') tell({ type: 'own', parts: await ask({ type: 'classSetupOwn', sites: message.sites }) || [] });
            if (message.type === 'setup') {
                const { id, name, lang, site, siteName, options, parts } = message;
                if (!await ask({ type: 'classSetupOpen', id, name, lang, site, siteName, options, parts })) tell({ type: 'failed', id });
            }
            // The page took the choice, so the tab may close.
            if (message.type === 'got' && waiting.has(message.id)) waiting.get(message.id)(true);
        });
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (!message || message.type !== 'classSetupSaved') return;
            const done = ok => { waiting.delete(message.id); sendResponse(ok); };
            waiting.set(message.id, done);
            setTimeout(() => waiting.has(message.id) && done(false), 1500);
            tell({ type: 'saved', id: message.id, parts: message.parts });
            return true;
        });
        hello();
    }

    // --- The bar on the website ---

    const COPY = {
        en: {
            title: (name, site) => `What should ${name} hide on ${site}?`, noName: 'this class',
            lead: 'This is how students will see it. Your personal Focus settings don’t change.',
            pick: 'Pick on the page', picked: 'Picked on the page', pickHint: 'Click “Pick on the page”, then click what students shouldn’t see.',
            save: 'Save to the class', cancel: 'Cancel', fold: 'Fold away', unfold: 'Show choices', saving: 'Saving…',
            failed: 'That didn’t save. Is the classroom still open in your other tab?',
        },
        da: {
            title: (name, site) => `Hvad skal ${name} skjule på ${site}?`, noName: 'klassen',
            lead: 'Sådan kommer eleverne til at se den. Dine personlige indstillinger i Focus ændres ikke.',
            pick: 'Vælg på siden', picked: 'Valgt på siden', pickHint: 'Klik på “Vælg på siden”, og klik så på det, eleverne ikke skal se.',
            save: 'Gem til klassen', cancel: 'Annullér', fold: 'Fold sammen', unfold: 'Vis valg', saving: 'Gemmer …',
            failed: 'Det blev ikke gemt. Er klasseværelset stadig åbent i din anden fane?',
        },
    };

    // The same no-entry sign as in our popup (--selector-icon-ban in popup.css),
    // so it is plain that choosing something hides it.
    const BAN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23b4432e' stroke-width='2.5' stroke-linecap='round'><circle cx='12' cy='12' r='10'/><line x1='4.93' y1='4.93' x2='19.07' y2='19.07'/></svg>")`;

    const STYLE = `
        :host { all: initial; }
        .bar { position: fixed; inset: auto 0 0 0; z-index: 2147483647; box-sizing: border-box; padding: 16px 24px;
            max-height: 60vh; overflow: auto;
            background: #f5f1ea; color: #1b3d4a; border-top: 1px solid #d2d4d0; box-shadow: 0 -4px 20px rgba(0, 0, 0, .18);
            font: 14px/1.45 Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; }
        h2 { margin: 0; font-size: 17px; font-weight: 600; }
        p { margin: 2px 0 14px; color: #586f77; }
        .head { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; }
        button.fold { padding: 4px 0; border: 0; background: none; color: #005d53; white-space: nowrap; }
        .bar.folded > :not(.head) { display: none; }
        .parts { display: flex; flex-wrap: wrap; gap: 10px 22px; }
        .parts:empty { display: none; }
        .parts .group { flex-basis: 100%; margin: 4px 0 -4px; font-size: 13px; font-weight: 600; }
        .parts .group:first-child { margin-top: 0; }
        .parts + .hint { margin: 0; }
        label { display: inline-flex; align-items: center; gap: 9px; font-size: 15px; cursor: pointer; user-select: none; }
        input { appearance: none; -webkit-appearance: none; flex: none; margin: 0; width: 18px; height: 18px; cursor: pointer;
            border: 1px solid #b9bfbd; border-radius: 3px; background: #fff center / 88% no-repeat; }
        input:checked { background-image: ${BAN}; }
        input:focus-visible, button:focus-visible { outline: 3px solid #005d53; outline-offset: 2px; }
        .buttons { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
        .buttons .cancel { margin-left: auto; }
        button { font: inherit; font-weight: 600; padding: 9px 16px; border-radius: 8px; border: 1px solid #1b3d4a; background: #fff; color: #1b3d4a; cursor: pointer; }
        button.save { background: #005d53; border-color: #005d53; color: #fff; }
        button:disabled { opacity: .6; cursor: default; }
        .error { margin: 10px 0 0; color: #8f3424; font-weight: 600; }
        .error:empty { display: none; }`;

    function make(tag, props = {}, ...children) {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    }

    const same = (a, b) => a.site === b.site && a.item === b.item && a.selector === b.selector;

    function showBar(setup) {
        const t = COPY[setup.lang] || COPY.en;
        const title = t.title(setup.name || t.noName, setup.siteName);
        const host = make('div', { id: 'dh-class-setup' });
        const root = host.attachShadow({ mode: 'open' });
        // Our ready-made parts first, then what was picked.
        const rows = [];
        const list = make('div', { className: 'parts' });
        const hint = make('p', { className: 'hint', textContent: t.pickHint });
        let group = '';
        const add = (part, checked) => {
            // The headings of our popup, and one for what was picked.
            const heading = part.item ? part.group || '' : setup.options.length ? t.picked : '';
            if (heading !== group) list.append(make('p', { className: 'group', textContent: heading }));
            group = heading;
            const box = make('input', { type: 'checkbox', checked });
            rows.push({ part, box });
            list.append(make('label', {}, box, part.name));
            hint.hidden = true;
        };
        const chosen = () => rows.filter(row => row.box.checked).map(({ part: { group: _, ...part } }) => part);
        const show = () => {
            globalThis.dhPreviewClass(chosen());
            // Going to another page of the site starts the bar again; keep the choice.
            ask({ type: 'classSetupKeep', parts: chosen() });
        };
        for (const option of setup.options) add(option, setup.parts.some(part => same(part, option)));
        for (const part of setup.parts) if (!setup.options.some(option => same(part, option))) add(part, true);

        const error = make('p', { className: 'error' });
        error.setAttribute('role', 'alert');
        const pick = make('button', { type: 'button', textContent: t.pick });
        const save = make('button', { type: 'button', className: 'save', textContent: t.save });
        const cancel = make('button', { type: 'button', className: 'cancel', textContent: t.cancel });
        // Out of the way of what is at the bottom of the page.
        const fold = make('button', { type: 'button', className: 'fold', textContent: t.fold });
        fold.setAttribute('aria-expanded', 'true');
        const bar = make('section', { className: 'bar' },
            make('div', { className: 'head' }, make('h2', { textContent: title }), fold),
            make('p', { textContent: t.lead }), list, hint,
            make('div', { className: 'buttons' }, pick, cancel, save),
            error);
        bar.setAttribute('aria-label', title);
        root.append(make('style', { textContent: STYLE }), bar);
        // Some sites have keyboard shortcuts for nearly every key.
        for (const type of ['keydown', 'keyup', 'keypress']) root.addEventListener(type, event => event.stopPropagation());

        root.addEventListener('change', show);
        pick.addEventListener('click', () => {
            host.style.display = 'none';
            globalThis.dhPickForClass(picked => {
                host.style.display = '';
                if (picked) {
                    const part = { site: location.hostname.replace(/^(www|m)\./, ''), ...picked };
                    const known = rows.find(row => same(row.part, part));
                    if (known) known.box.checked = true;
                    else add(part, true);
                    show();
                }
                pick.focus();
            });
        });
        fold.addEventListener('click', () => {
            const folded = bar.classList.toggle('folded');
            fold.textContent = folded ? t.unfold : t.fold;
            fold.setAttribute('aria-expanded', String(!folded));
        });
        cancel.addEventListener('click', () => ask({ type: 'classSetupClose' }));
        save.addEventListener('click', async () => {
            save.disabled = true;
            save.textContent = t.saving;
            error.textContent = '';
            // On success the tab closes and the teacher is back at the class.
            if (await ask({ type: 'classSetupSave', parts: chosen() })) return;
            save.disabled = false;
            save.textContent = t.save;
            error.textContent = t.failed;
        });
        const mount = () => { if (!host.isConnected && document.body) document.body.append(host); };
        mount();
        setInterval(mount, 500);
    }

    async function setUpHere() {
        // Set only while a teacher is choosing, so other pages ask nothing.
        const { classSetupOpen } = await chrome.storage.local.get('classSetupOpen');
        const setup = classSetupOpen && await ask({ type: 'classSetupGet' });
        // Following a link out of the website leaves the choosing behind.
        const here = `.${location.hostname}`;
        if (!setup || !(here.endsWith(`.${setup.site}`) || setup.options.some(option => here.endsWith(`.${option.site}`)))) return;
        globalThis.dhPreviewClass(setup.parts);
        showBar(setup);
    }

    if (isClassroomSite()) bridge();
    else setUpHere();
})();
