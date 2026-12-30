// shared_data.js
//
// Created by Ulrik Lyngs on 10/06/2025.

// Shared list of platforms the extension has specific toggles for.
const platformsWeTarget = ["youtube", "facebook", "x", "instagram", "linkedin", "whatsapp", "google", "reddit"];

// List of specific Google domains to target
const platformHostnames = {
    "youtube": ["www.youtube.com", "m.youtube.com"],
    "facebook": ["www.facebook.com", "m.facebook.com"],
    "x": ["x.com", "twitter.com"],
    "instagram": ["www.instagram.com"],
    "linkedin": ["www.linkedin.com"],
    "whatsapp": ["web.whatsapp.com"],
    "reddit": ["www.reddit.com", "reddit.com"],
    "google": [
        "www.google.com", "www.google.co.jp", "www.google.co.uk", "www.google.es",
        "www.google.ca", "www.google.de", "www.google.it", "www.google.fr",
        "www.google.com.au", "www.google.com.tw", "www.google.nl", "www.google.com.br",
        "www.google.com.tr", "www.google.be", "www.google.com.gr", "www.google.co.in",
        "www.google.com.mx", "www.google.dk", "www.google.com.ar", "www.google.ch",
        "www.google.cl", "www.google.at", "www.google.co.kr", "www.google.ie",
        "www.google.com.co", "www.google.pl", "www.google.pt", "www.google.com.pk"
    ]
};

// Shared list of all predefined elements that can be hidden across all targeted platforms.
const elementsThatCanBeHidden = [
    // YouTube
    "youtubeSearch", "youtubeSearchPredict", "youtubeRecVids", "youtubePlayables", "youtubeExploreTopics","youtubeThumbnails", "youtubeNotifications", "youtubeProfileImg",
    "youtubeShorts", "youtubeSubscriptions", "youtubeYou", "youtubeHistory", "youtubeExplore", "youtubeMore",
    "youtubeRelated", /* "youtubeSidebar", */ "youtubeComments", "youtubeViews", "youtubeLikes", "youtubeSubscribers",
    // X (Twitter)
    "xExplore", "xNotifications", "xGrok", "xNews", "xTrends", "xFollow", "xForYou", "xExploreFeed", "xReplies", "xTimeline",
    // Facebook
    "facebookStories", "facebookReels", "facebookSuggestedFollows", "facebookSuggestedGroups", "facebookFeed", "facebookContacts", "facebookGroupChats", "facebookNotifications", "facebookNotificationBadges", "facebookOpenApp",
    // LinkedIn
    "linkedinNews", "linkedinNotifications", "linkedinFeed",
    // Instagram
    "instagramFeed", "instagramSearchFeed", "instagramStories", "instagramMutedStories", "instagramExplore", "instagramReels", "instagramSuggestedFollows", "instagramSuggestedPosts", "instagramReposts", "instagramComments", "instagramNotificationBadges",
    // WhatsApp
    "whatsappPreview", "whatsappStatus", "whatsappChannels", "whatsappCommunities", "whatsappArchived", "whatsappProfilePictures", "whatsappNotificationPrompt",
    // Google
    "googleBackground", "googleAIOverview",
    // Reddit
    "redditFeed", "redditLeftSidebar", "redditPopular", "redditRecent", "redditCommunities", "redditNotification", "redditChat", "redditRelated", "redditBestOf", "redditRightSidebar"
];

// --- Defaults, exceptions and the lock, shared by the popup and the pages ---
//
// Central settings (one value for every site):
//   defaultDelayOn, defaultGreyscaleOn  whether the defaults turn these on
//   defaultDelaySeconds                 how long the pause lasts
//   defaultRepeatSeconds                free time before the pause returns
//   waitText                            message on the pause and unlock screens
//   messageSize, messageFont,           how that message looks (MESSAGE_SIZES, MESSAGE_FONTS);
//   messageItalic, messageBold          italic unless it is false, bold only if it is true
//   defaultsEverywhere                  true: every site uses the defaults
//                                       otherwise: only sites switched on in the popup
//   exceptionSites                      sites with no defaults, left out of the lock on every site
//   allSettingsLocked                   the lock on every site
//   waitTime                            how long unlocking takes
// A site's own value, saved under its name (e.g. youtubeAccessDelaySeconds),
// always wins over the central one.
//
// A site can also be locked on its own (e.g. youtubeSettingsLocked). The central
// settings can still change then, so youtubeLockedValues holds what applied when
// it was locked, and until it is unlocked nothing gets looser than that.

const FALLBACK_DELAY_SECONDS = 10;
const FALLBACK_REPEAT_SECONDS = 120;
const FALLBACK_UNLOCK_SECONDS = 10;
const REPEAT_SECONDS_MIN = 10;
const REPEAT_SECONDS_MAX = 86400;

// The first of each is the original look. Only fonts that computers already have.
const MESSAGE_SIZES = { medium: 1, small: 0.7, large: 1.35, xlarge: 1.7 };
const MESSAGE_FONTS = {
    standard: "",
    serif: 'Georgia, "Noto Serif", "DejaVu Serif", "Liberation Serif", serif',
    typewriter: '"Courier New", "Liberation Mono", "Noto Sans Mono", "DejaVu Sans Mono", monospace'
};

const CENTRAL_SETTING_KEYS = [
    "defaultDelayOn", "defaultGreyscaleOn", "defaultDelaySeconds", "defaultRepeatSeconds",
    "defaultsEverywhere", "exceptionSites", "allSettingsLocked", "waitText", "waitTime",
    "messageSize", "messageFont", "messageItalic", "messageBold"
];
const SITE_SETTING_SUFFIXES = [
    "UseDefaults", "AccessDelayStatus", "AccessDelaySeconds", "AccessDelayRepeatSeconds",
    "GrayscaleStatus", "WaitText", "WaitTime", "SettingsLocked", "LockedValues"
];

function siteSettingKeys(siteId) {
    return CENTRAL_SETTING_KEYS.concat(SITE_SETTING_SUFFIXES.map(suffix => siteId + suffix));
}

/** "https://www.Example.com/page" becomes "example.com"; anything that isn't a site becomes "". */
function tidySiteName(text) {
    const raw = String(text || "").trim().toLowerCase();
    if (!raw) return "";
    try {
        const host = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(raw) ? raw : "https://" + raw).hostname
            .replace(/\.$/, "").replace(/^(www|m)\./, "");
        return host.includes(".") || host === "localhost" ? host : "";
    } catch (e) {
        return "";
    }
}

/** An exception covers the site, its subdomains, and every address of a built-in site (x.com and twitter.com). */
function isExceptionSite(exceptions, siteId, hostname) {
    if (!Array.isArray(exceptions)) return false;
    const host = String(hostname || "").toLowerCase().replace(/\.$/, "");
    const siblings = (platformHostnames[siteId] || []).map(tidySiteName);
    return exceptions.map(tidySiteName).some(site =>
        site && (host === site || host.endsWith("." + site) || siblings.includes(site)));
}

/** Give a message its chosen look; the rules in content.js and popup.css read these. */
function styleMessage(el, site) {
    el.style.setProperty("--focus-message-scale", String(MESSAGE_SIZES[site.messageSize]));
    el.style.setProperty("--focus-message-font", MESSAGE_FONTS[site.messageFont] || "inherit");
    el.style.setProperty("--focus-message-style", site.messageItalic ? "italic" : "normal");
    el.style.setProperty("--focus-message-weight", site.messageBold ? "700" : "400");
    el.classList.toggle("has-message-font", site.messageFont !== "standard");
}

/** What applies on one site, from stored values: its own settings first, then the defaults. */
function resolveSiteSettings(stored, siteId, hostname) {
    const own = suffix => stored[siteId + suffix];
    const seconds = (values, fallback) => {
        const found = values.map(v => parseInt(v, 10)).find(v => v > 0);
        return found === undefined ? fallback : found;
    };
    const text = values => values.find(v => typeof v === "string" && v.trim()) || "";

    const isException = isExceptionSite(stored.exceptionSites, siteId, hostname);
    const usesDefaults = !isException &&
        (typeof own("UseDefaults") === "boolean" ? own("UseDefaults") : stored.defaultsEverywhere === true);
    const inheritedDelayOn = usesDefaults && stored.defaultDelayOn === true;
    const inheritedGreyscaleOn = usesDefaults && stored.defaultGreyscaleOn === true;
    const everySiteLocked = stored.allSettingsLocked === true;
    const siteLocked = own("SettingsLocked") === true;
    const kept = (siteLocked && own("LockedValues")) || {};

    const delayOn = own("AccessDelayStatus") === undefined ? inheritedDelayOn : own("AccessDelayStatus") === true;
    const greyscaleOn = own("GrayscaleStatus") === undefined ? inheritedGreyscaleOn : own("GrayscaleStatus") === true;
    const delaySeconds = seconds([own("AccessDelaySeconds"), stored.defaultDelaySeconds], FALLBACK_DELAY_SECONDS);
    const repeatSeconds = seconds([own("AccessDelayRepeatSeconds"), stored.defaultRepeatSeconds], FALLBACK_REPEAT_SECONDS);
    const unlockSeconds = seconds([stored.waitTime, own("WaitTime")], FALLBACK_UNLOCK_SECONDS);

    return {
        isException,
        usesDefaults,
        inheritedDelayOn,
        inheritedGreyscaleOn,
        delayOn: delayOn || kept.delayOn === true,
        greyscaleOn: greyscaleOn || kept.greyscaleOn === true,
        delaySeconds: kept.delayOn ? Math.max(delaySeconds, kept.delaySeconds) : delaySeconds,
        repeatSeconds: kept.delayOn ? Math.min(repeatSeconds, kept.repeatSeconds) : repeatSeconds,
        defaultDelaySeconds: seconds([stored.defaultDelaySeconds], FALLBACK_DELAY_SECONDS),
        defaultRepeatSeconds: seconds([stored.defaultRepeatSeconds], FALLBACK_REPEAT_SECONDS),
        message: typeof kept.message === "string" ? kept.message : text([own("WaitText"), stored.waitText]),
        messageSize: Object.hasOwn(MESSAGE_SIZES, stored.messageSize) ? stored.messageSize : "medium",
        messageFont: Object.hasOwn(MESSAGE_FONTS, stored.messageFont) ? stored.messageFont : "standard",
        messageItalic: stored.messageItalic !== false,
        messageBold: stored.messageBold === true,
        defaultUnlockSeconds: unlockSeconds,
        unlockSeconds: Math.max(unlockSeconds, kept.unlockSeconds || 0),
        everySiteLocked,  // defaults and exceptions can't change
        siteLocked,       // locked on its own
        locked: siteLocked || (everySiteLocked && !isException)
    };
}

/** What a lock on one site holds on to: see LockedValues above. */
function valuesToKeep(site) {
    const { delayOn, greyscaleOn, delaySeconds, repeatSeconds, unlockSeconds, message } = site;
    return { delayOn, greyscaleOn, delaySeconds, repeatSeconds, unlockSeconds, message };
}

/**
 * For just before a central setting changes: the LockedValues to save first, by
 * key. Sites locked by a version without LockedValues get theirs here, and so
 * does a delay that was switched on after its site was locked.
 */
function lockedValuesToSave(stored) {
    const found = {};
    for (const key of Object.keys(stored)) {
        if (!key.endsWith("SettingsLocked") || key === "allSettingsLocked" || stored[key] !== true) continue;
        const siteId = key.slice(0, -"SettingsLocked".length);
        const kept = stored[siteId + "LockedValues"];
        const site = resolveSiteSettings(stored, siteId, (platformHostnames[siteId] || [siteId])[0]);
        if (!kept) {
            found[siteId + "LockedValues"] = valuesToKeep(site);
        } else if (!kept.delayOn && stored[siteId + "AccessDelayStatus"] === true) {
            const { delayOn, delaySeconds, repeatSeconds } = site;
            found[siteId + "LockedValues"] = Object.assign({}, kept, { delayOn, delaySeconds, repeatSeconds });
        }
    }
    return found;
}
