import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const resources = new URL('../Shared%20(Extension)/Resources/', import.meta.url);
const backgroundScript = readFileSync(new URL('background.js', resources), 'utf8');
const blockedScript = readFileSync(new URL('blocked.js', resources), 'utf8');
const extensionPage = 'chrome-extension://focus/blocked.html';
const example = 'https://www.example.org/private';
const personal = {
  blocklistId: 'own', name: 'Personal', domains: ['example.org', 'other.test'],
  source: 'activeBlock', mode: 'blocklist',
};
const room = {
  blocklistId: 'classroom:room', name: 'History & Geography', domains: ['example.org'],
  source: 'classroom', mode: 'blocklist', endsAt: 1000000, startedAt: 20000,
};

function background() {
  const updates = [];
  const tabs = [];
  const context = vm.createContext({
    console: { info() {} }, URL, URLSearchParams, navigator: {},
    chrome: {
      runtime: { getURL: () => extensionPage, onMessage: { addListener() {} } },
      tabs: {
        onUpdated: { addListener() {} },
        query: (_query, callback) => callback(tabs),
        update: (id, { url }, callback) => {
          updates.push({ id, url });
          const tab = tabs.find(tab => tab.id === id);
          if (tab) tab.url = url;
          callback?.();
        },
      },
    },
  });
  vm.runInContext(backgroundScript, context);
  return {
    updates, tabs,
    apply(payload) {
      context.payload = payload;
      vm.runInContext('applyNativePayload(payload)', context);
    },
    urlFor(url) {
      context.url = url;
      return vm.runInContext('isBlocked(url) ? buildBlockedUrl(url) : null', context);
    },
  };
}

test('room feedback describes a room restriction while existing rules still apply', () => {
  const browser = background();
  browser.apply({ blocklist: personal.domains, blocks: [personal, room] });
  const params = new URL(browser.urlFor(example)).searchParams;
  assert.equal(params.get('source'), 'classroom');
  assert.equal(params.get('name'), room.name);
  assert.equal(params.get('endsAt'), String(room.endsAt));
  assert.equal(new URL(browser.urlFor('https://other.test')).searchParams.get('source'), 'activeBlock');
  assert.equal(browser.urlFor('https://permitted.test'), null);

  browser.apply({ blocklist: [], blocks: [{ ...room, mode: 'allowlist' }] });
  assert.equal(browser.urlFor(example), null);
  assert.equal(new URL(browser.urlFor('https://other.test')).searchParams.get('source'), 'classroom');
});

test('parked tabs update as the room starts and ends, including with older native payloads', () => {
  const browser = background();
  browser.apply({ blocklist: personal.domains, blocks: [personal] });
  const personalPage = browser.urlFor(example);
  browser.tabs.push({ id: 17, url: personalPage });

  browser.apply({ blocklist: personal.domains, blocks: [personal, room] });
  assert.equal(new URL(browser.tabs[0].url).searchParams.get('source'), 'classroom');
  assert.equal(browser.updates.length, 1);
  browser.apply({ blocklist: personal.domains, blocks: [personal, room] });
  assert.equal(browser.updates.length, 1);

  browser.apply({ blocklist: personal.domains, blocks: [personal] });
  assert.equal(browser.tabs[0].url, personalPage);
  browser.apply({ blocklist: ['example.org'] });
  assert.ok(browser.urlFor(example));
  browser.apply({ blocklist: [] });
  assert.equal(browser.tabs[0].url, example);
});

test('classroom page separates room restrictions from personal ones', () => {
  function render(query, language = 'en-GB') {
    const elements = new Map();
    function element(id) {
      if (!elements.has(id)) elements.set(id, { hidden: true });
      return elements.get(id);
    }
    vm.runInNewContext(blockedScript, {
      URL, URLSearchParams, location: { search: query }, navigator: { language },
      document: {
        getElementById: element,
        querySelector: () => ({ querySelectorAll: () => [element('row-source')] }),
      },
    });
    return elements;
  }
  const classroom = render('?mode=allowlist&source=classroom');
  assert.equal(classroom.get('subtitle').textContent, "This site isn't allowed in this classroom session.");
  assert.equal(classroom.get('source-value').textContent, 'Classroom');
  assert.equal(classroom.get('row-source').hidden, false);
  assert.equal(render('?mode=blocklist&source=classroom', 'da').get('source-value').textContent, 'Undervisningsrum');
  assert.match(render('?mode=allowlist').get('subtitle').textContent, /yourself/);
});
