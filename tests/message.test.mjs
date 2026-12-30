import test from 'node:test';
import assert from 'node:assert/strict';
import { Browser } from './harness.mjs';

const wait = (b, s) => b.clock.advance(s * 1000);
const screen = t => t.window.document.getElementById('redd-focus-access-delay');
const look = el => [el.style.getPropertyValue('--focus-message-scale'), el.style.getPropertyValue('--focus-message-font'), el.classList.contains('has-message-font')];
const words = t => screen(t).querySelector('.redd-focus-access-delay-message').textContent;

test('message look: the original until changed, then the same on the delay and unlock screens', async () => {
    const b = new Browser({ redditAccessDelayStatus: true, xAccessDelayStatus: true });
    const t = await b.open('https://www.reddit.com/');
    assert.deepEqual(look(screen(t)), ['1', 'inherit', false]);
    const p = await b.popup();
    assert.equal(p.el('messageSize').value, 'medium');
    assert.equal(p.el('messageFont').value, 'standard');
    await p.type('messageSize', 'xlarge');
    await p.type('messageFont', 'serif');
    const expected = [String(1.7), look(screen(t))[1], true];
    assert.match(expected[1], /Georgia.*serif$/);
    assert.deepEqual(look(screen(t)), expected, 'also while the delay shows');
    assert.deepEqual(look(p.el('delay-message')), expected);
    assert.deepEqual(look(screen(await b.open('https://x.com/home'))), expected, 'every site');
    await p.type('messageSize', 'medium');
    await p.type('messageFont', 'standard');
    assert.ok(!('messageSize' in b.data.sync) && !('messageFont' in b.data.sync));
    assert.deepEqual(b.errors, []);
});

test('message look: italic and not bold at first, on both screens, and each can be switched', async () => {
    const b = new Browser({ redditAccessDelayStatus: true });
    const t = await b.open('https://www.reddit.com/');
    const p = await b.popup();
    const styles = () => [screen(t), p.el('delay-message')].map(el => el.style.getPropertyValue('--focus-message-style') + ' ' + el.style.getPropertyValue('--focus-message-weight'));
    assert.deepEqual(styles(), ['italic 400', 'italic 400']);
    assert.ok(p.el('messageItalicToggle').checked && !p.el('messageBoldToggle').checked);
    await p.click('messageItalicToggle');
    assert.equal(b.data.sync.messageItalic, false);
    assert.deepEqual(styles(), ['normal 400', 'normal 400']);
    await p.click('messageBoldToggle');
    assert.deepEqual(styles(), ['normal 700', 'normal 700']);
    p.close();
    const again = await b.popup();
    assert.ok(!again.el('messageItalicToggle').checked && again.el('messageBoldToggle').checked);
    await again.click('messageItalicToggle');
    await again.click('messageBoldToggle');
    assert.ok(!('messageItalic' in b.data.sync) && !('messageBold' in b.data.sync));
    assert.deepEqual(b.errors, []);
});

test('message look: unknown saved values fall back to the original', async () => {
    const b = new Browser({ redditAccessDelayStatus: true, messageSize: 'constructor', messageFont: 'red; x' });
    assert.deepEqual(look(screen(await b.open('https://www.reddit.com/'))), ['1', 'inherit', false]);
});

test('message look: can change while locked, but the message itself cannot', async () => {
    const b = new Browser({ redditAccessDelayStatus: true, allSettingsLocked: true });
    await b.open('https://www.reddit.com/');
    const p = await b.popup();
    assert.ok(p.el('defaultMessage').disabled && !p.el('messageSize').disabled && !p.el('messageFont').disabled && !p.el('previewDelayButton').disabled &&
        !p.el('messageItalicToggle').disabled && !p.el('messageBoldToggle').disabled);
    await p.type('messageSize', 'small');
    assert.equal(b.data.sync.messageSize, 'small');
});

test('preview: shows the current look, follows changes, and closes by button, click or Esc', async () => {
    const b = new Browser({ waitText: 'Why now?', defaultDelaySeconds: 25, messageSize: 'large' });
    const t = await b.open('https://example.com/');
    const p = await b.popup();
    await p.click('previewDelayButton');
    assert.equal(words(t), 'Why now?');
    assert.equal(look(screen(t))[0], '1.35');
    assert.match(screen(t).textContent, /25.*press Esc/);
    assert.equal(p.el('previewDelayButton').textContent, 'Close preview');
    await wait(b, 40);
    assert.match(screen(t).textContent, /25/, 'does not count down');
    assert.ok(t.playing, 'videos play on');
    await p.type('defaultMessage', 'Really?');
    await p.type('messageFont', 'typewriter');
    await p.click('messageBoldToggle');
    assert.equal(screen(t).style.getPropertyValue('--focus-message-weight'), '700');
    assert.equal(words(t), 'Really?');
    assert.match(look(screen(t))[1], /monospace$/);
    await p.click('previewDelayButton');
    assert.equal(screen(t), null);
    assert.equal(p.el('previewDelayButton').textContent, 'Preview');

    await p.click('previewDelayButton');
    screen(t).click();
    assert.equal(screen(t), null);
    p.close();
    const again = await b.popup();
    await again.click('previewDelayButton');
    const typed = [];
    t.window.document.addEventListener('keydown', e => typed.push(e.key));
    for (const key of ['a', 'Escape', 'b']) t.window.document.body.dispatchEvent(new t.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    assert.equal(screen(t), null);
    assert.deepEqual(typed, ['b'], 'the page only gets keys after it closes');
    assert.deepEqual(Object.keys(b.data.session), [], 'no free time was started');
    assert.deepEqual(b.errors, []);
});

test('preview: leaves the real delay and its free time alone', async () => {
    const b = new Browser({ redditAccessDelayStatus: true });
    const t = await b.open('https://www.reddit.com/');
    let p = await b.popup();
    await p.click('previewDelayButton');
    assert.match(p.toast(), /right now/);
    assert.ok(b.paused(t) && !t.playing, 'the real delay goes on');
    await wait(b, 11);
    const since = JSON.stringify(b.data.session);
    await p.click('previewDelayButton');
    assert.match(screen(t).textContent, /Preview/);
    assert.equal(JSON.stringify(b.data.session), since);
    await wait(b, 121);
    assert.ok(b.paused(t) && !/Preview/.test(screen(t).textContent), 'the real delay takes over on time');
    await wait(b, 11);
    assert.ok(!b.paused(t));
    assert.deepEqual(b.errors, []);
});

test('preview: says so where Focus cannot run', async () => {
    const b = new Browser({});
    const t = await b.open('https://chromewebstore.google.com/');
    const p = await b.popup();
    t.listeners.clear();
    await p.click('previewDelayButton');
    assert.match(p.toast(), /can't show on this page/);
    assert.equal(p.el('previewDelayButton').textContent, 'Preview');
});
