import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Browser } from './harness.mjs';

test('number boxes and menus: one size each, with centred text', async () => {
    const b = new Browser({ redditAccessDelayStatus: true });
    await b.open('https://www.reddit.com/');
    const p = await b.popup();
    const style = p.window.document.createElement('style');
    style.textContent = fs.readFileSync(new URL('../Shared (Extension)/Resources/popup.css', import.meta.url), 'utf8');
    p.window.document.head.append(style);
    const all = selector => [...p.window.document.querySelectorAll(selector)];
    const boxes = all('input[type="number"]');
    const menus = all('.settings-select-trigger');
    assert.equal(boxes.length, 5);
    assert.ok(['themeSelectTrigger', 'messageSize', 'messageFont'].every(id => menus.some(el => el.id === id)));
    for (const [els, width, fontSize] of [[boxes, '64px', '16px'], [menus, '120px', '15px']]) for (const el of els) {
        const look = p.window.getComputedStyle(el);
        // The Theme menu is a flex button, so that is what centres it.
        const centred = el.tagName === 'BUTTON' ? look.justifyContent : { SELECT: look.textAlignLast, INPUT: look.textAlign }[el.tagName];
        assert.deepEqual([look.width, look.fontSize, centred], [width, fontSize, 'center'], el.id);
    }
    assert.deepEqual(b.errors, []);
});
