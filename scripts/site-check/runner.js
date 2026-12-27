// Paste into the page with the browser's JavaScript tool, after giving the
// #dhCheck file input the site's JSON file. Set PAGE first. Reports counts only.
const PAGE = 'home';
// The JSON is kept in this tab's sessionStorage, so later pages on the same site need no new upload.
const input = document.getElementById('dhCheck');
if (input) { sessionStorage.dhCheck = await input.files[0].text(); input.remove(); }
const spec = JSON.parse(sessionStorage.dhCheck), page = spec.pages[PAGE];
// Switch off Focus's own styles, and the Calm LinkedIn extension, on this page only.
document.querySelectorAll('style[id$="Style"]').forEach(s => { s.media = 'not all'; });
document.documentElement.removeAttribute('data-lt');
const add = css => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); return s; };
const base = add(spec.unhide || '');
const boxed = e => e.getClientRects().length > 0; // in the layout, even inside a folded sidebar group
const seen = e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && boxed(e);
const find = (css, text, shown = seen) => [...document.querySelectorAll(css)].filter(e => shown(e) && (!text || new RegExp(text, 'i').test(e.textContent.trim())));
const report = {};
for (const [option, c] of Object.entries(page.options)) {
    const keeps = { ...page.keep, ...c.keepAll }, before = {};
    for (const k in keeps) before[k] = find(keeps[k]).length;
    const shown = c.collapsed ? boxed : seen;
    const targets = find(c.target, c.text, shown).filter(e => !c.background || getComputedStyle(e).backgroundColor === c.background), bg = targets.map(e => getComputedStyle(e).backgroundColor);
    const style = add(c.css);
    const left = c.mode === 'background' ? targets.filter((e, i) => getComputedStyle(e).backgroundColor === bg[i]).length : targets.filter(shown).length;
    const lost = Object.keys(keeps).filter(k => { const n = find(keeps[k]).length; return before[k] && (c.keepAll?.[k] ? n < before[k] : !n); });
    const noKeep = Object.keys(keeps).filter(k => !before[k]);
    style.remove();
    report[option] = (!targets.length ? "COULDN'T CHECK (not on page)" : left || lost.length ? 'BROKEN' : 'works') + ` | found ${targets.length}, still showing ${left}` + (lost.length ? ` | also hid: ${lost.join(', ')}` : '') + (noKeep.length ? ` | not found: ${noKeep.join(', ')}` : '');
}
base.remove();
report
