// Optional redd-block bridge. The extension must keep working on its own
// if this fails — all Digital Habits: Focus features (content scripts, hiding UI)
// are independent of this code path. The only side effect of a successful
// connection is that website rules arrive from redd-block and matching URLs
// get redirected to blocked.html.
//
// Native-host payload contract (current):
//   { "blocklist": ["twitter.com", "x.com", ...],
//     "blocks": [
//       { "blocklistId": "...", "name": "No Twitter", "emoji": "🐦",
//         "color": "#A0CED9", "mode": "blocklist" | "allowlist",
//         "domains": ["twitter.com","x.com"],
//         "source": "schedule", "endsAt": 1745123400000,
//         "startedAt": 1745087400000 }, ...
//     ] }
// `blocks` is optional — older native-host builds that omit it still work,
// the blocked page just falls back to a generic card without metadata.

// The names of what we can hide. Firefox and Safari load it from the manifest.
if (typeof elementsThatCanBeHidden === "undefined") importScripts("shared_data.js");

const NATIVE_HOST = "com.ulriklyngs.mindshield";
let blocklist = [];
let activeBlocks = [];
let port = null;
let backoffMs = 5_000;
const BACKOFF_MAX = 5 * 60_000;
// Short in-flight dedupe window so back-to-back tabs.onUpdated events
// (changeInfo.url + status="loading") for the same navigation don't issue
// duplicate chrome.tabs.update calls before blocked.html commits. Cleared as
// soon as the tab lands on blocked.html, moves to an unblocked URL, or closes.
const REDIRECT_DEBOUNCE_MS = 2_000;
const recentRedirects = new Map();

// URL prefix of our blocked page so a sweep can skip tabs that are
// already on it (avoiding a redirect loop that Chrome would flag as
// "too many redirects"). `chrome.runtime.getURL` resolves at runtime
// because the extension ID is only known once the service worker is up.
const BLOCKED_PAGE_PREFIX = chrome.runtime.getURL("blocked.html");
const IS_SAFARI = BLOCKED_PAGE_PREFIX.startsWith("safari-web-extension://");
const IS_IOS = /\b(iPhone|iPad|iPod)\b/i.test(navigator.userAgent || "")
  || (/\bMacintosh\b/i.test(navigator.userAgent || "") && /\bMobile\//i.test(navigator.userAgent || ""));
const USE_REDD_BLOCK_NATIVE = !IS_IOS;

function hostnameOf(url) {
  try {
    // `reddit.com.` is the fully-qualified form of `reddit.com`: same site.
    return new URL(url).hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return null;
  }
}

function domainMatches(host, domain) {
  return host === domain || host.endsWith("." + domain);
}

const PROTECTED_HOSTS = [
  "localhost",
  "localhost.localdomain",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "broadcasthost",
  "local",
  "reddfocus.org",
  "www.reddfocus.org",
  "digitalhabits.org",
  "www.digitalhabits.org",
  "ulyngs.github.io",
];

function isProtectedHost(host) {
  const lower = String(host || "").toLowerCase();
  return PROTECTED_HOSTS.some(p => lower === p || lower.endsWith("." + p));
}

function blockModeIsAllowlist(mode) {
  return String(mode || "").toLowerCase() === "allowlist";
}

function blockHasDomains(block) {
  return !!(block && Array.isArray(block.domains) && block.domains.length > 0);
}

function activeWebsiteBlocks() {
  return activeBlocks.filter(blockHasDomains);
}

function allowlistWebsiteBlocks() {
  return activeWebsiteBlocks().filter(b => blockModeIsAllowlist(b.mode));
}

function websiteRulesSignature(domains, blocks) {
  const normalizedDomains = Array.isArray(domains)
    ? domains.map(d => String(d).toLowerCase())
    : [];
  const normalizedBlocks = Array.isArray(blocks)
    ? blocks
        .filter(blockHasDomains)
        .map(b => ({
          id: b.blocklistId || "",
          mode: blockModeIsAllowlist(b.mode) ? "allowlist" : "blocklist",
          domains: b.domains.map(d => String(d).toLowerCase()),
        }))
    : [];
  return JSON.stringify({
    blocklist: normalizedDomains,
    blocks: normalizedBlocks,
  });
}

function webEnforcementActive() {
  if (activeWebsiteBlocks().length > 0) return true;
  return blocklist.length > 0;
}

function isBlocked(url) {
  if (!url || !webEnforcementActive()) return false;
  const host = hostnameOf(url);
  if (!host) return false;
  if (isProtectedHost(host)) return false;

  const websiteBlocks = activeWebsiteBlocks();
  if (websiteBlocks.length === 0) {
    return blocklist.some(d => domainMatches(host, d));
  }

  for (const block of websiteBlocks) {
    if (blockModeIsAllowlist(block.mode)) continue;
    if (block.domains.some(d => domainMatches(host, d))) {
      return true;
    }
  }

  const allowlistBlocks = websiteBlocks.filter(b => blockModeIsAllowlist(b.mode));
  if (allowlistBlocks.length > 0) {
    const allowed = allowlistBlocks.some(block =>
      block.domains.some(d => domainMatches(host, d))
    );
    if (!allowed) {
      return true;
    }
  }

  return false;
}

function isHttpUrl(url) {
  return /^https?:/i.test(url || "");
}

function isBlockedPageUrl(url) {
  if (typeof url !== "string") return false;
  if (url.startsWith(BLOCKED_PAGE_PREFIX)) return true;

  // After a Safari/WebExtension update, restored tabs can briefly point at a
  // blocked page URL minted by the previous extension instance. The runtime
  // prefix can differ, so recognize our page by extension scheme + path too.
  try {
    const parsed = new URL(url);
    const isExtensionPage = [
      "chrome-extension:",
      "moz-extension:",
      "safari-web-extension:",
    ].includes(parsed.protocol);
    return isExtensionPage && parsed.pathname.replace(/^\/+/, "") === "blocked.html";
  } catch {
    return false;
  }
}

function originalUrlFromBlockedPage(url) {
  if (!isBlockedPageUrl(url)) return null;
  try {
    return new URL(url).searchParams.get("u");
  } catch {
    return null;
  }
}

function shouldRedirectTab(tabId, url) {
  if (isBlockedPageUrl(url)) {
    recentRedirects.delete(tabId);
    return false;
  }
  if (!isHttpUrl(url)) {
    return false;
  }
  if (!isBlocked(url)) {
    recentRedirects.delete(tabId);
    return false;
  }

  const now = Date.now();
  const prior = recentRedirects.get(tabId);
  if (prior && prior.url === url && now - prior.at < REDIRECT_DEBOUNCE_MS) {
    return false;
  }
  recentRedirects.set(tabId, { url, at: now });
  return true;
}

function updateTabToBlocked(tabId, url) {
  chrome.tabs.update(tabId, { url: buildBlockedUrl(url) }, () => {
    if (chrome.runtime.lastError) {
      const prior = recentRedirects.get(tabId);
      if (prior && prior.url === url) {
        recentRedirects.delete(tabId);
      }
      console.info("[redd-block] redirect failed:", chrome.runtime.lastError.message);
    }
  });
}

// Pick the most salient active block for a given URL. When a domain
// sits in multiple active rules, mirror the native-host / Automation rulebook:
// blocklist hits win, otherwise attribute allowlist-caused redirects to the
// earliest-started active allowlist that excludes the host.
function blockInfoForUrl(url) {
  if (!url || activeBlocks.length === 0) return null;
  if (!isBlocked(url)) return null;
  const host = hostnameOf(url);
  if (!host) return null;
  for (const block of activeWebsiteBlocks()) {
    if (blockModeIsAllowlist(block.mode)) continue;
    if (block.domains.some(d => domainMatches(host, d))) {
      return block;
    }
  }
  return allowlistWebsiteBlocks()
    .filter(block => !block.domains.some(d => domainMatches(host, d)))
    .sort((a, b) => {
      const aStarted = Number.isFinite(a.startedAt) ? a.startedAt : Number.MAX_SAFE_INTEGER;
      const bStarted = Number.isFinite(b.startedAt) ? b.startedAt : Number.MAX_SAFE_INTEGER;
      if (aStarted !== bStarted) return aStarted - bStarted;
      const aEnds = Number.isFinite(a.endsAt) ? a.endsAt : Number.MAX_SAFE_INTEGER;
      const bEnds = Number.isFinite(b.endsAt) ? b.endsAt : Number.MAX_SAFE_INTEGER;
      return aEnds - bEnds;
    })[0] || null;
}

// Build the blocked-page URL with as much context as the native host
// gave us. blocked.html is defensive about missing fields.
function buildBlockedUrl(originalUrl) {
  originalUrl = originalUrlFromBlockedPage(originalUrl) || originalUrl;
  const params = new URLSearchParams();
  params.set("u", originalUrl);
  const info = blockInfoForUrl(originalUrl);
  if (info) {
    if (info.blocklistId) params.set("id", info.blocklistId);
    if (info.mode) params.set("mode", info.mode);
    if (info.name) params.set("name", info.name);
    if (info.emoji) params.set("emoji", info.emoji);
    if (info.color) params.set("color", info.color);
    if (info.source) params.set("source", info.source);
    if (Number.isFinite(info.endsAt)) params.set("endsAt", String(info.endsAt));
    if (Number.isFinite(info.startedAt)) params.set("startedAt", String(info.startedAt));
  }
  return chrome.runtime.getURL("blocked.html") + "?" + params.toString();
}

function applyNativePayload(msg) {
  const beforeSignature = websiteRulesSignature(blocklist, activeBlocks);
  if (msg && Array.isArray(msg.blocklist)) {
    const next = msg.blocklist.map(d => String(d).toLowerCase());
    blocklist = next;
    backoffMs = 5_000;
  }
  if (msg && Array.isArray(msg.blocks)) {
    activeBlocks = msg.blocks.map(b => ({
      ...b,
      mode: blockModeIsAllowlist(b.mode) ? "allowlist" : "blocklist",
      domains: Array.isArray(b.domains)
        ? b.domains.map(d => String(d).toLowerCase())
        : [],
    }));
  } else {
    activeBlocks = [];
  }
  const afterSignature = websiteRulesSignature(blocklist, activeBlocks);
  if (beforeSignature !== afterSignature) {
    sweepAllTabsForBlocks();
    restoreUnblockedTabs();
  }
}

// Sweep every open tab and redirect any whose current URL matches the
// current website rules. `chrome.tabs.onUpdated` only fires on *navigations*, so a
// tab that was loaded to twitter.com *before* the native-host rules arrived
// (e.g. the user had it open, then re-enabled the extension) would
// otherwise stay visible until a manual refresh. Invoked every time the
// effective website rule set actually changes — not on every native-host
// frame, because `blocks` carries live timing metadata that can change
// without altering which sites should be blocked.
function sweepAllTabsForBlocks() {
  if (!webEnforcementActive()) return;
  if (!chrome.tabs || typeof chrome.tabs.query !== "function") return;
  chrome.tabs.query({}, tabs => {
    if (chrome.runtime.lastError) {
      console.info("[redd-block] sweep query failed:", chrome.runtime.lastError.message);
      return;
    }
    for (const tab of tabs) {
      const url = tab && tab.url;
      if (!url) continue;
      // Skip non-http(s) schemes (chrome://, about:, file://, etc.) —
      // our blocklist never contains those and `chrome.tabs.update` on
      // some of them is a permissions error anyway.
      if (!isHttpUrl(url)) continue;
      // Don't loop on already-redirected tabs.
      if (isBlockedPageUrl(url)) continue;
      if (shouldRedirectTab(tab.id, url)) {
        updateTabToBlocked(tab.id, url);
      }
    }
  });
}

// When a block is paused/stopped, tabs already sitting on blocked.html
// should return to their original URL. Without this, a stale blocked page
// can remain visible even though the current native payload no longer
// contains that domain.
function restoreUnblockedTabs() {
  if (!chrome.tabs || typeof chrome.tabs.query !== "function") return;
  chrome.tabs.query({}, tabs => {
    if (chrome.runtime.lastError) {
      console.info("[redd-block] restore query failed:", chrome.runtime.lastError.message);
      return;
    }
    for (const tab of tabs) {
      const url = tab && tab.url;
      const originalUrl = originalUrlFromBlockedPage(url);
      if (!originalUrl || !isHttpUrl(originalUrl)) continue;
      if (!isBlocked(originalUrl)) {
        chrome.tabs.update(tab.id, { url: originalUrl });
      }
    }
  });
}

async function refreshSafariBlocklist() {
  if (!IS_SAFARI || !USE_REDD_BLOCK_NATIVE) return;
  if (!chrome.runtime || typeof chrome.runtime.sendNativeMessage !== "function") return;
  // Piggyback the extension's incognito-access state on the refresh ping
  // so Digital Habits: Blocker can know it without Full Disk Access. SafariServices'
  // `getStateOfSafariExtension` only exposes `isEnabled`; the private-
  // browsing toggle lives inside Safari's sandboxed Extensions.plist
  // which is FDA-gated. Reading the value here (where the extension owns
  // it) and writing it into the App Group container in Swift sidesteps
  // that entirely.
  let privateBrowsing = null;
  try {
    if (chrome.extension && typeof chrome.extension.isAllowedIncognitoAccess === "function") {
      privateBrowsing = await new Promise(resolve => {
        try {
          chrome.extension.isAllowedIncognitoAccess(value => resolve(typeof value === "boolean" ? value : null));
        } catch (_) {
          resolve(null);
        }
      });
    }
  } catch (_) { /* leave as null */ }
  const payload = {
    type: "reddBlockRefresh",
    version: chrome.runtime.getManifest && chrome.runtime.getManifest().version,
    state: { privateBrowsing },
    hiding: classAnswer, // for Classroom, see applySafariClass
  };
  try {
    chrome.runtime.sendNativeMessage(
      NATIVE_HOST,
      payload,
      response => {
        if (chrome.runtime.lastError) {
          console.info("[redd-block] safari native ping failed:", chrome.runtime.lastError.message);
          return;
        }
        applyNativePayload(response);
        applySafariClass(response && response.classroom);
      }
    );
  } catch (e) {
    console.info("[redd-block] safari native ping threw:", e && e.message);
  }
}

function connectNative() {
  if (!USE_REDD_BLOCK_NATIVE) return;
  // Graceful no-op if native messaging isn't available (e.g., older
  // Safari builds, stripped-down platforms).
  if (!chrome.runtime || typeof chrome.runtime.connectNative !== "function") {
    console.info("[redd-block] native messaging unavailable; standalone mode");
    return;
  }
  try {
    port = chrome.runtime.connectNative(NATIVE_HOST);
    port.onMessage.addListener(msg => {
      applyNativePayload(msg);
      // Blocker's setup button on Windows, where Chromium won't open chrome:// from the command line.
      if (msg && msg.openExtensionSettings) {
        chrome.tabs.create({ url: "chrome://extensions/?id=" + chrome.runtime.id })
          .then(tab => chrome.windows.update(tab.windowId, { focused: true }))
          .catch(e => console.info("[redd-block] open extensions page failed:", e && e.message));
      }
    });
    port.onDisconnect.addListener(() => {
      const err = chrome.runtime.lastError;
      console.info("[redd-block] native disconnected:", err && err.message);
      port = null;
      // redd-block not installed is the common case — back off exponentially.
      setTimeout(connectNative, backoffMs);
      backoffMs = Math.min(backoffMs * 2, BACKOFF_MAX);
    });
  } catch (e) {
    console.info("[redd-block] native connect failed:", e && e.message);
    setTimeout(connectNative, backoffMs);
    backoffMs = Math.min(backoffMs * 2, BACKOFF_MAX);
  }
}

// Digital Habits: Classroom, the app students use in class. A teacher can hide
// parts of a site for the length of a class ("youtubeRelated"), and Classroom
// passes that on here. It has a connection of its own: NATIVE_HOST answers to
// one program only, and that is the student's own Blocker if they have one.
//
// Classroom sends { parts: [...], name, endsAt }, with an empty list when
// nothing is hidden. A part is on one site and has a name a person can read:
//   { site: "youtube.com", item: "youtubeShorts", name: "Shorts" }  ours
//   { site: "dr.dk", selector: "aside > div", name: "Most read" }   picked
// We answer { hiding: [...] } with the parts this version can hide, each as
// "site item" or "site selector". Classroom keeps a site closed in browsers that
// do not answer with all of its parts, so leaving one out is safe and claiming
// one we cannot hide is not. Nothing about pages or the student is ever sent.
const CLASSROOM_HOST = "org.digitalhabits.classroom";
const CLASS_KEY = "classHiding"; // storage.local, read by content.js and popup.js
const CLASS_PARTS_MAX = 40;
// This one hides nothing: it colours the background of ads.
const NOT_FOR_CLASSES = ["googleBackground"];
let classPort = null;
let classBackoffMs = 5_000;
let classTriedAt = 0;

function canHideItem(site, item) {
  if (!elementsThatCanBeHidden.includes(item) || NOT_FOR_CLASSES.includes(item)) return false;
  return Object.keys(platformHostnames).some(platform => item.startsWith(platform)
    && platformHostnames[platform].some(host => host.replace(/^(www|m)\./, "") === site));
}

// The parts we can hide, copied field by field. A selector comes from a room,
// so it must stay a selector: no braces or comments that would end our rule.
function classPartsIn(parts) {
  if (!Array.isArray(parts)) return [];
  return parts.slice(0, CLASS_PARTS_MAX).flatMap(part => {
    const { site, item, selector } = part || {};
    const name = String((part && part.name) || "").slice(0, 60);
    if (typeof site !== "string" || !/^[a-z0-9.-]{1,253}$/.test(site)) return [];
    if (typeof item === "string") return canHideItem(site, item) ? [{ site, item, name }] : [];
    const usable = typeof selector === "string" && selector.trim() && selector.length <= 1000 && !/[{}]|\/\*/.test(selector);
    return usable ? [{ site, selector, name }] : [];
  });
}

function classHidingFrom(msg) {
  const parts = classPartsIn(msg && msg.parts);
  if (!parts.length || !Number.isFinite(msg.endsAt) || msg.endsAt <= Date.now()) return null;
  return { parts, name: String(msg.name || "").slice(0, 60), endsAt: msg.endsAt };
}

let classParts = []; // what we hide for the class right now

async function applyClassMessage(msg) {
  const hiding = classHidingFrom(msg);
  try {
    if (hiding) await chrome.storage.local.set({ [CLASS_KEY]: hiding });
    else await chrome.storage.local.remove(CLASS_KEY);
  } catch (e) {
    // Not saved, so not hidden: say nothing and Classroom keeps the site closed.
    console.info("[classroom] could not apply:", e && e.message);
    return false;
  }
  classParts = hiding ? hiding.parts : [];
  await answerClassroom();
  return true;
}

// Safari, Firefox and Chrome all let a person switch us on without letting us
// into a website. We hide nothing there, so we must not say that we do.
function mayUse(site) {
  if (!chrome.permissions || !chrome.permissions.contains) return Promise.resolve(true);
  return new Promise(resolve => {
    chrome.permissions.contains({ origins: [`*://*.${site}/*`] }, allowed => {
      resolve(!chrome.runtime.lastError && !!allowed);
    });
  });
}

let classAnswer = [];
async function answerClassroom() {
  const allowed = await Promise.all(classParts.map(part => mayUse(part.site)));
  classAnswer = classParts.filter((_, i) => allowed[i]).map(part => `${part.site} ${part.item || part.selector}`);
  if (classPort) classPort.postMessage({ hiding: classAnswer });
}

if (chrome.permissions && chrome.permissions.onAdded) {
  chrome.permissions.onAdded.addListener(answerClassroom);
  chrome.permissions.onRemoved.addListener(answerClassroom);
}

// Safari only lets an extension talk to the app it came with, and never calls
// us. So Focus's app passes Classroom's message on from a folder the two share,
// with every reply to refreshSafariBlocklist, and takes our answer back with the
// next request. During a class that hides something we ask often enough for
// Classroom to see that we are still here.
const CLASS_ASK_MS = 2_000;
let classAsked = "null"; // the message we last acted on
let classTimer = null;

async function applySafariClass(msg) {
  const asked = JSON.stringify(msg || null);
  if (asked === classAsked) return answerClassroom();
  classAsked = asked;
  if (!await applyClassMessage(msg)) classAsked = ""; // Try again on the next reply.
  clearInterval(classTimer);
  classTimer = classParts.length ? setInterval(refreshSafariBlocklist, CLASS_ASK_MS) : null;
  if (classParts.length) refreshSafariBlocklist();
}

function connectClassroom() {
  // Safari has its own way, see applySafariClass.
  if (IS_SAFARI || IS_IOS || classPort) return;
  if (!chrome.runtime || typeof chrome.runtime.connectNative !== "function") return;
  classTriedAt = Date.now();
  try {
    const connection = chrome.runtime.connectNative(CLASSROOM_HOST);
    classPort = connection;
    connection.onMessage.addListener(msg => {
      classBackoffMs = 5_000;
      applyClassMessage(msg);
    });
    connection.onDisconnect.addListener(() => {
      void chrome.runtime.lastError; // Not installed is the common case.
      classPort = null;
      // Nobody left to say when the class ends, so stop hiding.
      chrome.storage.local.remove(CLASS_KEY);
      setTimeout(connectClassroom, classBackoffMs);
      classBackoffMs = Math.min(classBackoffMs * 2, BACKOFF_MAX);
    });
  } catch (e) {
    console.info("[classroom] connect failed:", e && e.message);
  }
}

// A teacher choosing what a class hides, on the website itself (class_setup.js).
// Kept per tab until it is saved or closed; the class holds the result.
const SETUP_KEY = "classSetups"; // { [tabId]: { id, name, lang, site, siteName, options, parts, from } }
const SETUP_FLAG = "classSetupOpen"; // storage.local: tells pages to ask whether they are the one
const setupStore = chrome.storage.session || chrome.storage.local;

async function changeSetups(change) {
  const all = (await setupStore.get(SETUP_KEY))[SETUP_KEY] || {};
  const result = change(all);
  await setupStore.set({ [SETUP_KEY]: all });
  if (Object.keys(all).length) await chrome.storage.local.set({ [SETUP_FLAG]: true });
  else await chrome.storage.local.remove(SETUP_FLAG);
  return result;
}

async function endSetup(tabId) {
  const setup = await changeSetups(all => {
    const found = all[tabId];
    delete all[tabId];
    return found;
  });
  if (setup) await chrome.tabs.update(setup.from, { active: true }).catch(() => {});
  await chrome.tabs.remove(tabId).catch(() => {});
}

const siteOf = host => host.replace(/^(www|m)\./, "");

// Our own picks count from the top of the page, or go by an id that can be made
// up on each visit: fine here, but not on another computer.
const MAY_MOVE = /^#\S*\d{3}\S*$|^(?=.*( > |:nth))(body > )?[a-z][a-z0-9-]*(:nth-[a-z-]+\(\d+\))?( > [a-z][a-z0-9-]*(:nth-[a-z-]+\(\d+\))?)*$/;

// What the teacher hides in their own Focus on the websites the class allows,
// for Classroom to offer. Nothing is said about any other website. A pick that
// may point at something else on a student's computer comes with its name only.
async function ownPartsOn(sites) {
  if (!Array.isArray(sites)) return [];
  const allowed = site => sites.slice(0, 200).some(other => site === other || site.endsWith(`.${other}`));
  const stored = await chrome.storage.sync.get(null);
  const own = [];
  for (const platform of platformsWeTarget) {
    if (stored[`${platform}Status`] === false) continue;
    const items = elementsThatCanBeHidden.filter(item => item.startsWith(platform)
      // Blurred or black video pictures are not something a class can do.
      && stored[`${item}Status`] === (item === "youtubeThumbnails" ? "Off" : true));
    for (const site of new Set(platformHostnames[platform].map(siteOf).filter(allowed))) {
      own.push(...classPartsIn(items.map(item => ({ site, item }))));
    }
  }
  for (const [key, picks] of Object.entries(stored)) {
    if (!key.endsWith("CustomHiddenElements") || !Array.isArray(picks)) continue;
    const from = key.slice(0, -"CustomHiddenElements".length);
    for (const site of new Set((platformHostnames[from] || [from]).map(siteOf).filter(allowed))) {
      for (const pick of picks) {
        if (!pick || pick.enabled === false) continue;
        const selector = typeof pick === "string" ? pick : String(pick.selector);
        const shared = pick.shared || (MAY_MOVE.test(selector) ? null : selector);
        const name = String(pick.name || selector).slice(0, 60);
        own.push(...(shared ? classPartsIn([{ site, selector: shared, name }]) : [{ site, name }]));
      }
    }
  }
  return own.slice(0, CLASS_PARTS_MAX);
}

async function handleSetup(message, tab) {
  if (message.type === "classSetupHello") return true;
  if (message.type === "classSetupOwn") return ownPartsOn(message.sites);
  if (!tab) return null;
  if (message.type === "classSetupOpen") {
    const site = String(message.site);
    if (!/^([a-z0-9-]+\.)+[a-z0-9-]+$/.test(site)) return null;
    // Our ready-made parts for this website, named by the Classroom page.
    const options = (Array.isArray(message.options) ? message.options : []).flatMap(option =>
      classPartsIn([option]).filter(part => part.item).map(part => ({
        ...part, group: String(option.group || "").slice(0, 60),
        // What the website calls it in each language: { en, da }.
        names: { en: String(option.names?.en || part.name).slice(0, 60), da: String(option.names?.da || part.name).slice(0, 60) },
      })));
    const opened = await chrome.tabs.create({ url: "about:blank", index: tab.index + 1, openerTabId: tab.id });
    await changeSetups(all => {
      all[opened.id] = {
        id: String(message.id).slice(0, 64), name: String(message.name || "").slice(0, 60),
        lang: message.lang === "da" ? "da" : "en", site, siteName: String(message.siteName || site).slice(0, 60),
        options, parts: classPartsIn(message.parts), from: tab.id,
        // One tick for several of them: { name, items }.
        quick: message.quick && Array.isArray(message.quick.items)
          ? { name: String(message.quick.name || "").slice(0, 60), items: message.quick.items.slice(0, CLASS_PARTS_MAX).map(String) } : null,
      };
    });
    // Only now, so the page finds its setup waiting.
    await chrome.tabs.update(opened.id, { url: `https://${options.length ? options[0].site : site}/` });
    return true;
  }
  const setup = ((await setupStore.get(SETUP_KEY))[SETUP_KEY] || {})[tab.id];
  if (!setup) return null;
  switch (message.type) {
    case "classSetupGet":
      return setup;
    case "classSetupKeep":
      return changeSetups(all => {
        const kept = all[tab.id];
        if (kept && message.parts) kept.parts = classPartsIn(message.parts);
        if (kept && message.at) kept.at = { x: Number(message.at.x) || 0, y: Number(message.at.y) || 0 };
        return true;
      });
    case "classSetupClose":
      await endSetup(tab.id);
      return true;
    case "classSetupSave": {
      const answer = { type: "classSetupSaved", id: setup.id, parts: classPartsIn(message.parts) };
      // The class's page must say it has the choice before this tab goes away.
      if (!await chrome.tabs.sendMessage(setup.from, answer).catch(() => false)) return false;
      await endSetup(tab.id);
      return true;
    }
  }
  return null;
}

// A student looking at Classroom's "Add Focus" page is waiting for us.
function connectClassroomFrom(url) {
  if (classPort || Date.now() - classTriedAt < 2_000) return;
  if (/^file:.*\/classroom-blocked\/blocked\.html/.test(url || "")) connectClassroom();
}

// Anonymous usage ping, so we know roughly how many people use Focus.
// At most once per UTC day, when the user is on a site where one of their own
// Focus rules is on (content.js or the popup tells us), we send
// { product, platform, key }. The key is a random id that is replaced at the
// start of each calendar month, so no two months can be linked. Nothing about
// sites, settings, or the user is sent. Users can turn it off in Settings.
// Firefox sends no ping; it is counted from Mozilla's own add-on statistics.
const PING_URL = "https://plan.digitalhabits.org/api/ping";
const PING_STATE_KEY = "usagePing";
const PING_ENABLED_KEY = "usagePingEnabled";
const PING_RETRY_MS = 60 * 60_000;
const EULA_KEY = "reddfocus_eula";
const EULA_REVISION = 1; // CURRENT_EULA_REVISION in popup.js, revision in EulaAcceptance.swift
const IS_FIREFOX = BLOCKED_PAGE_PREFIX.startsWith("moz-extension://");
let pingSentDay = null;
let pingInFlight = false;
let pingLastAttempt = 0;

async function pingPlatform() {
  if (IS_SAFARI) {
    // iPadOS can present a Mac user agent; the platform info says "ios".
    let os = null;
    try { os = (await chrome.runtime.getPlatformInfo()).os; } catch { }
    return IS_IOS || os === "ios" ? "safari-ios" : "safari-mac";
  }
  if (/\bEdg\//.test(navigator.userAgent || "")) return "edge";
  return "chrome";
}

function randomKey() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// In Safari, agreeing in the app also counts here, and the other way round, so
// people are only asked once. Resolves to whether the agreement is accepted.
async function syncEulaWithApp() {
  const stored = (await chrome.storage.local.get(EULA_KEY))[EULA_KEY];
  const accepted = stored && stored.acceptedRevision === EULA_REVISION ? stored : null;
  if (!IS_SAFARI || typeof chrome.runtime.sendNativeMessage !== "function") return !!accepted;
  const reply = await new Promise(resolve => {
    try {
      chrome.runtime.sendNativeMessage(NATIVE_HOST, { type: "eula", accepted }, response => {
        resolve(chrome.runtime.lastError ? null : response);
      });
    } catch {
      resolve(null);
    }
  });
  if (accepted) return true;
  if (!reply || !reply.eula || reply.eula.acceptedRevision !== EULA_REVISION) return false;
  await chrome.storage.local.set({ [EULA_KEY]: reply.eula });
  return true;
}

async function pingAllowed() {
  if (IS_FIREFOX) return false;
  if (!(await syncEulaWithApp())) return false;
  // Unpacked developer copies are not counted. getSelf needs no permission.
  if (chrome.management && chrome.management.getSelf) {
    const self = await chrome.management.getSelf();
    if (self && self.installType === "development") return false;
  }
  const stored = await chrome.storage.sync.get(PING_ENABLED_KEY);
  return stored[PING_ENABLED_KEY] !== false;
}

async function maybeSendUsagePing() {
  const today = new Date().toISOString().slice(0, 10);
  if (pingSentDay === today || pingInFlight) return;
  if (Date.now() - pingLastAttempt < PING_RETRY_MS) return;
  pingInFlight = true;
  try {
    const state = (await chrome.storage.local.get(PING_STATE_KEY))[PING_STATE_KEY] || {};
    if (state.lastDay === today) {
      pingSentDay = today;
      return;
    }
    if (!(await pingAllowed())) return;
    const month = today.slice(0, 7);
    const key = state.month === month && state.key ? state.key : randomKey();
    // Keep the key before sending; if it cannot be saved, send nothing.
    await chrome.storage.local.set({ [PING_STATE_KEY]: { month, key } });
    pingLastAttempt = Date.now();
    const res = await fetch(PING_URL, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({ product: "focus", platform: await pingPlatform(), key }),
      credentials: "omit",
    });
    if (!res.ok) return;
    await chrome.storage.local.set({ [PING_STATE_KEY]: { month, key, lastDay: today } });
    pingSentDay = today;
  } catch {
    // Offline or blocked: try again later.
  } finally {
    pingInFlight = false;
  }
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  refreshSafariBlocklist();
  connectClassroomFrom(changeInfo.url || (tab && tab.url));
  // Cheap early-out when standalone (no active website rules).
  if (!webEnforcementActive()) {
    recentRedirects.delete(tabId);
    return;
  }
  const observedUrl = changeInfo.url || (tab && tab.url) || null;
  if (isBlockedPageUrl(observedUrl)) {
    // Once the redirect lands on blocked.html, re-arm immediately so
    // re-entering the same blocked URL in this tab is blocked again.
    recentRedirects.delete(tabId);
    return;
  }
  const url = changeInfo.url || (changeInfo.status === "loading" ? tab.url : null);
  if (!url) {
    return;
  }
  if (shouldRedirectTab(tabId, url)) {
    updateTabToBlocked(tabId, url);
  }
});

if (chrome.tabs && chrome.tabs.onRemoved) {
  chrome.tabs.onRemoved.addListener(tabId => {
    changeSetups(all => { delete all[tabId]; }).catch(() => {});
    recentRedirects.delete(tabId);
  });
}

connectNative();
connectClassroom();
refreshSafariBlocklist();
if (IS_SAFARI) syncEulaWithApp().catch(() => {});
// Safari's native handler is request/response only, so keep polling
// for Digital Habits: Blocker payload changes even when the user sits on a single
// tab. Compliance is verified by Digital Habits: Blocker from Safari's plist, not
// by this refresh.
if (IS_SAFARI && USE_REDD_BLOCK_NATIVE) {
  setInterval(refreshSafariBlocklist, 15 * 1000);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.type === "getBlocklist") {
    sendResponse({ blocklist, blocks: activeBlocks });
    return true;
  }
  if (message && message.type === "syncEula") {
    syncEulaWithApp().then(sendResponse, () => sendResponse(false));
    return true;
  }
  if (message && typeof message.type === "string" && message.type.startsWith("classSetup")) {
    handleSetup(message, sender.tab).then(sendResponse, e => {
      console.info("[classroom] setup failed:", e && e.message);
      sendResponse(null);
    });
    return true;
  }
  // A page with one of the user's Focus rules on; Blocker's own blocks don't count.
  if (message && message.type === "usagePing") {
    const url = sender.tab ? sender.tab.url : message.url;
    if (!isBlockedPageUrl(url) && !isBlocked(url)) maybeSendUsagePing();
  }
});
