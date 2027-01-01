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
                const { id, name, lang, site, siteName, options, quick, parts } = message;
                if (!await ask({ type: 'classSetupOpen', id, name, lang, site, siteName, options, quick, parts })) tell({ type: 'failed', id });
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
            title: name => `What should ${name} hide?`, noName: 'this class',
            lead: 'This is how students will see this website. Your personal Focus settings don’t change.',
            pickHint: 'Click “Pick…”, then click what students shouldn’t see.',
            save: 'Save to the class', cancel: 'Cancel', fold: 'Fold away', unfold: 'Show choices', saving: 'Saving…',
            away: 'Not on this page right now', failed: 'That didn’t save. Is the classroom still open in your other tab?',
        },
        da: {
            title: name => `Hvad skal ${name} skjule?`, noName: 'klassen',
            lead: 'Sådan kommer eleverne til at se denne hjemmeside. Dine personlige indstillinger i Focus ændres ikke.',
            pickHint: 'Klik på “Vælg …”, og klik så på det, eleverne ikke skal se.',
            save: 'Gem til klassen', cancel: 'Annullér', fold: 'Fold sammen', unfold: 'Vis valg', saving: 'Gemmer …',
            away: 'Ikke på denne side lige nu', failed: 'Det blev ikke gemt. Er klasseværelset stadig åbent i din anden fane?',
        },
    };

    // The same no-entry sign as in our popup (--selector-icon-ban in popup.css),
    // so it is plain that choosing something hides it.
    const BAN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23b4432e' stroke-width='2.5' stroke-linecap='round'><circle cx='12' cy='12' r='10'/><line x1='4.93' y1='4.93' x2='19.07' y2='19.07'/></svg>")`;

    // As our popup (popup.css), and where it opens: what a teacher learns here
    // is how Focus works. It has to be on the page, since the browser closes the
    // popup at the first click outside it.
    const STYLE = `
        :host { all: initial; }
        .bar { position: fixed; inset: 12px 12px auto auto; z-index: 2147483647; box-sizing: border-box; width: 320px;
            max-width: calc(100vw - 24px); max-height: calc(100vh - 24px); display: flex; flex-direction: column;
            background: #f5f1ea; color: #1b3d4a; border: 1px solid #d2d4d0; border-radius: 10px; box-shadow: 0 8px 30px rgba(0, 0, 0, .28);
            font: 15px/1.4 "Schibsted Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; }
        .head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 14px 16px 0;
            cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
        .moving .head { cursor: grabbing; }
        h2 { margin: 0; font: 700 20px/1.25 Georgia, "Times New Roman", serif; overflow-wrap: anywhere; }
        .what { padding: 6px 16px 12px; border-bottom: 1px solid #d2d4d0; }
        p { margin: 2px 0 0; font-size: 13px; color: #586f77; }
        .what strong { display: block; }
        button.fold { flex: none; padding: 4px 0; border: 0; background: none; color: #005d53; font-size: 13px; }
        .bar.folded > :not(.head) { display: none; }
        .bar.folded .head { padding-bottom: 14px; }
        .choices { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 12px 16px; }
        .start { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-weight: 700; }
        .parts { display: grid; gap: 8px; margin-top: 10px; }
        .parts:empty { display: none; }
        .parts .group { margin: 8px 0 -2px; font-size: 13px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #47616a; }
        .parts .group:first-child { margin-top: 0; }
        .hint { margin-top: 10px; }
        label { display: flex; align-items: center; gap: 9px; cursor: pointer; user-select: none; }
        small { display: block; font-size: 12px; line-height: 1.3; color: #586f77; }
        small[hidden] { display: none; }
        input { appearance: none; -webkit-appearance: none; flex: none; margin: 0; width: 18px; height: 18px; cursor: pointer;
            border: 1px solid #b9bfbd; border-radius: 3px; background: #fff center / 88% no-repeat; }
        input:checked { background-image: ${BAN}; }
        input:indeterminate { background: linear-gradient(#b4432e, #b4432e) center / 10px 2.5px no-repeat #fff; }
        .quick { font-weight: 600; }
        input:focus-visible, button:focus-visible { outline: 3px solid #005d53; outline-offset: 2px; }
        .buttons { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 16px 14px; border-top: 1px solid #d2d4d0; }
        button { font: inherit; font-weight: 600; padding: 8px 14px; border-radius: 8px; border: 1px solid #1b3d4a; background: #fff; color: #1b3d4a; cursor: pointer; }
        button.pick { border-color: #d2d4d0; }
        button.save { background: #005d53; border-color: #005d53; color: #fff; }
        button:disabled { opacity: .6; cursor: default; }
        .error { margin: 0; padding: 0 16px 14px; color: #8f3424; font-weight: 600; }
        .error:empty { display: none; }`;

    function make(tag, props = {}, ...children) {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    }

    const same = (a, b) => a.site === b.site && a.item === b.item && a.selector === b.selector;

    function showBar(setup) {
        const t = COPY[setup.lang] || COPY.en;
        focusLanguage = setup.lang; // The picker's own words (translations.js) as the class's page.
        const title = t.title(setup.name || t.noName);
        const host = make('div', { id: 'dh-class-setup' });
        const root = host.attachShadow({ mode: 'open' });
        // Our ready-made parts first, then what was picked.
        const rows = [];
        const picks = make('div', { className: 'parts' });
        const list = make('div', { className: 'parts' });
        // Ticks the ones it stands for, which are in the list as well.
        const quickBox = make('input', { type: 'checkbox' });
        const quick = make('div', { className: 'parts' });
        const quickRows = () => rows.filter(row => setup.quick.items.includes(row.part.item));
        if (setup.quick) quick.append(make('label', { className: 'quick' }, quickBox, setup.quick.name));
        quickBox.addEventListener('change', () => quickRows().forEach(row => { row.box.checked = quickBox.checked; }));
        const showQuick = () => {
            if (!setup.quick) return;
            const on = quickRows().filter(row => row.box.checked).length;
            quickBox.checked = on > 0 && on === quickRows().length;
            quickBox.indeterminate = on > 0 && !quickBox.checked;
        };
        const hint = make('p', { className: 'hint', textContent: t.pickHint });
        let group = '';
        const add = (part, checked) => {
            // With the headings of our popup, which also has the picks first.
            const into = part.item ? list : picks;
            const heading = part.item ? part.group || '' : tr('Your picks');
            if (part.item ? heading !== group : !picks.children.length) into.append(make('p', { className: 'group', textContent: heading }));
            if (part.item) group = heading;
            const box = make('input', { type: 'checkbox', checked });
            const note = make('small', { textContent: t.away, hidden: true });
            rows.push({ part, box, note });
            into.append(make('label', {}, box, make('span', {}, part.names ? part.names[pageLanguage(document.documentElement.lang)] : part.name, note)));
            hint.hidden = true;
        };
        const chosen = () => rows.filter(row => row.box.checked).map(({ part: { group: _, names: __, ...part } }) => part);
        // Otherwise a tick seems to do nothing: a part can be on another page,
        // or be something that the website only shows at times.
        const sayWhatIsAway = () => rows.forEach(({ part, box, note }) => {
            note.hidden = !box.checked || globalThis.dhIsOnPage(part);
        });
        const show = () => {
            globalThis.dhPreviewClass(chosen());
            showQuick();
            sayWhatIsAway();
            // Going to another page of the site starts the bar again; keep the choice.
            ask({ type: 'classSetupKeep', parts: chosen() });
        };
        for (const option of setup.options) add(option, setup.parts.some(part => same(part, option)));
        for (const part of setup.parts) if (!setup.options.some(option => same(part, option))) add(part, true);

        const error = make('p', { className: 'error' });
        error.setAttribute('role', 'alert');
        const pick = make('button', { type: 'button', className: 'pick', textContent: tr('Pick…') });
        const save = make('button', { type: 'button', className: 'save', textContent: t.save });
        const cancel = make('button', { type: 'button', className: 'cancel', textContent: t.cancel });
        // Out of the way of what is at the bottom of the page.
        const fold = make('button', { type: 'button', className: 'fold', textContent: t.fold });
        fold.setAttribute('aria-expanded', 'true');
        const bar = make('section', { className: 'bar' },
            make('div', { className: 'head' }, make('h2', { textContent: setup.siteName }), fold),
            make('div', { className: 'what' }, make('strong', { textContent: title }), make('p', { textContent: t.lead })),
            make('div', { className: 'choices' }, make('div', { className: 'start' }, tr('Hide distractions'), pick), picks, quick, list, hint),
            make('div', { className: 'buttons' }, cancel, save),
            error);
        bar.setAttribute('aria-label', title);
        root.append(make('style', { textContent: STYLE }), bar);
        // Some sites have keyboard shortcuts for nearly every key.
        for (const type of ['keydown', 'keyup', 'keypress']) root.addEventListener(type, event => event.stopPropagation());

        // Dragged by its top, away from what the teacher wants to see or click.
        // Always wholly in view, also after unfolding or making the window smaller.
        const head = bar.querySelector('.head');
        let at = setup.at; // { x, y } once it was moved
        const place = () => {
            if (!at) return;
            const fit = (value, room) => Math.max(12, Math.min(value, room - 12));
            bar.style.inset = `${fit(at.y, innerHeight - bar.offsetHeight)}px auto auto ${fit(at.x, document.documentElement.clientWidth - bar.offsetWidth)}px`;
        };
        head.addEventListener('pointerdown', event => {
            if (event.button !== 0 || event.target === fold) return;
            const from = bar.getBoundingClientRect(), dx = event.clientX - from.left, dy = event.clientY - from.top;
            const move = ({ clientX, clientY }) => { at = { x: clientX - dx, y: clientY - dy }; place(); };
            const end = () => {
                head.removeEventListener('pointermove', move);
                bar.classList.remove('moving');
                // Where it is, not where the pointer went; kept for the site's other pages.
                const { left, top } = bar.getBoundingClientRect();
                if (at) { at = { x: left, y: top }; ask({ type: 'classSetupKeep', at }); }
            };
            head.setPointerCapture(event.pointerId);
            bar.classList.add('moving');
            head.addEventListener('pointermove', move);
            head.addEventListener('lostpointercapture', end, { once: true });
        });
        window.addEventListener('resize', place);

        root.addEventListener('change', show);
        pick.addEventListener('click', () => {
            host.style.display = 'none';
            globalThis.dhPickForClass(picked => {
                host.style.display = '';
                place();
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
            place();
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
        const mount = () => {
            if (host.isConnected || !document.body) return;
            document.body.append(host);
            place();
        };
        mount();
        showQuick();
        sayWhatIsAway();
        setInterval(mount, 500);
        setInterval(sayWhatIsAway, 2000);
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
