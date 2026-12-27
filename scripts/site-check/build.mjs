// Combines checks.json with the live hide rules in selectors.js, so the check
// always tests the rules as they are now. Writes one JSON file per site.
// Usage: node scripts/site-check/build.mjs <output-folder>
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
if (!out) { console.error('Usage: node scripts/site-check/build.mjs <output-folder>'); process.exit(1); }

const resources = path.join(here, '../../Shared (Extension)/Resources');
const read = file => fs.readFileSync(path.join(resources, file), 'utf8');
const context = vm.createContext({ window: {} });
vm.runInContext(`${read('selectors.js')}\n${read('shared_data.js')}
this.css = typeof cssSelectors !== 'undefined' ? cssSelectors : window.cssSelectors;
this.all = elementsThatCanBeHidden;`, context);

const checks = JSON.parse(fs.readFileSync(path.join(here, 'checks.json'), 'utf8'));
fs.mkdirSync(out, { recursive: true });
for (const [site, spec] of Object.entries(checks)) {
    const covered = new Set();
    for (const page of Object.values(spec.pages)) {
        for (const [key, check] of Object.entries(page.options)) {
            const option = key.split(':')[0]; // "youtubeViews:related" is a second check of youtubeViews
            check.css = context.css[`${option}CssOff`];
            if (!check.css) throw new Error(`No hide rule called ${option}CssOff in selectors.js`);
            covered.add(option);
        }
    }
    const file = path.join(out, `${site}.json`);
    fs.writeFileSync(file, JSON.stringify(spec));
    const missing = context.all.filter(o => o.startsWith(spec.site || site) && !covered.has(o));
    console.log(`${file}\n  pages: ${Object.keys(spec.pages).join(', ')}\n  no check for: ${missing.join(', ') || '(none)'}`);
}
