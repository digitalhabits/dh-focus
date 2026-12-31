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

/** Is a site locked? Yes too if its pause has run out. */
function isSiteLocked(stored, site) {
    const relockAt = stored[`${site}RelockAt`];
    return stored[`${site}SettingsLocked`] === true || (relockAt > 0 && Date.now() >= relockAt);
}

const selectorOf = pick => pick.selector || pick;

/** The stricter of two values: on, the longer delay, the more hidden thumbnails. */
function stricterOf(locked, now) {
    if (typeof locked === 'number') return Math.max(locked, Number(now) || 0);
    const thumbnails = ['On', 'Blur', 'Black', 'Off'];
    if (typeof locked === 'string') return thumbnails.indexOf(now) > thumbnails.indexOf(locked) ? now : locked;
    return locked || now === true;
}

/**
 * Ends a site's timed pause: what was locked comes back, anything stricter since stays, and it all locks.
 * early = before the time is up. done gets the end time of a pause that is still on, or 0.
 */
function relockSite(site, early, done) {
    const key = name => site + name;
    chrome.storage.sync.get(key('RelockAt'), function (result) {
        const relockAt = result[key('RelockAt')] || 0;
        if (!relockAt || (!early && Date.now() < relockAt)) return done(relockAt);
        chrome.storage.sync.get(null, function (stored) {
            const changes = { [key('SettingsLocked')]: true, [key('RelockAt')]: 0, [key('PauseSettings')]: false };
            Object.entries(stored[key('PauseSettings')] || {}).forEach(function ([name, locked]) {
                // An address is a preference, not a strictness: the new one stays unless blank.
                if (name === key('RedirectUrl')) changes[name] = stored[name] || locked;
                // A longer delay doesn't count if Delay was then switched off.
                else if (name === key('AccessDelaySeconds') && stored[key('AccessDelayStatus')] !== true) changes[name] = locked;
                else changes[name] = stricterOf(locked, stored[name]);
            });
            const picks = stored[key('CustomHiddenElements')] || [];
            const count = picks.length;
            (stored[key('PausePicks')] || []).forEach(function (pick) {
                const current = picks.find(p => selectorOf(p) === selectorOf(pick));
                if (!current) picks.push(pick);
                else if (current.selector) delete current.enabled;
            });
            if (stored[key('PausePicks')]) changes[key('CustomHiddenElements')] = picks;
            const finish = function () {
                if (chrome.runtime.lastError) return done(relockAt);
                // Removed after the write: Safari can refuse a write that shrinks a list with accents or emoji.
                chrome.storage.sync.remove(key('PausePicks'));
                done(0);
            };
            chrome.storage.sync.set(changes, function () {
                if (!chrome.runtime.lastError) return finish();
                // Too many picks to save: leave out the removed ones, but still lock.
                if (count) picks.length = count;
                else delete changes[key('CustomHiddenElements')];
                chrome.storage.sync.set(changes, finish);
            });
        });
    });
}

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
