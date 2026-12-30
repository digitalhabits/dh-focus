import test from 'node:test';
import assert from 'node:assert/strict';
import { Browser } from './harness.mjs';

const SEC = 1000;
const wait = (b, s) => b.clock.advance(s * SEC);
const clean = b => assert.deepEqual(b.errors, []);

test('pause: once when a site opens in a tab, then again after the free time', async () => {
    const b = new Browser({ youtubeAccessDelayStatus: true });
    let t = await b.open('https://www.youtube.com/');
    assert.ok(b.paused(t), 'pauses on opening');
    await wait(b, 11);
    assert.ok(!b.paused(t), 'opens after 10 seconds');
    t = await b.open('https://www.youtube.com/watch?v=1', t);
    assert.ok(!b.paused(t), 'next page in the same tab: no pause');
    await wait(b, 100);
    assert.ok(!b.paused(t), 'still free just before 2 minutes');
    await wait(b, 21);
    assert.ok(b.paused(t), 'comes back after 2 minutes, without a page load');
    await wait(b, 12);
    assert.ok(!b.paused(t));
    await wait(b, 121);
    assert.ok(b.paused(t), 'and again');
    clean(b);
});

test('pause: another tab gets its own; leaving and coming back keeps the free time', async () => {
    const b = new Browser({ redditAccessDelayStatus: true });
    let t = await b.open('https://www.reddit.com/');
    await wait(b, 11);
    const other = await b.open('https://www.reddit.com/r/a');
    assert.ok(b.paused(other) && !b.paused(t));
    await b.open('https://example.com/', t);
    assert.ok(!b.paused(t));
    await wait(b, 30);
    await b.open('https://www.reddit.com/', t);
    assert.ok(!b.paused(t), 'back within the free time');
    b.closeTab(t);
    await b.clock.advance(10);
    assert.deepEqual(Object.keys(b.data.session).filter(k => k.endsWith(':' + t.id)), [], 'forgotten when the tab closes');
    await b.open('https://example.com/', other);
    await wait(b, 200);
    await b.open('https://www.reddit.com/', other);
    assert.ok(b.paused(other), 'back after the free time');
    clean(b);
});

test('pause: reloading during a pause starts it again', async () => {
    const b = new Browser({ redditAccessDelayStatus: true });
    let t = await b.open('https://www.reddit.com/');
    await wait(b, 6);
    t = await b.open('https://www.reddit.com/', t);
    await wait(b, 6);
    assert.ok(b.paused(t));
});

test('pause: a hidden tab waits, and is paused when you return to it', async () => {
    const b = new Browser({ redditAccessDelayStatus: true });
    const t = await b.open('https://www.reddit.com/');
    await b.show(t, true);
    await wait(b, 60);
    assert.ok(b.paused(t), 'the countdown does not run unseen');
    await b.show(t, false);
    await wait(b, 11);
    assert.ok(!b.paused(t));
    await b.show(t, true);
    await wait(b, 300);
    assert.ok(!b.paused(t));
    await b.show(t, false);
    assert.ok(b.paused(t), 'free time ran out meanwhile');
    clean(b);
});

test('pause: video stops and typing is held while it shows, then the video resumes', async () => {
    const b = new Browser({ youtubeAccessDelayStatus: true });
    const t = await b.open('https://www.youtube.com/');
    const w = t.window, box = w.document.getElementById('box');
    let typed = 0;
    box.addEventListener('keydown', () => typed++);
    const press = key => { const e = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); box.dispatchEvent(e); return e; };
    assert.ok(!t.playing);
    assert.ok(press('Enter').defaultPrevented && typed === 0);
    assert.ok(!press('F5').defaultPrevented);
    await wait(b, 11);
    assert.ok(t.playing, 'resumes');
    press('a');
    assert.equal(typed, 1);
    await wait(b, 121);
    assert.ok(b.paused(t) && !t.playing);
    clean(b);
});

test('pause: times are configurable, centrally and per site', async () => {
    const b = new Browser({ redditAccessDelayStatus: true, xAccessDelayStatus: true, xAccessDelaySeconds: 20, xAccessDelayRepeatSeconds: 30, defaultDelaySeconds: 5, defaultRepeatSeconds: 60 });
    const r = await b.open('https://www.reddit.com/');
    const x = await b.open('https://x.com/home');
    await wait(b, 6.5);
    assert.ok(!b.paused(r) && b.paused(x));
    await wait(b, 15);
    assert.ok(!b.paused(x));
    await wait(b, 31);
    assert.ok(b.paused(x) && !b.paused(r));
    await wait(b, 15);
    assert.ok(b.paused(r));
});

test('pause: turning Delay on or off during a visit', async () => {
    const b = new Browser({});
    const t = await b.open('https://www.reddit.com/');
    await wait(b, 300);
    assert.ok(!b.paused(t));
    const p = await b.popup();
    await p.card('delay');
    assert.equal(b.data.sync.redditAccessDelayStatus, true);
    await wait(b, 60);
    assert.ok(!b.paused(t), 'not straight away');
    await wait(b, 62);
    assert.ok(b.paused(t));
    await p.turnOff(0);
    await wait(b, 2);
    assert.ok(!b.paused(t), 'off drops the pause');
    clean(b);
});

test('defaults: apply where switched on, follow changes, and a site can differ', async () => {
    const b = new Browser({});
    const t = await b.open('https://news.example.com/');
    let p = await b.popup();
    await p.click('defaultDelayToggle');
    await p.click('defaultGreyscaleToggle');
    await wait(b, 2);
    assert.ok(!b.grey(t), 'not on sites you have not added');
    await p.click('useDefaultsToggle');
    await wait(b, 2);
    assert.ok(b.grey(t));
    assert.equal(p.cardState('delay'), '10 sec');
    await p.type('defaultDelaySeconds', '25');
    await p.type('defaultRepeatSeconds', '90');
    assert.equal(p.cardState('delay'), '25 sec');
    assert.equal(p.el('accessDelayRepeatSeconds').value, '90');
    await p.type('defaultMessage', 'Why now?');
    await b.open('https://news.example.com/2');
    assert.match(b.active.window.document.getElementById('redd-focus-access-delay').textContent, /Why now\?/);

    await b.open('https://news.example.com/', t);
    await p.card('grayscale');
    await wait(b, 2);
    assert.equal(b.data.sync['news.example.comGrayscaleStatus'], false);
    assert.ok(!b.grey(t), 'this site only');
    await p.card('grayscale');
    assert.ok(!('news.example.comGrayscaleStatus' in b.data.sync), 'same as the default: follows it again');
    await p.type('accessDelaySeconds', '40');
    assert.equal(b.data.sync['news.example.comAccessDelaySeconds'], 40);
    await p.type('accessDelaySeconds', '25');
    assert.ok(!('news.example.comAccessDelaySeconds' in b.data.sync));
    await p.click('useDefaultsToggle');
    await wait(b, 2);
    assert.ok(!b.grey(t));
    clean(b);
});

test('defaults: on every site, except exceptions and sites switched off', async () => {
    const b = new Browser({ defaultGreyscaleOn: true, defaultsEverywhere: true, exceptionSites: ['google.com', 'twitter.com'], redditUseDefaults: false });
    for (const [url, grey] of [['https://example.com/', true], ['https://www.linkedin.com/', true], ['https://docs.google.com/', false],
        ['https://www.google.ca/', false], ['https://x.com/', false], ['https://notgoogle.com/', true], ['https://www.reddit.com/', false]]) {
        assert.equal(b.grey(await b.open(url)), grey, url);
    }
    clean(b);
});

test('lock: covers every site and the defaults, except exceptions', async () => {
    const b = new Browser({ redditGrayscaleStatus: true, xGrayscaleStatus: true, 'example.comGrayscaleStatus': true, exceptionSites: ['example.com'], waitTime: 20 });
    await b.open('https://www.reddit.com/');
    let p = await b.popup();
    await p.click('settings-lock-btn');
    await p.click('lock-every-site');
    assert.ok(!b.data.sync.allSettingsLocked, 'asks once more');
    assert.match(p.el('lock-start-message').textContent, /every site, your defaults and your exception list/);
    await p.click('cancel-lock-start');
    assert.ok(p.el('lock-this-site'), 'Back returns to the choice');
    await p.click('lock-every-site');
    await p.click('confirm-lock-every-site');
    assert.equal(b.data.sync.allSettingsLocked, true);
    p.close();

    await b.open('https://x.com/');
    p = await b.popup();
    assert.equal(p.el('settings-lock-btn').getAttribute('aria-pressed'), 'true');
    await p.card('grayscale');
    assert.equal(b.data.sync.xGrayscaleStatus, true, 'cannot be turned off on another site');
    for (const id of ['defaultDelayToggle', 'defaultGreyscaleToggle', 'defaultsEverywhereToggle', 'defaultDelaySeconds', 'defaultRepeatSeconds',
        'defaultMessage', 'waitTime', 'exceptionSites', 'addExceptionButton', 'useDefaultsToggle']) assert.ok(p.el(id).disabled, id);
    await p.type('waitTime', '5');
    await p.type('exceptionSites', 'x.com');
    assert.equal(b.data.sync.waitTime, 20);
    assert.deepEqual(b.data.sync.exceptionSites, ['example.com']);
    p.close();

    await b.open('https://example.com/');
    p = await b.popup();
    assert.match(p.el('use-defaults-note').textContent, /exception list/);
    await p.card('grayscale');
    assert.equal(b.data.sync['example.comGrayscaleStatus'], false, 'an exception is not locked');
    assert.ok(p.el('exceptionSites').disabled, 'but the central settings still are');
    p.close();

    await b.open('https://x.com/');
    p = await b.popup();
    await p.click('settings-lock-btn');
    await wait(b, 18);
    assert.equal(b.data.sync.allSettingsLocked, true, 'unlocking takes the wait');
    await wait(b, 4);
    assert.ok(!b.data.sync.allSettingsLocked);
    await p.card('grayscale');
    assert.equal(b.data.sync.xGrayscaleStatus, false);
    clean(b);
});

test('lock: what the defaults turn on is locked too', async () => {
    const b = new Browser({ defaultDelayOn: true, defaultGreyscaleOn: true, linkedinUseDefaults: true, allSettingsLocked: true });
    await b.open('https://www.linkedin.com/feed/');
    const p = await b.popup();
    await p.card('grayscale');
    await p.card('delay');
    await p.turnOff(0);
    await p.type('accessDelaySeconds', '5');
    await p.type('accessDelayRepeatSeconds', '9999');
    await p.click('useDefaultsToggle');
    assert.deepEqual(Object.keys(b.data.sync).sort(), ['allSettingsLocked', 'defaultDelayOn', 'defaultGreyscaleOn', 'linkedinUseDefaults']);
    assert.equal(b.data.sync.linkedinUseDefaults, true);
    assert.equal(p.el('accessDelaySeconds').value, '10');
    clean(b);
});

test('exceptions: tidied, de-duplicated, and the current site can be added', async () => {
    const b = new Browser({});
    await b.open('https://www.linkedin.com/');
    const p = await b.popup();
    await p.type('exceptionSites', 'https://www.Example.com/a\nexample.com, mail.google.com\nnonsense');
    assert.deepEqual(b.data.sync.exceptionSites, ['example.com', 'mail.google.com']);
    assert.match(p.toast(), /nonsense/);
    await p.click('addExceptionButton');
    assert.deepEqual(b.data.sync.exceptionSites, ['example.com', 'mail.google.com', 'linkedin.com']);
    assert.ok(p.el('useDefaultsToggle').disabled);
    await p.type('exceptionSites', '');
    assert.ok(!('exceptionSites' in b.data.sync));
    clean(b);
});

test('settings saved by the original version keep working', async () => {
    const b = new Browser({ youtubeSettingsLocked: true, youtubeGrayscaleStatus: true, youtubeWaitTime: 30, youtubeWaitText: 'Mine', youtubeAccessDelayStatus: true, youtubeAccessDelaySeconds: 7, youtubeShortsStatus: true, redditGrayscaleStatus: true });
    const t = await b.open('https://www.youtube.com/');
    assert.match(t.window.document.getElementById('redd-focus-access-delay').textContent, /Mine7/);
    await wait(b, 9);
    assert.ok(b.grey(t)); // greyscale waits for the pause screen in browsers without a top layer
    assert.match(t.window.document.getElementById('youtubeShortsStyle').textContent, /display: none/);
    let p = await b.popup();
    assert.equal(p.el('waitTime').value, '30');
    await p.card('grayscale');
    assert.equal(b.data.sync.youtubeGrayscaleStatus, true, 'its own lock still holds');
    p.close();
    await b.open('https://www.reddit.com/');
    p = await b.popup();
    await p.card('grayscale');
    assert.equal(b.data.sync.redditGrayscaleStatus, false);
    clean(b);
});

test('auto-save off: choices last for the visit and nothing is saved', async () => {
    const b = new Browser({ redditRememberSettings: false, defaultGreyscaleOn: true, redditUseDefaults: true });
    const t = await b.open('https://www.reddit.com/');
    assert.ok(b.grey(t));
    const p = await b.popup();
    await p.card('grayscale');
    await wait(b, 2);
    assert.ok(!b.grey(t));
    assert.ok(!('redditGrayscaleStatus' in b.data.sync));
    clean(b);
});

test('redirects and hidden picks are unchanged', async () => {
    const b = new Browser({ 'a.testCustomHiddenElements': ['#feed'] });
    const t = await b.open('https://a.test/');
    assert.equal(t.window.getComputedStyle(t.window.document.getElementById('feed')).display, 'none');
    const p = await b.popup();
    await p.card('redirect');
    await p.type('redirectUrl', 'wikipedia.org');
    assert.equal(b.data.sync['a.testRedirectStatus'], true);
    assert.equal(b.data.sync['a.testRedirectUrl'], 'wikipedia.org');
    clean(b);
});

test('delay screen: light or dark grey, by the theme in Settings', async () => {
    const LIGHT = 'rgb(245, 241, 234)', DARK = 'rgb(58, 61, 65)';
    const look = t => {
        const css = el => t.window.getComputedStyle(el);
        const screen = t.window.document.getElementById('redd-focus-access-delay');
        return { background: css(screen).backgroundColor, text: css(screen.querySelector('p')).color, picture: css(screen.querySelector('img')).filter };
    };
    for (const [theme, systemDark, background] of [['dark', false, DARK], ['light', true, LIGHT], ['system', true, DARK], ['system', false, LIGHT], [undefined, true, DARK], [undefined, false, LIGHT]]) {
        const b = new Browser({ redditAccessDelayStatus: true, ...(theme && { themePreference: theme }) });
        b.systemDark = systemDark;
        const seen = look(await b.open('https://www.reddit.com/'));
        assert.equal(seen.background, background, `${theme}, system ${systemDark ? 'dark' : 'light'}`);
        assert.equal(seen.text, background === DARK ? 'rgb(241, 240, 236)' : 'rgb(27, 61, 74)');
        assert.equal(/invert/.test(seen.picture), background === DARK);
        clean(b);
    }

    // It changes while showing, from the popup's theme menu and with the system.
    const b = new Browser({ redditAccessDelayStatus: true });
    const t = await b.open('https://www.reddit.com/');
    const p = await b.popup();
    await p.click(p.window.document.querySelector('.theme-select-option[data-value="dark"]'));
    assert.equal(look(t).background, DARK);
    await p.click(p.window.document.querySelector('.theme-select-option[data-value="system"]'));
    assert.equal(look(t).background, LIGHT);
    await b.setSystemDark(true);
    assert.equal(look(t).background, DARK);
    await wait(b, 11);
    await wait(b, 121);
    assert.equal(look(t).background, DARK, 'and when the delay comes back');
    clean(b);
});

test('custom label: Settings shows it, and the version number is unchanged', async () => {
    const b = new Browser({});
    await b.open('https://example.com/');
    const p = await b.popup();
    assert.equal(p.el('settings-app-version').textContent, 'Version 6.13.1 custom');
    assert.equal(p.window.chrome.runtime.getManifest().version, '6.13.1');
    clean(b);
});
