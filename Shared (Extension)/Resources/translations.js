/*
 * Focus in the user's language: English, or Danish from the list below.
 *
 * Texts are written in English where they are used, and looked up by that text:
 * tr('Show {n} more', { n: 3 }). One that is missing here stays in English.
 * translatePage() does the same for the texts in popup.html and blocked.html.
 *
 * The language follows the browser until the user chooses one in Settings
 * (storage.sync "language": "en" or "da"). Parts of websites are called what the
 * website itself calls them in Danish, where we could check. They follow the
 * language the website is in, so they match what is on the page (nameParts).
 */
const DANISH = {
    // Parts of websites
    'Hide distractions': 'Skjul distraktioner', 'Your picks': 'Dine valg', 'Custom': 'Egne valg',
    'Menu bar': 'Menulinje', 'Home page': 'Startside', 'Watch page': 'Videoside', 'General': 'Generelt', 'Sidebar': 'Sidemenu',
    'Shorts': 'Shorts', 'Subscriptions': 'Abonnementer', 'You': 'Dig', 'History': 'Historik', 'Explore': 'Udforsk',
    'More from YouTube': 'Mere fra YouTube', 'Recommended videos': 'Anbefalede videoer', 'Playables': 'Spillehjørnet',
    'Explore more topics': 'Videoforslag efter emne', 'Related/Up next videos': 'Relaterede/næste videoer',
    'Entire right sidebar': 'Hele højre side', 'Comments': 'Kommentarer', 'Like numbers': 'Antal likes',
    'Notifications': 'Notifikationer', 'Video thumbnails': 'Miniaturebilleder', 'Account images': 'Profilbilleder',
    'View numbers': 'Antal visninger', 'Subscriber numbers': 'Antal abonnenter', 'Search box': 'Søgefelt',
    'Search predictions': 'Søgeforslag', 'Auto-playing previews': 'Videopreviews', 'Previews on hover': 'Videopreviews',
    'Tap your account image > Settings > General > untick \'Video previews\'':
        'Tryk på dit profilbillede > Indstillinger > Generelt, og slå Videopreviews fra',
    'Tap your account image > Settings > Playback and performance > toggle off \'Video previews\'':
        'Klik på dit profilbillede > Indstillinger > Afspilning og ydeevne, og slå Videopreviews fra',
    'Stories': 'Stories', 'Reels': 'Reels', 'People you may know': 'Personer, du måske kender', 'Suggested groups': 'Foreslåede grupper',
    'Newsfeed': 'Feed', 'Contacts': 'Kontakter', 'Group/Community chats': 'Gruppe- og fællesskabschats',
    'Notification badges': 'Tal ved notifikationer', 'Open app prompt': 'Besked om at åbne appen',
    'Grok AI': 'Grok AI', 'News': 'Nyheder', 'Trending': 'Trender', 'Who to follow': 'Hvem kan følges',
    '"For you" tab': 'Fanen “Til dig”', 'Explore page content': 'Indhold på Udforsk', 'Replies': 'Svar', 'Timeline': 'Tidslinje',
    'Feed': 'Feed', 'Muted stories': 'Historier med lyden slået fra', 'Grid on explore page': 'Billeder på Udforsk',
    'Suggested follows': 'Foreslået til dig', 'Suggested posts': 'Foreslåede opslag', 'Reposts tab': 'Fanen med genopslag',
    'Related answers/posts': 'Relaterede svar/opslag', 'Chat': 'Chat', 'Left sidebar': 'Venstre sidemenu', 'Popular': 'Populært',
    'Recent': 'Seneste', 'Communities': 'Fællesskaber', 'Best of Reddit': 'Det bedste fra Reddit', 'Right sidebar': 'Højre sidemenu',
    'Message previews': 'Uddrag af beskeder', 'Status': 'Status', 'Channels': 'Kanaler', 'Archived chats': 'Arkiverede chats',
    'Profile pictures': 'Profilbilleder', 'Notifications and sync prompt': 'Besked om notifikationer og synkronisering',
    'Add background color to ads': 'Giv annoncer en baggrundsfarve', 'AI Overview': 'AI-oversigt',

    // Picks
    'Pick…': 'Vælg …', 'Click to hide': 'Klik for at skjule', 'Add CSS': 'Tilføj CSS', 'Add CSS Selector': 'Tilføj CSS-selektor',
    'Edit': 'Redigér', 'Edit pick': 'Redigér valg', 'Remove': 'Fjern', 'Add': 'Tilføj', 'Save': 'Gem', 'Cancel': 'Annullér', 'Done': 'Færdig',
    'Show less': 'Vis færre', 'Show {n} more': 'Vis {n} mere', 'Name': 'Navn', 'Selector': 'Selektor',
    'e.g., Reels button': 'f.eks. Reels-knap', 'e.g., div.class-name': 'f.eks. div.class-name',
    'About CSS selectors': 'Om CSS-selektorer', 'Learn about CSS selectors': 'Læs om CSS-selektorer', 'from': 'hos', 'Mozilla': 'Mozilla',
    'Without a name, the list shows the selector.': 'Uden et navn viser listen selektoren.',
    'Settings are locked, so only the name can change.': 'Indstillingerne er låst, så du kan kun ændre navnet.',
    'CSS Selector cannot be empty': 'CSS-selektoren må ikke være tom', 'This is not a valid CSS selector': 'Det er ikke en gyldig CSS-selektor',
    'This selector is already in the list': 'Selektoren er allerede på listen',

    // Greyscale, Delay and Redirect
    'Greyscale': 'Gråtoner', 'Delay': 'Ventetid', 'Redirect': 'Viderestil', 'On': 'Til', 'Off': 'Fra', 'Turn off': 'Slå fra',
    'Delay by': 'Vent', 'sec': 'sek.', '{n} sec': '{n} sek.', 'Delay opening {site}': 'Vent med at åbne {site}', 'Delay seconds': 'Ventetid i sekunder',
    'Redirect to': 'Viderestil til', 'Redirect from the {site} home page to': 'Viderestil fra startsiden på {site} til',
    'Redirect all of {site} to': 'Viderestil hele {site} til', 'Redirect to another page / website': 'Viderestil til en anden side',
    'Redirect destination': 'Side at viderestille til', 'Redirect from': 'Viderestil fra', 'Remove redirect': 'Fjern viderestilling',
    'Redirects to {site}': 'Viderestilles til {site}', 'Always load {site} on this page': 'Åbn altid {site} på denne side',
    'You are already redirecting from {from} to {to}.': 'Du viderestiller allerede fra {from} til {to}.',
    'Either a page on this site (e.g.': 'Enten en side på denne hjemmeside (f.eks.', ') or another website (e.g.': ') eller en anden hjemmeside (f.eks.', ').': ').',

    // Lock
    'Lock settings': 'Lås indstillinger', 'Unlock settings': 'Lås indstillinger op', 'Locked while settings are locked': 'Kan ikke fjernes, mens indstillingerne er låst',
    'Commit to staying focused?': 'Vil du holde fokus?',
    'Your hidden elements stay hidden until you unlock — and to unlock you will have to wait': 'Det, du har skjult, bliver ved med at være skjult, til du låser op. Og for at låse op skal du vente',
    '1 second': '1 sekund', '{n} seconds': '{n} sekunder', 'Lock in': 'Lås', 'Not now': 'Ikke nu', 'Change the wait time in': 'Skift ventetiden i', 'Settings': 'Indstillinger',
    'Locked in. To change locked settings, click the lock icon again and wait {time}.': 'Låst. Klik på låsen igen, og vent {time} for at ændre det, der er låst.',
    'Nothing to lock yet. Hide something, or turn on Greyscale, Delay or Redirect, then lock.': 'Der er ikke noget at låse endnu. Skjul noget, eller slå Gråtoner, Ventetid eller Viderestil til, og lås så.',
    'What\'s your intention?': 'Hvad vil du her?',

    // Settings
    'Theme': 'Udseende', 'Auto': 'Auto', 'Light': 'Lyst', 'Dark': 'Mørkt', 'Language': 'Sprog', 'Enable manual CSS': 'Brug egne CSS-selektorer',
    'Version {n}': 'Version {n}', 'Accountability': 'Hold fast', 'on': 'på', 'Unlock wait (seconds)': 'Ventetid ved oplåsning (sekunder)',
    'Unlock / delay message': 'Besked, mens du venter', 'Auto-save changes to hidden elements': 'Gem automatisk, hvad der er skjult',
    'FAQ': 'Spørgsmål og svar', 'What sites does it work on?': 'Hvilke hjemmesider virker det på?', 'Works on': 'Virker på',
    ', and supports custom hiding on any other site.': ', og du kan selv vælge, hvad der skal skjules på alle andre hjemmesider.',
    'Getting sound from hidden autoplaying YouTube previews?': 'Er der lyd fra skjulte videopreviews på YouTube?',
    'Nothing happens when I click the checkboxes or the Pick… button': 'Der sker ikke noget, når jeg klikker på felterne eller på Vælg …',
    'Close your browser fully and open it again. The extension needs to re-initialise.': 'Luk browseren helt, og åbn den igen. Udvidelsen skal starte forfra.',
    'Found a bug or have a suggestion? Let us know on': 'Har du fundet en fejl, eller har du et forslag? Skriv til os på', 'or at': 'eller på',
    'Admin': 'Administration', 'Send anonymous usage count': 'Send anonym optælling', 'About the usage count': 'Om optællingen',
    'At most once a day, with an ID that changes monthly. No sites or settings.': 'Højst én gang om dagen, med et id, der skifter hver måned. Ingen hjemmesider eller indstillinger.',
    'Save as default': 'Gem som standard', 'Saving...': 'Gemmer …', 'Saved!': 'Gemt!',
    'Support the Centre for Digital Habits': 'Støt Centre for Digital Habits',

    // First start
    'Focus hides distractions on websites': 'Focus skjuler distraktioner på hjemmesider', 'Private by design': 'Dit privatliv er beskyttet',
    'We collect no personal data. We only count how many people use Focus.': 'Vi indsamler ingen personlige oplysninger. Vi tæller kun, hvor mange der bruger Focus.',
    'We collect no personal data, and Focus sends nothing to us.': 'Vi indsamler ingen personlige oplysninger, og Focus sender ikke noget til os.',
    'How we count': 'Sådan tæller vi',
    'At most once a day, on a day Focus has a rule on a site you visit, it sends one anonymous count with an ID that changes every month. You can turn it off in Settings.':
        'Højst én gang om dagen, når du besøger en hjemmeside, hvor du bruger Focus, sender Focus en anonym optælling med et id, der skifter hver måned. Du kan slå det fra i Indstillinger.',
    'Privacy Policy': 'Privatlivspolitik', 'I agree to the': 'Jeg accepterer', 'End User License Agreement': 'slutbrugerlicensaftalen',
    'Continue': 'Fortsæt', 'Continuing...': 'Fortsætter …', 'Centre for Digital Habits': 'Centre for Digital Habits',
    'is a not-for-profit creating digital focus tools in collaboration with researchers at the universities of Oxford, Copenhagen and Maastricht.':
        'er en nonprofitorganisation, der laver digitale fokusværktøjer i samarbejde med forskere ved universiteterne i Oxford, København og Maastricht.',
    'View the source code on GitHub': 'Se kildekoden på GitHub', '.': '.',

    // Messages
    'Enjoying the extension? A review helps others find it.': 'Er du glad for udvidelsen? En anmeldelse hjælper andre med at finde den.',
    'Leave a review': 'Skriv en anmeldelse', 'I already did': 'Det har jeg gjort', 'Dismiss review prompt': 'Luk beskeden om anmeldelse',
    'Digital Habits: Focus needs to initialise.': 'Digital Habits: Focus skal starte op.', 'Close your browser fully': 'Luk browseren helt', 'and open it again.': ', og åbn den igen.',
    'Reload this page to use Focus on it.': 'Genindlæs siden for at bruge Focus på den.', 'Reload page': 'Genindlæs siden',
    'Could not get tab information. Try reloading the page.': 'Fanen kunne ikke læses. Prøv at genindlæse siden.',
    'Cannot run on this page ({page}).': 'Focus virker ikke på denne side ({page}).',
    'Open a website tab to use Digital Habits: Focus.': 'Åbn en hjemmeside for at bruge Digital Habits: Focus.',
    'Extension cannot modify this page ({page}).': 'Focus kan ikke ændre denne side ({page}).',

    // During a class
    'Your class': 'Din klasse',
    '{class} hides this until {time}: {names}. Your own settings stay as they are.': '{class} skjuler dette indtil kl. {time}: {names}. Dine egne indstillinger ændres ikke.',

    // Choosing on the page
    'Click to select': 'Klik for at vælge', 'Esc or': 'Esc eller', 'Stop choosing (Esc)': 'Stop med at vælge (Esc)', 'Tap something to select it': 'Tryk på noget for at vælge det',
    'Image': 'Billede', 'Video': 'Video', 'Embedded content': 'Indlejret indhold', 'Area with {n} items': 'Område med {n} dele', 'This area': 'Dette område',
    'Hidden area': 'Skjult område', '{name} + {n} more': '{name} + {n} mere', '{n} items': '{n} dele',
    'Hide this area?': 'Skal dette område skjules?', 'Hide': 'Skjul', 'Up': 'Større', 'Down': 'Mindre',
    'Up: the area around (↑)': 'Større: området omkring (↑)', 'Down: an area inside (↓)': 'Mindre: et område indeni (↓)', 'Cancel (Esc)': 'Annullér (Esc)',
    'Previous item': 'Forrige del', 'Next item': 'Næste del', 'Item {i} of {n}': 'Del {i} af {n}', 'Name for this hidden area': 'Navn på det skjulte område',
    'Undo': 'Fortryd', 'Settings are locked': 'Indstillingerne er låst', '1 item hidden on this page': '1 ting er skjult på denne side', '{n} items hidden on this page': '{n} ting er skjult på denne side',
    'Open Focus to rename it or show it again.': 'Åbn Focus for at give den et nyt navn eller vise den igen.',
    'Open Focus to rename them or show them again.': 'Åbn Focus for at give dem nye navne eller vise dem igen.',
    'Opening site after a short delay': 'Hjemmesiden åbner om lidt',

    // Blocker's block page
    'Blocked by Digital Habits: Blocker': 'Blokeret af Digital Habits: Blocker',
    'This site is on your current blocklist.': 'Denne hjemmeside er på din nuværende blokeringsliste.',
    'This site isn\'t one of the ones you\'ve allowed yourself to use.': 'Denne hjemmeside er ikke en af dem, du har givet dig selv lov til at bruge.',
    'Site': 'Hjemmeside', 'Reason': 'Årsag', 'Ends in': 'Slutter om', 'Ends': 'Slutter', 'Started': 'Startede', 'On schedule': 'Efter tidsplan', 'Manual block': 'Startet manuelt',
    'when turned off': 'når den slås fra', 'now': 'nu', '· at {time}': '· kl. {time}', 'Made with': 'Lavet med', 'love': 'kærlighed', 'by': 'af',
};

// Where a website has its own word for something that others call the above.
const DANISH_PARTS = {
    xNotifications: 'Meddelelser', instagramStories: 'Historier', linkedinNews: 'LinkedIn News',
};

const LANGUAGE_KEY = 'language';
const ON_OWN_PAGE = /-extension:$/.test(location.protocol); // the popup or the block page
const browserLanguage = () => (/^da\b/i.test(navigator.language || '') ? 'da' : 'en');
const chosenLanguage = value => (value === 'da' || value === 'en' ? value : browserLanguage());

let focusLanguage = browserLanguage();
// storage.sync answers too late for the popup's first picture, so our own pages keep a copy.
if (ON_OWN_PAGE) try { focusLanguage = chosenLanguage(localStorage.getItem(LANGUAGE_KEY)); } catch (e) { /* no storage */ }

/** A text in the user's language, with {names} filled in. */
function tr(text, values = {}) {
    const found = focusLanguage === 'da' && Object.prototype.hasOwnProperty.call(DANISH, text) ? DANISH[text] : text;
    return found.replace(/\{(\w+)\}/g, (all, name) => (name in values ? String(values[name]) : all));
}

/** The language a page is in, or Focus's own when we have no names in it. */
const pageLanguage = lang => (/^(da|en)\b/i.exec(lang || '') || [focusLanguage])[0].toLowerCase();

/** Name the parts we can hide on a website as the website does in `language`. */
function nameParts(language) {
    for (const label of document.querySelectorAll('.dropdown label[for$="Toggle"]')) {
        const english = label.dataset.english || (label.dataset.english = label.textContent.trim());
        label.textContent = language === 'da' ? DANISH_PARTS[label.htmlFor.replace(/Toggle$/, '')] || DANISH[english] || english : english;
    }
}

/** Translate the texts already in `root`. Not for anything the user wrote. */
function translatePage(root) {
    if (focusLanguage === 'en') return;
    const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
        const node = texts.currentNode;
        if (node.parentNode.closest('script, style, code, [translate="no"]')) continue;
        const [, before, text, after] = node.data.match(/^(\s*)([\s\S]*?)(\s*)$/);
        const found = text && tr(text.replace(/\s+/g, ' '));
        // No space in front of a comma or full stop that Danish needs there.
        if (text && found !== text) node.data = (/^[,.]/.test(found) ? '' : before) + found + after;
    }
    for (const name of ['title', 'aria-label', 'placeholder', 'alt']) {
        for (const el of root.querySelectorAll(`[${name}]`)) el.setAttribute(name, tr(el.getAttribute(name)));
    }
}

chrome.storage.sync.get(LANGUAGE_KEY, result => {
    if (chrome.runtime.lastError) return;
    const language = chosenLanguage(result[LANGUAGE_KEY]);
    if (!ON_OWN_PAGE) { focusLanguage = language; return; }
    try {
        // Chosen on another computer, or the copy is gone.
        if (result[LANGUAGE_KEY]) localStorage.setItem(LANGUAGE_KEY, result[LANGUAGE_KEY]);
        else localStorage.removeItem(LANGUAGE_KEY);
        if (chosenLanguage(localStorage.getItem(LANGUAGE_KEY)) !== focusLanguage) location.reload();
    } catch (e) { /* no storage: the browser's language */ }
});

if (ON_OWN_PAGE) {
    document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.lang = focusLanguage;
        document.title = tr(document.title);
        nameParts(focusLanguage); // until the popup knows which page it is for
        translatePage(document.body);
    });
} else {
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'sync' && changes[LANGUAGE_KEY]) focusLanguage = chosenLanguage(changes[LANGUAGE_KEY].newValue);
    });
}
