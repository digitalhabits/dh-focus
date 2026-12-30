import test from 'node:test';
import assert from 'node:assert/strict';
import { Browser } from './harness.mjs';

const wait = (b, s) => b.clock.advance(s * 1000);
const clean = b => assert.deepEqual(b.errors, []);
const pressed = p => p.el('settings-lock-btn').getAttribute('aria-pressed') === 'true';
const buttons = p => [...p.window.document.querySelectorAll('.lock-start-dialog > button')].map(el => el.id);
async function on(b, url) { await b.open(url); return b.popup(); }
async function lockSite(p) { await p.click('settings-lock-btn'); await p.click('lock-this-site'); }

test('this site only: locked here, while other sites and the defaults stay editable', async () => {
    const b = new Browser({ redditGrayscaleStatus: true, xGrayscaleStatus: true, waitTime: 20 });
    let p = await on(b, 'https://www.reddit.com/');
    await p.click('settings-lock-btn');
    assert.deepEqual(buttons(p), ['lock-this-site', 'lock-every-site', 'cancel-lock-start']);
    await p.click('cancel-lock-start');
    assert.ok(!pressed(p));
    await lockSite(p);
    assert.ok(pressed(p));
    assert.match(p.toast(), /this site.*20 seconds/);
    await p.card('grayscale');
    assert.equal(b.data.sync.redditGrayscaleStatus, true);
    assert.ok(p.el('useDefaultsToggle').disabled);
    for (const id of ['defaultDelayToggle', 'waitTime', 'exceptionSites']) assert.ok(!p.el(id).disabled, id);
    p.close();

    p = await on(b, 'https://x.com/');
    assert.ok(!pressed(p));
    await p.card('grayscale');
    assert.equal(b.data.sync.xGrayscaleStatus, false);
    p.close();

    p = await on(b, 'https://www.reddit.com/');
    await p.click('settings-lock-btn');
    assert.deepEqual(buttons(p), ['unlock-this-site', 'lock-every-site', 'cancel-lock-start']);
    await p.click('unlock-this-site');
    await wait(b, 18);
    assert.equal(b.data.sync.redditSettingsLocked, true, 'unlocking takes the wait');
    await wait(b, 4);
    assert.ok(!('redditSettingsLocked' in b.data.sync) && !('redditLockedValues' in b.data.sync));
    assert.ok(!pressed(p));
    await p.card('grayscale');
    assert.equal(b.data.sync.redditGrayscaleStatus, false);
    clean(b);
});

test('this site only: no way around it through the defaults, the wait or the exceptions', async () => {
    const b = new Browser({
        defaultDelayOn: true, defaultGreyscaleOn: true, defaultDelaySeconds: 40, defaultRepeatSeconds: 60,
        defaultsEverywhere: true, waitTime: 50, waitText: 'Why?',
    });
    let p = await on(b, 'https://www.linkedin.com/feed/');
    await lockSite(p);
    p.close();

    p = await on(b, 'https://example.com/');
    await p.click('defaultDelayToggle');
    await p.click('defaultGreyscaleToggle');
    await p.click('defaultsEverywhereToggle');
    await p.type('defaultDelaySeconds', '5');
    await p.type('defaultRepeatSeconds', '9000');
    await p.type('waitTime', '5');
    await p.type('defaultMessage', 'Go on');
    await p.type('exceptionSites', 'linkedin.com');
    assert.equal(b.data.sync.waitTime, 5, 'the defaults themselves change');
    assert.deepEqual(b.data.sync.exceptionSites, ['linkedin.com']);
    p.close();
    const other = await b.open('https://example.com/');
    assert.ok(!b.paused(other) && !b.grey(other), 'other sites follow them');

    const t = await b.open('https://www.linkedin.com/feed/');
    assert.ok(b.paused(t));
    assert.match(t.window.document.getElementById('redd-focus-access-delay').textContent, /Why\?40/);
    await wait(b, 42);
    assert.ok(!b.paused(t));
    assert.ok(b.grey(t));
    await wait(b, 61);
    assert.ok(b.paused(t), 'returns after the time it had');
    await wait(b, 42);
    p = await b.popup();
    assert.ok(pressed(p));
    assert.equal(p.el('waitTime').value, '5', 'Settings shows the shared wait');
    assert.match(p.el('use-defaults-note').textContent, /exception list, and locked on its own/);
    await p.card('grayscale');
    await p.card('delay');
    await p.turnOff(0);
    assert.ok(b.grey(t));
    await p.click('settings-lock-btn');
    await p.click('unlock-this-site');
    await wait(b, 45);
    assert.ok(pressed(p) && b.data.sync.linkedinSettingsLocked, 'and the wait it had');
    await wait(b, 7);
    assert.ok(!pressed(p));
    await wait(b, 1);
    assert.ok(!b.grey(t) && !b.paused(t), 'then it follows the defaults again');
    clean(b);
});

test('this site only: stricter defaults apply, and what is switched on later is kept too', async () => {
    const b = new Browser({ redditGrayscaleStatus: true, redditUseDefaults: true });
    let p = await on(b, 'https://www.reddit.com/');
    await lockSite(p);
    await p.click('defaultDelayToggle');
    p.close();
    let t = await b.open('https://www.reddit.com/');
    assert.ok(b.paused(t), 'a delay from the defaults arrives');
    await wait(b, 12);
    p = await b.popup();
    await p.click('defaultDelayToggle');
    p.close();
    t = await b.open('https://www.reddit.com/');
    assert.ok(!b.paused(t), 'and can go again: it was not on when the site was locked');

    p = await b.popup();
    await p.type('defaultDelaySeconds', '30');
    await p.card('delay');
    assert.equal(b.data.sync.redditAccessDelayStatus, true);
    await p.type('defaultDelaySeconds', '5');
    p.close();
    t = await b.open('https://www.reddit.com/');
    assert.match(t.window.document.getElementById('redd-focus-access-delay').textContent, /30/, 'its length is held once it is on here');
    clean(b);
});

test('locks from the original version stay on their own site, and hold', async () => {
    const b = new Browser({
        youtubeSettingsLocked: true, facebookSettingsLocked: true, youtubeUseDefaults: true, defaultDelayOn: true, youtubeWaitTime: 30,
        redditGrayscaleStatus: true,
    });
    let p = await on(b, 'https://www.reddit.com/');
    assert.ok(!pressed(p));
    await p.click('defaultDelayToggle');
    await p.type('waitTime', '5');
    p.close();
    const t = await b.open('https://www.youtube.com/');
    assert.ok(b.paused(t), 'what its defaults had on stays on');
    await wait(b, 12);
    p = await b.popup();
    assert.ok(pressed(p));
    await p.click('settings-lock-btn');
    await p.click('unlock-this-site');
    await wait(b, 28);
    assert.ok(pressed(p), 'its own wait holds');
    await wait(b, 4);
    assert.ok(!pressed(p));
    assert.equal(b.data.sync.facebookSettingsLocked, true);
    clean(b);
});

test('both locks: every site can be added, and one wait lifts both where both apply', async () => {
    const b = new Browser({ redditGrayscaleStatus: true, xGrayscaleStatus: true, youtubeSettingsLocked: true });
    let p = await on(b, 'https://www.reddit.com/');
    await lockSite(p);
    await p.click('settings-lock-btn');
    await p.click('lock-every-site');
    await p.click('confirm-lock-every-site');
    assert.ok(b.data.sync.allSettingsLocked && b.data.sync.redditSettingsLocked);
    assert.ok(p.el('defaultDelayToggle').disabled);
    p.close();

    p = await on(b, 'https://x.com/');
    assert.ok(pressed(p));
    await p.click('settings-lock-btn');
    assert.deepEqual(buttons(p), [], 'straight to the wait');
    await wait(b, 12);
    assert.ok(!b.data.sync.allSettingsLocked);
    assert.equal(b.data.sync.redditSettingsLocked, true, 'a lock of its own stays');
    assert.match(p.toast(), /except those you locked on their own/);
    p.close();

    b.data.sync.allSettingsLocked = true;
    p = await on(b, 'https://www.reddit.com/');
    await p.click('settings-lock-btn');
    await wait(b, 12);
    assert.ok(!pressed(p));
    assert.ok(!b.data.sync.allSettingsLocked && !b.data.sync.redditSettingsLocked);
    assert.equal(b.data.sync.youtubeSettingsLocked, true);
    clean(b);
});

test('a site on the exception list: open when every site is locked, unless locked on its own', async () => {
    const b = new Browser({ allSettingsLocked: true, exceptionSites: ['reddit.com'], redditGrayscaleStatus: true });
    const p = await on(b, 'https://www.reddit.com/');
    assert.ok(!pressed(p));
    assert.match(p.el('settings-lock-btn').title, /except this one/);
    await p.click('settings-lock-btn');
    assert.deepEqual(buttons(p), ['lock-this-site', 'unlock-every-site', 'cancel-lock-start']);
    await p.click('lock-this-site');
    assert.ok(pressed(p));
    await p.card('grayscale');
    assert.equal(b.data.sync.redditGrayscaleStatus, true);

    await p.click('settings-lock-btn');
    assert.deepEqual(buttons(p), ['unlock-this-site', 'unlock-every-site', 'cancel-lock-start']);
    await p.click('unlock-every-site');
    await wait(b, 12);
    assert.ok(!b.data.sync.allSettingsLocked && pressed(p));
    await p.card('grayscale');
    assert.equal(b.data.sync.redditGrayscaleStatus, true, 'still locked on its own');
    clean(b);
});

test('nothing to lock: says so, here or anywhere', async () => {
    const b = new Browser({ xGrayscaleStatus: true });
    let p = await on(b, 'https://www.reddit.com/');
    await p.click('settings-lock-btn');
    assert.ok(p.el('lock-this-site').disabled);
    assert.match(p.el('lock-start-message').textContent, /nothing to lock here/);
    assert.ok(!p.el('lock-every-site').disabled);
    p.close();
    delete b.data.sync.xGrayscaleStatus;
    p = await on(b, 'https://www.reddit.com/');
    await p.click('settings-lock-btn');
    assert.deepEqual(buttons(p), []);
    assert.match(p.toast(), /Nothing to lock yet/);
    clean(b);
});
