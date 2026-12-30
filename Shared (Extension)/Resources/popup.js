document.addEventListener('DOMContentLoaded', function () {
    initializePopup();

    function initializePopup() {
        console.log("Popup initialized.");

        // hide payment field for now
        const paymentField = document.getElementById('payment-status');
        paymentField.style.display = 'none';

        /**
         * iOS Safari extension sheets often don't resolve height:100% to the visible
         * sheet viewport. Pin html/body to the visual viewport so #popup-content can
         * scroll and the footer stays on-screen without drag-to-resize.
         */
        function syncIosPopupSheetLayout() {
            const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
                (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
            if (!isIos) return;

            function isTextEntryElement(el) {
                if (el instanceof HTMLTextAreaElement) return true;
                if (!(el instanceof HTMLInputElement)) return false;
                const type = (el.type || 'text').toLowerCase();
                return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'file', 'color', 'hidden'].includes(type);
            }

            let lastStableHeight = 0;

            const apply = function () {
                const viewport = window.visualViewport;
                const height = Math.round((viewport && viewport.height) || window.innerHeight || 0);
                if (!height) return;
                const isEditing = isTextEntryElement(document.activeElement);
                if (!isEditing) {
                    lastStableHeight = height;
                }
                const appliedHeight = isEditing && lastStableHeight ? lastStableHeight : height;
                const px = appliedHeight + 'px';
                document.documentElement.style.height = px;
                document.documentElement.style.maxHeight = px;
                document.body.style.height = px;
                document.body.style.maxHeight = px;
            };

            apply();
            window.addEventListener('resize', apply);
            if (window.visualViewport) {
                window.visualViewport.addEventListener('resize', apply);
            }
        }
        syncIosPopupSheetLayout();

        // ========================================
        // Theme Management
        // ========================================

        // Media query for system preference
        const systemDarkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');

        /**
         * Apply theme to the document based on preference
         * @param {string} theme - 'system', 'light', or 'dark'
         */
        function applyTheme(theme) {
            const root = document.documentElement;

            if (theme === 'dark') {
                root.classList.add('dark-mode');
            } else if (theme === 'light') {
                root.classList.remove('dark-mode');
            } else {
                // 'system' - match OS/browser preference
                if (systemDarkModeQuery.matches) {
                    root.classList.add('dark-mode');
                } else {
                    root.classList.remove('dark-mode');
                }
            }
        }

        /**
         * Handle system preference change when theme is set to 'system'
         */
        function handleSystemThemeChange(e) {
            chrome.storage.sync.get('themePreference', function (result) {
                if (result.themePreference === 'system' || !result.themePreference) {
                    applyTheme('system');
                }
            });
        }

        // Listen for system theme changes
        systemDarkModeQuery.addEventListener('change', handleSystemThemeChange);

        const THEME_LABELS = { system: 'Auto', light: 'Light', dark: 'Dark' };

        /**
         * Initialize theme from storage and set up the theme selector (custom list: option hover matches FAQ rows)
         */
        function setupTheme() {
            const themeRoot = document.getElementById('themeSelectRoot');
            const themeTrigger = document.getElementById('themeSelectTrigger');
            const themeTriggerText = document.getElementById('themeSelectTriggerText');
            const themeMenu = document.getElementById('themeSelectMenu');
            if (!themeRoot || !themeTrigger || !themeTriggerText || !themeMenu) return;

            // Detect mobile/tablet devices
            const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
                (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

            if (isMobile) {
                const generalSection = document.getElementById('general-section');
                if (generalSection) generalSection.style.display = 'none';
                chrome.storage.sync.set({ themePreference: 'system' });
                applyTheme('system');
                return;
            }

            let currentThemeValue = 'system';

            function setTriggerLabel(value) {
                themeTriggerText.textContent = THEME_LABELS[value] || THEME_LABELS.system;
            }

            function syncOptionSelection() {
                themeMenu.querySelectorAll('[role="option"]').forEach(function (opt) {
                    const selected = opt.getAttribute('data-value') === currentThemeValue;
                    opt.setAttribute('aria-selected', selected ? 'true' : 'false');
                });
            }

            function closeThemeMenu() {
                themeMenu.hidden = true;
                themeTrigger.setAttribute('aria-expanded', 'false');
            }

            function openThemeMenu() {
                themeMenu.hidden = false;
                themeTrigger.setAttribute('aria-expanded', 'true');
                syncOptionSelection();
            }

            // Load saved theme preference
            chrome.storage.sync.get('themePreference', function (result) {
                currentThemeValue = result.themePreference || 'system';
                setTriggerLabel(currentThemeValue);
                applyTheme(currentThemeValue);
            });

            themeTrigger.addEventListener('click', function (e) {
                e.stopPropagation();
                const expanded = themeTrigger.getAttribute('aria-expanded') === 'true';
                if (expanded) {
                    closeThemeMenu();
                } else {
                    openThemeMenu();
                }
            });

            themeMenu.querySelectorAll('[role="option"]').forEach(function (option) {
                option.addEventListener('click', function (e) {
                    e.stopPropagation();
                    currentThemeValue = option.getAttribute('data-value') || 'system';
                    chrome.storage.sync.set({ themePreference: currentThemeValue });
                    applyTheme(currentThemeValue);
                    setTriggerLabel(currentThemeValue);
                    syncOptionSelection();
                    closeThemeMenu();
                });
            });

            document.addEventListener('click', function (e) {
                if (!themeRoot.contains(e.target)) {
                    closeThemeMenu();
                }
            });

            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && themeTrigger.getAttribute('aria-expanded') === 'true') {
                    closeThemeMenu();
                    themeTrigger.focus();
                }
            });
        }

        // Setup theme immediately
        setupTheme();

        const MANUAL_CSS_SELECTORS_KEY = 'manualCssSelectorsEnabled';

        function applyManualCssSelectorsEnabled(enabled) {
            document.body.classList.toggle('manual-css-enabled', enabled);
        }

        function setupManualCssSelectors() {
            const toggle = document.getElementById('manualCssSelectorsToggle');
            if (!toggle) return;

            chrome.storage.sync.get(MANUAL_CSS_SELECTORS_KEY, function (result) {
                const enabled = result[MANUAL_CSS_SELECTORS_KEY] === true;
                toggle.checked = enabled;
                applyManualCssSelectorsEnabled(enabled);
            });

            toggle.addEventListener('change', function () {
                const enabled = toggle.checked;
                chrome.storage.sync.set({ [MANUAL_CSS_SELECTORS_KEY]: enabled });
                applyManualCssSelectorsEnabled(enabled);
            });
        }

        setupManualCssSelectors();

        // Anonymous usage ping (sent from background.js). On by default.
        // Firefox sends no ping, so it gets no switch either.
        const USAGE_PING_KEY = 'usagePingEnabled';

        // ⓘ on a settings row: a tap opens or closes its tooltip on touch screens
        // (a mouse shows it on hover); a tap anywhere else closes it.
        document.addEventListener('click', function (e) {
            const btn = e.target.closest && e.target.closest('.settings-info-btn');
            document.querySelectorAll('.settings-info-btn[aria-expanded="true"]').forEach(function (open) {
                if (open !== btn) open.setAttribute('aria-expanded', 'false');
            });
            if (btn && window.matchMedia('(hover: none)').matches) {
                btn.setAttribute('aria-expanded', btn.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
            }
        });

        function setupUsagePing() {
            const toggle = document.getElementById('usagePingToggle');
            if (!toggle) return;

            if (chrome.runtime.getURL('').startsWith('moz-extension://')) {
                // The switch is all the Admin section holds, so hide the section.
                const section = toggle.closest('.settings-section') || toggle.closest('.settings-row');
                if (section) section.style.display = 'none';
                return;
            }

            chrome.storage.sync.get(USAGE_PING_KEY, function (result) {
                toggle.checked = result[USAGE_PING_KEY] !== false;
            });

            toggle.addEventListener('change', function () {
                chrome.storage.sync.set({ [USAGE_PING_KEY]: toggle.checked });
            });
        }

        setupUsagePing();

        // ========================================
        // EULA (ReDD 2FA parity: revision + storage.local)
        // ========================================
        const EULA_STORAGE_KEY = 'reddfocus_eula';
        const CURRENT_EULA_REVISION = 1; // background.js checks it too (EULA_REVISION)

        // Safari's extension comes with an app, which asks too. Compares notes with it (syncEulaWithApp in
        // background.js) and says whether someone has already agreed.
        function acceptedInApp(callback) {
            if (!chrome.runtime.getURL('').startsWith('safari-web-extension://')) {
                callback(false);
                return;
            }
            let answered = false;
            function answer(accepted) {
                if (answered) return;
                answered = true;
                callback(accepted);
            }
            // Never leave the popup empty because the app is slow to reply.
            setTimeout(answer, 1500, false);
            chrome.runtime.sendMessage({ type: 'syncEula' }, function (accepted) {
                answer(!chrome.runtime.lastError && accepted === true);
            });
        }

        function showEulaOverlayThen(onAccept) {
            const eulaOverlay = document.getElementById('eula-overlay');
            if (!eulaOverlay) {
                onAccept();
                return;
            }
            const errorContainer = document.getElementById('error-prompt');
            const popupContainer = document.getElementById('popup-content');
            const reviewPrompt = document.getElementById('reviewPrompt');
            const messageContainer = document.getElementById('delay-content');
            const saveFooter = document.getElementById('save-controls');
            if (errorContainer) errorContainer.style.display = 'none';
            if (popupContainer) popupContainer.style.display = 'none';
            if (reviewPrompt) reviewPrompt.style.display = 'none';
            if (messageContainer) {
                messageContainer.style.display = 'none';
                messageContainer.classList.remove('show');
            }
            if (saveFooter) saveFooter.style.display = 'none';
            const foot = document.querySelector('footer');
            if (foot) foot.style.display = 'none';
            document.body.classList.add('eula-gate-active');
            document.documentElement.classList.add('eula-gate-active');
            eulaOverlay.style.display = 'block';
            // Firefox sends no usage count (see background.js), so it gets
            // no "we count" line and no "How we count" details.
            if (chrome.runtime.getURL('').startsWith('moz-extension://')) {
                const lead = document.getElementById('eula-privacy-lead');
                if (lead) lead.textContent = 'We collect no personal data, and Focus sends nothing to us.';
                const details = document.getElementById('eula-how-we-count');
                if (details) details.style.display = 'none';
            }
            const checkbox = document.getElementById('eula-agree-checkbox');
            const continueBtn = document.getElementById('eula-continue-btn');
            if (checkbox) checkbox.checked = false;
            if (continueBtn) continueBtn.disabled = true;

            function onCheckboxChange() {
                if (continueBtn) continueBtn.disabled = !checkbox || !checkbox.checked;
            }
            if (checkbox) {
                checkbox.addEventListener('change', onCheckboxChange);
            }
            if (!continueBtn) {
                onAccept();
                return;
            }
            continueBtn.addEventListener('click', function onContinue() {
                if (!checkbox || !checkbox.checked) return;
                continueBtn.removeEventListener('click', onContinue);
                if (checkbox) checkbox.removeEventListener('change', onCheckboxChange);
                const originalText = continueBtn.textContent;
                continueBtn.disabled = true;
                continueBtn.textContent = 'Continuing...';
                const toSet = {};
                toSet[EULA_STORAGE_KEY] = {
                    acceptedRevision: CURRENT_EULA_REVISION,
                    acceptedAt: Date.now()
                };
                chrome.storage.local.set(toSet, function () {
                    acceptedInApp(function () {}); // tells the app
                    eulaOverlay.style.display = 'none';
                    document.body.classList.remove('eula-gate-active');
                    document.documentElement.classList.remove('eula-gate-active');
                    if (foot) foot.style.display = '';
                    continueBtn.textContent = originalText;
                    onAccept();
                });
            });
        }

        function runMain() {
        /*// Check payment status when popup opens"
        checkPaymentStatus();

        function checkPaymentStatus() {
            const paymentText = document.getElementById('payment-text');

            // Send message to check payment status
            chrome.runtime.sendMessage({ type: "checkPurchase" })
                .then(result => {
                    if (result === null) {
                        paymentText.textContent = 'Not available on this browser';
                    } else if (result && result.paid !== undefined) {
                        paymentText.textContent = result.paid ? 'Paid' : 'Not Paid';
                    } else {
                        paymentText.textContent = 'Error';
                    }
                })
                .catch(err => {
                    console.error("Error checking purchase:", err);
                    paymentText.textContent = 'Error';
                });
        }*/

        let isSelectionModeActive = false;
        let currentPlatform = null;
        let currentSiteIdentifier = null;
        let currentPageHostname = null;
        let rememberSettingsEnabled = true; // default
        let isEverySiteLocked = false;
        let isSettingsLocked = false; // this site is locked: on its own, or with every site
        let siteSettings = null;      // what applies on this site (resolveSiteSettings)
        let protectedHiddenAtLock = new Set();
        let unlockWaitTime = 10;
        const DEFAULT_UNLOCK_WAIT_TEXT = "What's your intention?";
        let unlockWaitText = DEFAULT_UNLOCK_WAIT_TEXT;

        function resolveUnlockWaitText(raw) {
            const trimmed = typeof raw === 'string' ? raw.trim() : '';
            return trimmed || DEFAULT_UNLOCK_WAIT_TEXT;
        }

        function unlockWaitTextForInput(raw) {
            if (typeof raw !== 'string') return '';
            const trimmed = raw.trim();
            // Legacy: default was stored as the field value — treat that as empty so placeholder shows
            if (!trimmed || trimmed === DEFAULT_UNLOCK_WAIT_TEXT) return '';
            return raw;
        }

        function updateSaveFooterVisibility() {
            const saveFooterEl = document.getElementById('save-controls');
            if (!saveFooterEl) return;
            const delayEl = document.getElementById('delay-content');
            const isDelayVisible = !!delayEl && delayEl.style.display !== 'none';
            const shouldShow = (rememberSettingsEnabled === false) && !isDelayVisible;
            saveFooterEl.style.display = shouldShow ? 'block' : 'none';
        }

        const reviewLink = document.querySelector('#reviewPrompt .review-link');
        if (reviewLink && typeof window.getReviewStoreUrl === 'function') {
            reviewLink.href = window.getReviewStoreUrl();
        }

        let opensCount = localStorage.getItem('opensCount');
        opensCount = opensCount ? parseInt(opensCount, 10) + 1 : 1;
        localStorage.setItem('opensCount', opensCount);
        let noThanksClicked = localStorage.getItem('noThanksClicked') === 'true';
        if (opensCount % 10 === 0 && !noThanksClicked) {
            var reviewPrompt = document.getElementById('reviewPrompt');
            if (reviewPrompt) reviewPrompt.style.display = 'block';
        }
        function hideReviewPrompt() {
            var reviewPrompt = document.getElementById('reviewPrompt');
            if (reviewPrompt) reviewPrompt.style.display = 'none';
        }

        function dismissReviewPromptPermanently() {
            localStorage.setItem('noThanksClicked', 'true');
            hideReviewPrompt();
        }

        const noThanksButton = document.getElementById('noThanksButton');
        if (noThanksButton) {
            noThanksButton.addEventListener('click', dismissReviewPromptPermanently);
        }
        if (reviewLink) {
            // tabs.create: <a target="_blank"> can navigate the iOS Safari popup itself.
            // Prefer getReviewStoreUrl() — reviewLink.href expands "#" to an invalid extension URL.
            reviewLink.addEventListener('click', function (event) {
                event.preventDefault();
                dismissReviewPromptPermanently();
                const url = typeof window.getReviewStoreUrl === 'function'
                    ? window.getReviewStoreUrl()
                    : '';
                if (!url || !/^https?:/i.test(url)) return;
                chrome.tabs.create({ url });
            });
        }
        const reviewDismissButton = document.getElementById('reviewDismissButton');
        if (reviewDismissButton) {
            reviewDismissButton.addEventListener('click', hideReviewPrompt);
        }

        function clampSecondsField(value, min = 5, max = 600) {
            const parsed = parseInt(value, 10);
            if (isNaN(parsed) || parsed < min) return min;
            if (parsed > max) return max;
            return parsed;
        }

        const REPEAT_LIMITS = { min: REPEAT_SECONDS_MIN, max: REPEAT_SECONDS_MAX };

        function bindSecondsFieldCommit(input, options) {
            if (!input) return;
            const min = (options && options.min) || 5;
            const max = (options && options.max) || 600;

            function commit() {
                if (options && typeof options.isProtected === 'function' && options.isProtected()) {
                    if (options.getRestoreValue) {
                        input.value = clampSecondsField(options.getRestoreValue(), min, max);
                    }
                    return;
                }
                const seconds = clampSecondsField(input.value, min, max);
                input.value = seconds;
                if (options && typeof options.onCommit === 'function') {
                    options.onCommit(seconds);
                }
            }

            // Cap over-max immediately while typing; allow empty / under-min until commit.
            input.addEventListener('input', function () {
                if (options && typeof options.isProtected === 'function' && options.isProtected()) return;
                if (input.value === '') return;
                const parsed = parseInt(input.value, 10);
                if (!isNaN(parsed) && parsed > max) {
                    input.value = max;
                    if (options && typeof options.onCommit === 'function') {
                        options.onCommit(max);
                    }
                }
            });

            // Floor empty / under-min (and re-cap max) on commit.
            input.addEventListener('change', commit);
            input.addEventListener('blur', commit);
            input.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    input.blur();
                }
            });
        }

        function readSiteSettings(callback) {
            chrome.storage.sync.get(siteSettingKeys(currentSiteIdentifier), function (stored) {
                callback(resolveSiteSettings(stored, currentSiteIdentifier, currentPageHostname), stored);
            });
        }

        /** Save one value, or remove it when it is undefined (or an empty list, which Safari can't save). */
        function saveSetting(key, value, callback) {
            const done = callback || function () { void chrome.runtime.lastError; };
            if (value === undefined || (Array.isArray(value) && value.length === 0)) chrome.storage.sync.remove(key, done);
            else chrome.storage.sync.set({ [key]: value }, done);
        }

        /**
         * Save a setting that sites share. A site that is locked on its own keeps
         * what it has, so changing this is no way around its lock.
         */
        function saveCentralSetting(key, value, callback) {
            chrome.storage.sync.get(null, function (stored) {
                const kept = lockedValuesToSave(stored);
                if (Object.keys(kept).length === 0) saveSetting(key, value, callback);
                else chrome.storage.sync.set(kept, () => saveSetting(key, value, callback));
            });
        }

        /** Show the stored settings: this site's cards, the defaults in Settings, and the lock. */
        function showSiteSettings(site, stored) {
            siteSettings = site;
            isEverySiteLocked = site.everySiteLocked;
            isSettingsLocked = site.locked;
            unlockWaitTime = clampSecondsField(site.unlockSeconds);
            unlockWaitText = resolveUnlockWaitText(site.message);

            const byId = id => document.getElementById(id);
            const setValue = function (id, value) {
                const el = byId(id);
                // Leave a field alone while it is being typed in.
                if (el && el !== document.activeElement) el.value = value;
            };
            const setChecked = function (id, value) {
                const el = byId(id);
                if (el && el.checked !== value) el.checked = value;
            };

            // With auto-save off, this visit's own choices are on the cards.
            if (rememberSettingsEnabled) {
                setChecked('grayscaleToggle', site.greyscaleOn);
                setChecked('accessDelayToggle', site.delayOn);
            }
            setValue('accessDelaySeconds', clampSecondsField(site.delaySeconds));
            setValue('accessDelayRepeatSeconds', site.repeatSeconds);

            setChecked('defaultDelayToggle', stored.defaultDelayOn === true);
            setChecked('defaultGreyscaleToggle', stored.defaultGreyscaleOn === true);
            setChecked('defaultsEverywhereToggle', stored.defaultsEverywhere === true);
            setValue('defaultDelaySeconds', clampSecondsField(site.defaultDelaySeconds));
            setValue('defaultRepeatSeconds', site.defaultRepeatSeconds);
            setValue('defaultMessage', unlockWaitTextForInput(stored.waitText));
            setValue('messageSize', site.messageSize);
            setValue('messageFont', site.messageFont);
            setChecked('messageItalicToggle', site.messageItalic);
            setChecked('messageBoldToggle', site.messageBold);
            setValue('waitTime', clampSecondsField(site.defaultUnlockSeconds));
            setValue('exceptionSites', (Array.isArray(stored.exceptionSites) ? stored.exceptionSites : []).join('\n'));

            const messageInput = byId('waitText');
            if (messageInput) messageInput.placeholder = resolveUnlockWaitText(stored.waitText);
            setValue('waitText', unlockWaitTextForInput(stored[`${currentSiteIdentifier}WaitText`]));

            const messageBox = byId('delay-message');
            const countdownBox = byId('delay-time');
            if (messageBox) styleMessage(messageBox, site);
            // Not while someone is waiting to unlock.
            if (byId('delay-content') && byId('delay-content').style.display === 'none') {
                if (messageBox) messageBox.innerText = unlockWaitText;
                if (countdownBox) countdownBox.innerText = unlockWaitTime;
            }

            const useDefaults = byId('useDefaultsToggle');
            if (useDefaults) {
                useDefaults.checked = site.usesDefaults;
                const note = byId('use-defaults-note');
                note.textContent = !site.isException ? ''
                    : site.siteLocked ? 'This site is on your exception list, and locked on its own.'
                        : 'This site is on your exception list: no defaults, and locking every site leaves it out.';
                note.hidden = !note.textContent;
            }
            updateLockIcon();
            updateDefaultsLock();
        }

        function refreshSiteSettings(callback) {
            if (!currentSiteIdentifier) return;
            readSiteSettings(function (site, stored) {
                showSiteSettings(site, stored);
                updateLockProtectedUI();
                if (callback) callback(site, stored);
            });
        }

        /** While every site is locked, the defaults and the exceptions can't change, so they are no way around it. */
        function updateDefaultsLock() {
            ['defaultDelayToggle', 'defaultGreyscaleToggle', 'defaultsEverywhereToggle', 'defaultDelaySeconds',
                'defaultRepeatSeconds', 'defaultMessage', 'waitTime', 'exceptionSites', 'addExceptionButton'].forEach(function (id) {
                const el = document.getElementById(id);
                if (el) el.disabled = isEverySiteLocked;
            });
            const useDefaults = document.getElementById('useDefaultsToggle');
            if (useDefaults) useDefaults.disabled = isSettingsLocked || !!(siteSettings && siteSettings.isException);
            const addButton = document.getElementById('addExceptionButton');
            if (addButton && siteSettings && siteSettings.isException) addButton.disabled = true;
        }

        /** A site's own choice for Greyscale or Delay; the same as its defaults needs no choice of its own. */
        function saveSiteFeature(suffix, enabled) {
            if (!isRememberEnabled()) {
                applySettingChange(currentSiteIdentifier + suffix, enabled);
                return;
            }
            const inherited = suffix === 'AccessDelay' ? siteSettings && siteSettings.inheritedDelayOn : siteSettings && siteSettings.inheritedGreyscaleOn;
            // On a locked site what is switched on stays its own, whatever happens to the defaults.
            const followDefaults = !!(siteSettings && siteSettings.usesDefaults && !siteSettings.siteLocked);
            saveSetting(`${currentSiteIdentifier}${suffix}Status`, followDefaults && inherited === enabled ? undefined : enabled);
        }

        /** Greyscale, Delay and Redirect cards: a switch above them hands this site to the defaults. */
        function setupUseDefaults(wrapper) {
            const row = document.createElement('div');
            row.className = 'use-defaults-row';
            row.innerHTML = `
                <span id="use-defaults-label" class="use-defaults-label">Use my defaults here</span>
                <label class="enforcement-switch" for="useDefaultsToggle">
                    <input type="checkbox" id="useDefaultsToggle" name="useDefaultsToggle" aria-labelledby="use-defaults-label">
                    <span class="enforcement-slider"></span>
                </label>
                <p id="use-defaults-note" class="use-defaults-note" hidden></p>`;
            wrapper.prepend(row);

            const toggle = document.getElementById('useDefaultsToggle');
            toggle.addEventListener('change', function () {
                if (isSettingsLocked || (siteSettings && siteSettings.isException)) {
                    toggle.checked = !!(siteSettings && siteSettings.usesDefaults);
                    return;
                }
                const id = currentSiteIdentifier;
                const enabled = toggle.checked;
                const save = () => saveSetting(`${id}UseDefaults`, enabled, function () {
                    refreshSiteSettings(function (site, stored) {
                        if (enabled && stored.defaultDelayOn !== true && stored.defaultGreyscaleOn !== true) {
                            showToast('Your defaults don\'t turn anything on yet. Choose what they do in Settings.');
                        }
                    });
                });
                // Switching on hands the site over: its own delay and greyscale choices go.
                if (enabled) {
                    chrome.storage.sync.remove(['AccessDelayStatus', 'AccessDelaySeconds', 'AccessDelayRepeatSeconds', 'GrayscaleStatus'].map(k => id + k), save);
                } else {
                    save();
                }
            });
        }

        function setupDefaultsSettings() {
            const byId = id => document.getElementById(id);
            [['defaultDelayToggle', 'defaultDelayOn'], ['defaultGreyscaleToggle', 'defaultGreyscaleOn'],
                ['defaultsEverywhereToggle', 'defaultsEverywhere']].forEach(function ([id, key]) {
                const toggle = byId(id);
                if (!toggle) return;
                toggle.addEventListener('change', function () {
                    if (isEverySiteLocked) {
                        toggle.checked = !toggle.checked;
                        return;
                    }
                    saveCentralSetting(key, toggle.checked, () => refreshSiteSettings());
                });
            });

            [['defaultDelaySeconds', 'defaultDelaySeconds', {}], ['defaultRepeatSeconds', 'defaultRepeatSeconds', REPEAT_LIMITS],
                ['waitTime', 'defaultUnlockSeconds', {}]].forEach(function ([id, settingName, limits]) {
                bindSecondsFieldCommit(byId(id), Object.assign({
                    isProtected: () => isEverySiteLocked,
                    getRestoreValue: () => siteSettings[settingName],
                    onCommit: function (seconds) {
                        if (siteSettings && siteSettings[settingName] === seconds) return;
                        saveCentralSetting(id, seconds, () => refreshSiteSettings());
                    }
                }, limits));
            });

            const defaultMessage = byId('defaultMessage');
            if (defaultMessage) {
                defaultMessage.addEventListener('input', function () {
                    if (isEverySiteLocked) return;
                    saveCentralSetting('waitText', this.value, () => refreshSiteSettings());
                });
            }

            // How the message looks is no way around the lock, so it can change while locked.
            [['messageSize', 'medium'], ['messageFont', 'standard']].forEach(function ([key, original]) {
                const select = byId(key);
                if (!select) return;
                select.addEventListener('change', function () {
                    saveSetting(key, select.value === original ? undefined : select.value, () => refreshSiteSettings());
                });
            });
            [['messageItalic', true], ['messageBold', false]].forEach(function ([key, original]) {
                const toggle = byId(key + 'Toggle');
                if (!toggle) return;
                toggle.addEventListener('change', function () {
                    saveSetting(key, toggle.checked === original ? undefined : toggle.checked, () => refreshSiteSettings());
                });
            });
            setupDelayPreview();

            const exceptions = byId('exceptionSites');
            const saveExceptions = function (text) {
                if (isEverySiteLocked) return;
                const lines = text.split(/[\s,]+/).filter(Boolean);
                const sites = Array.from(new Set(lines.map(tidySiteName).filter(Boolean)));
                const skipped = lines.filter(line => !tidySiteName(line));
                exceptions.value = sites.join('\n');
                saveCentralSetting('exceptionSites', sites, function () {
                    if (chrome.runtime.lastError) showToast('That list is too long to save. Try removing a few sites.');
                    refreshSiteSettings();
                });
                if (skipped.length) showToast(`Skipped "${skipped[0].slice(0, 40)}", which isn't a website address.`);
            };
            if (exceptions) exceptions.addEventListener('change', function () { saveExceptions(exceptions.value); });
            const addButton = byId('addExceptionButton');
            if (addButton && exceptions) {
                addButton.textContent = `Add ${getPopupDisplayHost()}`;
                addButton.addEventListener('click', function () {
                    saveExceptions(exceptions.value + '\n' + currentPageHostname);
                });
            }
        }

        /** Preview the delay screen on the page behind the popup. It follows changes made here while it shows. */
        function setupDelayPreview() {
            const button = document.getElementById('previewDelayButton');
            if (!button) return;
            let showing = false;
            button.addEventListener('click', function () {
                chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                    if (!tabs || !tabs[0]) return;
                    chrome.tabs.sendMessage(tabs[0].id, { type: 'previewDelay', show: !showing }, function (response) {
                        const failed = !!chrome.runtime.lastError || !response;
                        showing = !failed && response.showing === true;
                        button.textContent = showing ? 'Close preview' : 'Preview';
                        if (failed) showToast('The preview can\'t show on this page. Reload it, or try another website.');
                        else if (response.delayIsOn) showToast('The delay is showing on this page right now, so you can see it there.');
                    });
                });
            });
        }

        function setupUnlockSettings(siteIdentifier) {
            if (!siteIdentifier) return;
            const waitTextInput = document.getElementById("waitText");
            if (waitTextInput) {
                waitTextInput.addEventListener('input', function () {
                    if (isSettingsLocked) return;
                    saveSetting(`${siteIdentifier}WaitText`, this.value.trim() ? this.value : undefined, () => refreshSiteSettings());
                });
            }
        }

        function isElementHidden(elementKey, toggleEl) {
            if (!toggleEl) return false;
            if (toggleEl.tagName === 'BUTTON') {
                return toggleEl.getAttribute('data-state') !== 'On';
            }
            if (toggleEl.type === 'checkbox') {
                return toggleEl.checked;
            }
            return false;
        }

        /** What the lock would protect right now: hidden elements and features that are on. */
        function collectLockableItems() {
            const items = new Set();
            if (currentPlatform) {
                elementsThatCanBeHidden.filter(e => e.startsWith(currentPlatform)).forEach(function (item) {
                    const toggleEl = document.getElementById(item + 'Toggle');
                    if (isElementHidden(item, toggleEl)) {
                        items.add(item);
                    }
                });
            }
            if (currentSiteIdentifier) {
                const grayscaleToggle = document.getElementById('grayscaleToggle');
                if (grayscaleToggle && grayscaleToggle.checked) {
                    items.add(`${currentSiteIdentifier}Grayscale`);
                }
                const accessDelayToggle = document.getElementById('accessDelayToggle');
                if (accessDelayToggle && accessDelayToggle.checked) {
                    items.add(`${currentSiteIdentifier}AccessDelay`);
                }
                const redirectToggle = document.getElementById('redirectToggle');
                if (redirectToggle && redirectToggle.checked) {
                    items.add(`${currentSiteIdentifier}Redirect`);
                }
                const redirectUrlInput = document.getElementById('redirectUrl');
                if (redirectUrlInput && redirectUrlInput.value.trim()) {
                    items.add(`${currentSiteIdentifier}RedirectUrl`);
                }
            }
            return items;
        }

        /** Something to lock: an item above, or at least one of the user's own picks. */
        function hasSomethingToLock() {
            // A saved redirect address with Redirect off is not something to lock.
            const active = Array.from(collectLockableItems()).filter(function (key) {
                return !key.endsWith('RedirectUrl');
            });
            if (active.length > 0) return true;
            const listId = (currentPlatform ? currentSiteIdentifier : 'generic') + 'CustomElements';
            const list = document.getElementById(listId);
            return !!(list && list.children.length > 0);
        }

        /** The same question for every site and the defaults, from what is saved. */
        function hasSomethingToLockAnywhere(stored) {
            if (stored.defaultDelayOn === true || stored.defaultGreyscaleOn === true) return true;
            const platformSwitches = platformsWeTarget.map(p => p + 'Status');
            return Object.keys(stored).some(function (key) {
                const value = stored[key];
                if (key.endsWith('CustomHiddenElements')) return Array.isArray(value) && value.length > 0;
                if (key === 'youtubeThumbnailsStatus') return !!value && value !== 'On';
                return key.endsWith('Status') && !platformSwitches.includes(key) && value === true;
            });
        }

        function captureProtectedHiddenSnapshot() {
            protectedHiddenAtLock = collectLockableItems();
        }

        function updateLockIcon() {
            const lockBtn = document.getElementById('settings-lock-btn');
            const unlockedIcon = document.getElementById('lock-icon-unlocked');
            const lockedIcon = document.getElementById('lock-icon-locked');
            if (!lockBtn || !unlockedIcon || !lockedIcon) return;

            unlockedIcon.style.display = isSettingsLocked ? 'none' : 'block';
            lockedIcon.style.display = isSettingsLocked ? 'block' : 'none';
            lockBtn.title = !isSettingsLocked ? (isEverySiteLocked ? 'Every site is locked except this one' : 'Lock settings')
                : isLockedWithEverySite() ? 'Every site is locked. Click to unlock' : 'This site is locked. Click to unlock';
            lockBtn.setAttribute('aria-label', lockBtn.title);
            lockBtn.setAttribute('aria-pressed', isSettingsLocked ? 'true' : 'false');

            const waitTextInput = document.getElementById('waitText');
            const frictionCustomisation = document.querySelector('.friction-customisation');
            if (waitTextInput) waitTextInput.disabled = isSettingsLocked;
            if (frictionCustomisation) {
                frictionCustomisation.classList.toggle('lock-protected-settings', isSettingsLocked);
            }
        }

        /** While settings are locked, a ticked pick can't be unticked or removed; only its name can change. */
        function isPickLocked(enabled) {
            return isSettingsLocked && enabled;
        }

        function updatePickLockUI() {
            document.querySelectorAll('.custom-elements .a-toggle.custom-element').forEach(function (row) {
                const checkbox = row.querySelector('input[type="checkbox"]');
                const removeButton = row.querySelector('.remove-symbol');
                const locked = isPickLocked(!!(checkbox && checkbox.checked));
                row.classList.toggle('lock-protected', locked);
                if (removeButton) {
                    removeButton.disabled = locked;
                    removeButton.title = locked ? 'Locked while settings are locked' : 'Remove';
                }
            });
        }

        function updateLockProtectedUI() {
            updatePickLockUI();
            if (currentPlatform) {
                elementsThatCanBeHidden.filter(e => e.startsWith(currentPlatform)).forEach(function (item) {
                    const toggleEl = document.getElementById(item + 'Toggle');
                    const row = toggleEl ? toggleEl.closest('.a-toggle') : null;
                    if (!row) return;
                    const shouldProtect = isSettingsLocked &&
                        protectedHiddenAtLock.has(item) &&
                        isElementHidden(item, toggleEl);
                    row.classList.toggle('lock-protected', shouldProtect);
                });
            }
            if (currentSiteIdentifier) {
                const grayscaleToggle = document.getElementById('grayscaleToggle');
                const grayscaleRow = document.getElementById('grayscale-toggle-row');
                if (grayscaleToggle && grayscaleRow) {
                    const grayscaleKey = `${currentSiteIdentifier}Grayscale`;
                    const shouldProtect = isSettingsLocked &&
                        protectedHiddenAtLock.has(grayscaleKey) &&
                        grayscaleToggle.checked;
                    grayscaleRow.classList.toggle('lock-protected', shouldProtect);
                }
                const accessDelayToggle = document.getElementById('accessDelayToggle');
                const accessDelayRow = document.getElementById('access-delay-toggle-row');
                const accessDelaySeconds = document.getElementById('accessDelaySeconds');
                if (accessDelayToggle && accessDelayRow) {
                    const accessDelayKey = `${currentSiteIdentifier}AccessDelay`;
                    const shouldProtect = isSettingsLocked &&
                        protectedHiddenAtLock.has(accessDelayKey) &&
                        accessDelayToggle.checked;
                    accessDelayRow.classList.toggle('lock-protected', shouldProtect);
                    if (accessDelaySeconds) accessDelaySeconds.disabled = shouldProtect;
                    const accessDelayRepeat = document.getElementById('accessDelayRepeatSeconds');
                    if (accessDelayRepeat) accessDelayRepeat.disabled = shouldProtect;
                }
                const redirectToggle = document.getElementById('redirectToggle');
                const redirectRow = document.getElementById('redirect-toggle-row');
                const redirectUrlInput = document.getElementById('redirectUrl');
                if (redirectToggle && redirectRow) {
                    const redirectKey = `${currentSiteIdentifier}Redirect`;
                    const redirectUrlKey = `${currentSiteIdentifier}RedirectUrl`;
                    const shouldProtectToggle = isSettingsLocked &&
                        protectedHiddenAtLock.has(redirectKey) &&
                        redirectToggle.checked;
                    const shouldProtectUrl = isSettingsLocked &&
                        protectedHiddenAtLock.has(redirectUrlKey);
                    redirectRow.classList.toggle('lock-protected', shouldProtectToggle);
                    redirectRow.classList.toggle('redirect-url-locked', shouldProtectUrl);
                    if (redirectUrlInput) {
                        redirectUrlInput.disabled = shouldProtectUrl;
                        redirectUrlInput.readOnly = shouldProtectUrl;
                    }
                    const allPagesToggle = document.getElementById('redirectAllPages');
                    if (allPagesToggle) allPagesToggle.disabled = shouldProtectUrl;
                }
            }
        }

        function isLockedWithEverySite() {
            return isEverySiteLocked && !(siteSettings && siteSettings.isException);
        }

        /** After a lock was saved or removed: protect what is on now, or let go of it. */
        function applyLockChange(callback) {
            readSiteSettings(function (site, stored) {
                showSiteSettings(site, stored);
                if (site.locked) captureProtectedHiddenSnapshot();
                else protectedHiddenAtLock.clear();
                updateLockProtectedUI();
                if (callback) callback();
            });
        }

        function lockThisSite(callback) {
            readSiteSettings(function (site) {
                chrome.storage.sync.set({
                    [`${currentSiteIdentifier}LockedValues`]: valuesToKeep(site),
                    [`${currentSiteIdentifier}SettingsLocked`]: true
                }, () => applyLockChange(callback));
            });
        }

        function lockEverySite(callback) {
            saveSetting('allSettingsLocked', true, () => applyLockChange(callback));
        }

        /** Unlock after the wait: this site's own lock, the lock on every site, or both. */
        function unlockAfterWait(what) {
            runUnlockCountdown(function () {
                const keys = [];
                if (what.thisSite) keys.push(`${currentSiteIdentifier}SettingsLocked`, `${currentSiteIdentifier}LockedValues`);
                if (what.everySite) keys.push('allSettingsLocked');
                chrome.storage.sync.remove(keys, () => applyLockChange(function () {
                    if (!what.everySite) return;
                    chrome.storage.sync.get(null, function (stored) {
                        const others = Object.keys(stored).some(key => key.endsWith('SettingsLocked') && stored[key] === true);
                        if (others) showToast('Every site is unlocked, except those you locked on their own.');
                    });
                }));
            });
        }

        function openSettingsPanel(options) {
            const faqDropdown = document.getElementById('faq-dropdown');
            const faqOverlay = document.getElementById('faq-overlay');
            if (!faqDropdown || !faqOverlay) return;

            faqDropdown.style.display = 'block';
            faqOverlay.style.display = 'block';
            document.body.classList.add('modal-open');
            // The popup grows to its full height while Settings is open (popup.css).
            document.body.classList.add('settings-open');
            setupSettingsPanelTabOrder(options || {});

            const scrollToId = options && options.scrollToId;
            if (scrollToId) {
                const target = document.getElementById(scrollToId);
                if (target) {
                    requestAnimationFrame(function () {
                        target.scrollIntoView({ block: 'nearest' });
                    });
                }
            }
        }

        let settingsTabTrapHandler = null;

        function closeSettingsPanel() {
            const faqDropdown = document.getElementById('faq-dropdown');
            const faqOverlay = document.getElementById('faq-overlay');
            if (faqDropdown) faqDropdown.style.display = 'none';
            if (faqOverlay) faqOverlay.style.display = 'none';
            document.body.classList.remove('modal-open');
            document.body.classList.remove('settings-open');
            if (settingsTabTrapHandler) {
                document.removeEventListener('keydown', settingsTabTrapHandler);
                settingsTabTrapHandler = null;
            }
            setupPopupTabOrder();
            clearPopupAutofocus();
        }

        function clearPopupAutofocus() {
            const active = document.activeElement;
            if (active && active !== document.body && typeof active.blur === 'function') {
                active.blur();
            }
        }

        function setupSettingsPanelTabOrder(options) {
            const settingsRoot = document.getElementById('faq-dropdown');
            if (!settingsRoot || settingsRoot.style.display === 'none') return;

            document.querySelectorAll('a, button, input, select, textarea, [tabindex]').forEach(function (el) {
                if (settingsRoot.contains(el)) return;
                el.tabIndex = -1;
            });

            const firstFaqItem = settingsRoot.querySelector('.settings-panel-faq .faq-item');
            if (firstFaqItem) {
                firstFaqItem.querySelectorAll('.faq-content a').forEach(function (link) {
                    link.tabIndex = -1;
                });
            }
            settingsRoot.querySelectorAll('#themeSelectMenu [role="option"]').forEach(function (el) {
                el.tabIndex = -1;
            });

            function isSettingsFocusable(el) {
                if (!(el instanceof HTMLAnchorElement ||
                    el instanceof HTMLButtonElement ||
                    el instanceof HTMLInputElement ||
                    el instanceof HTMLSelectElement ||
                    el instanceof HTMLTextAreaElement)) {
                    return false;
                }
                if (el.disabled) return false;
                if (el.closest('#themeSelectMenu')) return false;
                if (el instanceof HTMLAnchorElement && el.closest('.faq-content')) return false;
                if (el.closest('[hidden]')) return false;
                const section = el.closest('.settings-section');
                if (section && section.style.display === 'none') return false;
                const switchRoot = el.closest('.enforcement-switch');
                if (switchRoot) {
                    return !!(switchRoot.offsetWidth || switchRoot.offsetHeight || switchRoot.getClientRects().length);
                }
                return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
            }

            const focusables = [];
            settingsRoot.querySelectorAll('a, button, input, select, textarea').forEach(function (el) {
                if (!isSettingsFocusable(el)) {
                    el.tabIndex = -1;
                    return;
                }
                focusables.push(el);
            });

            focusables.forEach(function (el, index) {
                el.tabIndex = index + 1;
            });

            if (settingsTabTrapHandler) {
                document.removeEventListener('keydown', settingsTabTrapHandler);
            }

            function isLiveFocusable(el) {
                if (el.disabled) return false;
                const switchRoot = el.closest('.enforcement-switch');
                if (switchRoot) {
                    return !!(switchRoot.offsetWidth || switchRoot.offsetHeight || switchRoot.getClientRects().length);
                }
                return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
            }

            settingsTabTrapHandler = function (e) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closeSettingsPanel();
                    return;
                }
                if (e.key !== 'Tab') return;

                const live = focusables.filter(isLiveFocusable);
                if (live.length === 0) return;

                const first = live[0];
                const last = live[live.length - 1];
                const active = document.activeElement;

                if (!settingsRoot.contains(active)) {
                    e.preventDefault();
                    first.focus();
                    return;
                }

                if (e.shiftKey) {
                    if (active === first) {
                        e.preventDefault();
                        last.focus();
                    }
                } else if (active === last) {
                    e.preventDefault();
                    first.focus();
                }
            };
            document.addEventListener('keydown', settingsTabTrapHandler);

            const focusId = options && options.focusId;
            if (focusId) {
                const focusEl = document.getElementById(focusId);
                if (focusEl && !focusEl.disabled) {
                    focusEl.focus();
                    return;
                }
            }
            clearPopupAutofocus();
        }

        /** A short message at the bottom of the popup that goes away by itself. */
        function showToast(message) {
            const existing = document.getElementById('popup-toast');
            if (existing) existing.remove();
            const toast = document.createElement('div');
            toast.id = 'popup-toast';
            toast.className = 'popup-toast';
            toast.setAttribute('role', 'status');
            toast.textContent = message;
            document.body.appendChild(toast);
            requestAnimationFrame(function () { toast.classList.add('is-visible'); });
            setTimeout(function () {
                toast.classList.remove('is-visible');
                setTimeout(function () { toast.remove(); }, 250);
            }, 6000);
        }

        /**
         * The dialog behind the padlock.
         * options: title, message (HTML), actions [{ id, label, run, disabled }] with the
         * main one first, cancelLabel, onCancel, focusCancel, showWaitLink.
         */
        function showLockDialog(options) {
            const overlay = document.createElement('div');
            overlay.className = 'edit-dialog-overlay lock-start-overlay';

            const dialog = document.createElement('div');
            dialog.className = 'lock-start-dialog';
            dialog.setAttribute('role', 'dialog');
            dialog.setAttribute('aria-modal', 'true');
            dialog.setAttribute('aria-labelledby', 'lock-start-title');
            dialog.setAttribute('aria-describedby', 'lock-start-message');
            dialog.innerHTML = `
                <div class="lock-start-icon" aria-hidden="true">
                    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                    </svg>
                </div>
                <h3 id="lock-start-title">${options.title}</h3>
                <p id="lock-start-message" class="lock-start-message">${options.message}</p>
                ${options.actions.map((action, index) => `<button type="button" id="${action.id}"${action.disabled ? ' disabled' : ''}
                    class="${index === 0 ? 'lock-start-primary-btn' : 'lock-start-secondary-btn'}">${action.label}</button>`).join('')}
                <button type="button" id="cancel-lock-start" class="lock-start-secondary-btn lock-start-cancel-btn">${options.cancelLabel || 'Not now'}</button>
                ${options.showWaitLink ? '<p class="lock-start-footer">Change the wait time in <button type="button" id="lock-start-settings-link" class="lock-start-settings-link">Settings</button>.</p>' : ''}`;

            overlay.appendChild(dialog);
            document.body.appendChild(overlay);
            document.body.classList.add('modal-open');

            const titleEl = dialog.querySelector('#lock-start-title');
            if (titleEl) titleEl.tabIndex = -1;

            const actionBtns = options.actions.map(action => dialog.querySelector('#' + action.id));
            const cancelBtn = dialog.querySelector('#cancel-lock-start');
            const settingsBtn = dialog.querySelector('#lock-start-settings-link');
            const modalFocusables = [...actionBtns, cancelBtn, settingsBtn].filter(Boolean);

            document.querySelectorAll('a, button, input, select, textarea, [tabindex]').forEach(function (el) {
                if (overlay.contains(el)) return;
                el.tabIndex = -1;
            });
            modalFocusables.forEach(function (el) {
                el.tabIndex = 0;
            });

            const onLockStartKeydown = function (e) {
                if (e.key === 'Escape') {
                    closeDialog();
                    return;
                }
                if (e.key !== 'Tab') return;

                const focusables = modalFocusables.filter(function (el) {
                    return !el.disabled && (el.offsetWidth || el.offsetHeight || el.getClientRects().length);
                });
                if (focusables.length === 0) return;

                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                const active = document.activeElement;

                if (!overlay.contains(active)) {
                    e.preventDefault();
                    first.focus();
                    return;
                }

                if (e.shiftKey) {
                    if (active === first) {
                        e.preventDefault();
                        last.focus();
                    }
                } else if (active === last) {
                    e.preventDefault();
                    first.focus();
                }
            };

            const closeDialog = function (options) {
                document.removeEventListener('keydown', onLockStartKeydown);
                if (overlay.parentNode) document.body.removeChild(overlay);
                if (!(options && options.keepModalOpen)) {
                    document.body.classList.remove('modal-open');
                }
                setupPopupTabOrder();
                if (!(options && options.keepModalOpen)) {
                    clearPopupAutofocus();
                }
            };

            options.actions.forEach(function (action, index) {
                actionBtns[index].addEventListener('click', function () {
                    closeDialog();
                    action.run();
                });
            });
            cancelBtn.addEventListener('click', function () {
                closeDialog();
                if (options.onCancel) options.onCancel();
            });
            if (settingsBtn) settingsBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                closeDialog({ keepModalOpen: true });
                // Defer so the originating click cannot immediately dismiss Settings.
                setTimeout(function () {
                    openSettingsPanel({ scrollToId: 'accountability-section', focusId: 'waitTime' });
                }, 0);
            });
            overlay.addEventListener('click', function (e) {
                if (e.target === overlay) closeDialog();
            });
            document.addEventListener('keydown', onLockStartKeydown);

            (options.focusCancel ? cancelBtn : actionBtns.find(btn => !btn.disabled) || cancelBtn).focus();
        }

        function runUnlockCountdown(onComplete) {
            const popupContainer = document.getElementById('popup-content');
            const messageContainer = document.getElementById('delay-content');
            const errorContainer = document.getElementById('error-prompt');
            const messageBox = document.getElementById('delay-message');
            const countdownBox = document.getElementById('delay-time');
            const saveFooter = document.getElementById('save-controls');
            const helpContainer = document.getElementById('help-container');

            if (!popupContainer || !messageContainer || !countdownBox) {
                if (onComplete) onComplete();
                return;
            }

            if (messageBox) messageBox.innerText = unlockWaitText;
            let countdown = clampSecondsField(unlockWaitTime);
            countdownBox.innerText = countdown;

            popupContainer.style.display = 'none';
            if (helpContainer) helpContainer.style.display = 'none';
            if (errorContainer) errorContainer.style.display = 'none';
            if (saveFooter) saveFooter.style.display = 'none';
            messageContainer.style.display = 'block';
            setTimeout(() => messageContainer.classList.add('show'), 100);

            const timerId = setInterval(function () {
                countdown--;
                if (countdown >= 0) {
                    countdownBox.innerText = countdown;
                } else {
                    clearInterval(timerId);
                    messageContainer.style.display = 'none';
                    messageContainer.classList.remove('show');
                    popupContainer.style.display = 'flex';
                    if (helpContainer) helpContainer.style.display = '';
                    if (errorContainer) errorContainer.style.display = 'none';
                    updateSaveFooterVisibility();
                    if (onComplete) onComplete();
                }
            }, 1000);
        }

        function applyToggleStateFromValue(item, value) {
            const toggleEl = document.getElementById(item + 'Toggle');
            if (!toggleEl) return;
            if (item === 'youtubeThumbnails') {
                toggleEl.setAttribute('data-state', value || 'On');
            } else {
                toggleEl.checked = !!value;
            }
        }

        function dismissPopupLoading() {
            document.body.classList.remove('popup-loading', 'lock-state-pending');
        }

        function setupPopupTabOrder() {
            const footer = document.querySelector('footer');
            const siteInfo = document.getElementById('currentSiteInfo');
            const scroll = document.querySelector('.popup-main-scroll');
            const headerButtons = document.querySelectorAll('#help-container button');
            const settingsRoot = document.getElementById('faq-dropdown');

            function excludeFromTabOrder(root) {
                if (!root) return;
                root.tabIndex = -1;
                root.querySelectorAll('a, button, input, select, textarea, [tabindex]').forEach(function (el) {
                    el.tabIndex = -1;
                });
            }

            function isPopupFocusable(el) {
                if (!(el instanceof HTMLAnchorElement ||
                    el instanceof HTMLButtonElement ||
                    el instanceof HTMLInputElement ||
                    el instanceof HTMLSelectElement ||
                    el instanceof HTMLTextAreaElement)) {
                    return false;
                }
                if (el.disabled) return false;
                if (footer && footer.contains(el)) return false;
                if (siteInfo && siteInfo.contains(el)) return false;
                if (el.closest('#faq-dropdown, #eula-overlay, #delay-content, .lock-start-overlay, .edit-panel-overlay')) return false;
                if (el.closest('[hidden]')) return false;
                if (el.closest('.dropdown:not(.shown)')) return false;
                const reviewPrompt = el.closest('#reviewPrompt');
                if (reviewPrompt && reviewPrompt.style.display === 'none') return false;
                return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
            }

            excludeFromTabOrder(footer);
            excludeFromTabOrder(siteInfo);
            excludeFromTabOrder(settingsRoot);

            if (!scroll) return;

            scroll.querySelectorAll('a, button, input, select, textarea').forEach(function (el) {
                el.tabIndex = 0;
            });
            headerButtons.forEach(function (el) {
                el.tabIndex = 0;
            });

            const ordered = [];
            const walker = document.createTreeWalker(scroll, NodeFilter.SHOW_ELEMENT, {
                acceptNode: function (node) {
                    return isPopupFocusable(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
                }
            });
            while (walker.nextNode()) {
                ordered.push(walker.currentNode);
            }

            ordered.forEach(function (el, index) {
                el.tabIndex = index + 1;
            });

            headerButtons.forEach(function (el, index) {
                if (!isPopupFocusable(el)) return;
                el.tabIndex = ordered.length + index + 1;
            });
        }

        function revealPopupContent() {
            if (isSettingsLocked) {
                captureProtectedHiddenSnapshot();
                updateLockProtectedUI();
            }

            const popupContainer = document.getElementById('popup-content');
            const messageContainer = document.getElementById('delay-content');
            const errorContainer = document.getElementById('error-prompt');
            if (popupContainer) popupContainer.style.display = 'flex';
            if (messageContainer) {
                messageContainer.style.display = 'none';
                messageContainer.classList.remove('show');
            }
            if (errorContainer) errorContainer.style.display = 'none';
            updateSaveFooterVisibility();
            setupPopupTabOrder();
            dismissPopupLoading();
            // Browsers often autofocus the first control on popup open; clear it so no
            // focus ring is visible until the user actually tabs.
            requestAnimationFrame(clearPopupAutofocus);
            setTimeout(clearPopupAutofocus, 0);
        }

        function initializePopupUI() {
            const rememberKey = `${currentSiteIdentifier}RememberSettings`;
            const redirectKey = `${currentSiteIdentifier}RedirectStatus`;
            const redirectUrlKey = `${currentSiteIdentifier}RedirectUrl`;
            const storageKeys = [rememberKey, redirectKey, redirectUrlKey, 'themePreference', ...siteSettingKeys(currentSiteIdentifier)];

            if (currentPlatform) {
                elementsThatCanBeHidden.filter(e => e.startsWith(currentPlatform)).forEach(function (item) {
                    storageKeys.push(item + 'Status');
                });
            }

            chrome.storage.sync.get(storageKeys, function (result) {
                const themePref = result.themePreference || 'system';
                applyTheme(themePref);
                const themeTriggerText = document.getElementById('themeSelectTriggerText');
                if (themeTriggerText) {
                    themeTriggerText.textContent = THEME_LABELS[themePref] || THEME_LABELS.system;
                }

                if (currentPlatform) {
                    elementsThatCanBeHidden.filter(e => e.startsWith(currentPlatform)).forEach(function (item) {
                        applyToggleStateFromValue(item, result[item + 'Status']);
                    });
                }

                rememberSettingsEnabled = true; // so the cards start from what is saved
                showSiteSettings(resolveSiteSettings(result, currentSiteIdentifier, currentPageHostname), result);
                rememberSettingsEnabled = result[rememberKey] !== false;

                const redirectToggle = document.getElementById('redirectToggle');
                const redirectUrlInput = document.getElementById('redirectUrl');
                if (redirectToggle) {
                    redirectToggle.checked = result[redirectKey] === true;
                    updateRedirectDetailsVisibility();
                }
                if (redirectUrlInput) {
                    redirectUrlInput.value = typeof result[redirectUrlKey] === 'string' ? result[redirectUrlKey] : '';
                }

                const rememberToggle = document.getElementById('rememberSettingsToggle');
                if (rememberToggle) {
                    rememberToggle.checked = rememberSettingsEnabled;
                }

                updateSaveFooterVisibility();

                if (!rememberSettingsEnabled) {
                    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                        if (!tabs || !tabs[0]) {
                            revealPopupContent();
                            return;
                        }
                        chrome.tabs.sendMessage(tabs[0].id, { type: 'getSessionOverrides' }, function (response) {
                            void chrome.runtime.lastError; // no content script on this page
                            if (response && response.overrides) {
                                applyOverridesToUI(response.overrides);
                            }
                            if (response && response.customSelectors && Array.isArray(response.customSelectors)) {
                                updateCustomElementsList(currentSiteIdentifier, response.customSelectors);
                            }
                            revealPopupContent();
                        });
                    });
                } else {
                    revealPopupContent();
                }
            });
        }

        function setupSettingsLock(siteIdentifier) {
            const lockBtn = document.getElementById('settings-lock-btn');
            if (!lockBtn || !siteIdentifier) return;

            lockBtn.style.display = '';

            const waitLabel = () => `${clampSecondsField(unlockWaitTime)} seconds`;

            const showChoice = function (options) {
                const canLock = hasSomethingToLock();
                const actions = {
                    lockSite: {
                        id: 'lock-this-site', label: 'Lock this site', disabled: !canLock,
                        run: () => lockThisSite(() => showToast(`Locked in on this site. To change locked settings, click the lock icon again and wait ${waitLabel()}.`))
                    },
                    lockEvery: { id: 'lock-every-site', label: 'Lock every site', run: () => confirmEverySite(() => showChoice(options)) },
                    unlockSite: { id: 'unlock-this-site', label: 'Unlock this site', run: () => unlockAfterWait({ thisSite: true }) },
                    unlockEvery: { id: 'unlock-every-site', label: 'Unlock every site', run: () => unlockAfterWait({ everySite: true }) }
                };
                const nothingHere = options.actions.includes('lockSite') && !canLock
                    ? ' Nothing is on for this site yet, so there is nothing to lock here.' : '';
                showLockDialog(Object.assign({}, options, {
                    message: options.message + nothingHere,
                    actions: options.actions.map(name => actions[name]),
                }));
            };

            /** Locking every site freezes a lot, so it says what and asks once more. */
            const confirmEverySite = function (goBack) {
                showLockDialog({
                    title: 'Lock every site?',
                    message: `This freezes <strong>every site, your defaults and your exception list</strong>. What you've turned on stays on, and you can't add an exception until you unlock, which takes <strong>${waitLabel()}</strong>.` +
                        (siteSettings && siteSettings.isException ? ' This site is on your exception list, so it isn\'t included.' : ' Sites already on your exception list aren\'t included.'),
                    actions: [{
                        id: 'confirm-lock-every-site', label: 'Yes, lock every site',
                        run: () => lockEverySite(() => showToast(`Locked in on every site. To change locked settings, click the lock icon again and wait ${waitLabel()}.`))
                    }],
                    cancelLabel: 'Back',
                    onCancel: goBack,
                    focusCancel: true
                });
            };

            lockBtn.addEventListener('click', function () {
                const siteLocked = !!(siteSettings && siteSettings.siteLocked);
                const unlockTakes = `Unlocking takes <strong>${waitLabel()}</strong>.`;
                if (isLockedWithEverySite()) {
                    unlockAfterWait({ everySite: true, thisSite: siteLocked });
                } else if (isEverySiteLocked) {
                    // An exception: the lock on every site doesn't reach it, but it can have its own.
                    showChoice(siteLocked
                        ? { title: 'Every site is locked', message: `This site is on your exception list, and locked on its own. ${unlockTakes}`, actions: ['unlockSite', 'unlockEvery'] }
                        : { title: 'Every other site is locked', message: `This site is on your exception list. You can lock it on its own. ${unlockTakes}`, actions: ['lockSite', 'unlockEvery'] });
                } else if (siteLocked) {
                    showChoice({ title: 'This site is locked', message: `Your other sites aren't covered by this lock. ${unlockTakes}`, actions: ['unlockSite', 'lockEvery'] });
                } else {
                    chrome.storage.sync.get(null, function (stored) {
                        if (!hasSomethingToLock() && !hasSomethingToLockAnywhere(stored)) {
                            showToast('Nothing to lock yet. Hide something, or turn on Greyscale, Delay or Redirect, then lock.');
                            return;
                        }
                        showChoice({
                            title: 'Commit to staying focused?',
                            message: `What you've turned on stays on until you unlock, and to unlock you will have to wait <strong>${waitLabel()}</strong>.`,
                            actions: ['lockSite', 'lockEvery'],
                            showWaitLink: true
                        });
                    });
                }
            });
        }

        function setupFrictionDelay(siteIdentifier) {
            /* replaced by setupUnlockSettings + setupSettingsLock */
            setupUnlockSettings(siteIdentifier);
            setupDefaultsSettings();
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && isSelectionModeActive) {
                e.preventDefault();
                setActiveTabSelection(false);
                const addButtonId = currentPlatform
                    ? `${currentPlatform}AddElementButton`
                    : 'genericAddElementButton';
                const addButton = document.getElementById(addButtonId);
                if (addButton) {
                    isSelectionModeActive = false;
                    addButton.classList.remove('active');
                    addButton.textContent = 'Pick…';
                }
            }
        });

        function isRememberEnabled() {
            return rememberSettingsEnabled === true;
        }

        function applySettingChange(elementKey, value) {
            // elementKey examples: youtubeShorts, youtubeThumbnails, etc. Persist if remembering, else send session override
            const storageKey = elementKey + "Status";
            if (isRememberEnabled()) {
                let obj = {};
                obj[storageKey] = value;
                chrome.storage.sync.set(obj);
            } else {
                // session-only override for the active tab
                chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                    if (tabs && tabs[0]) {
                        chrome.tabs.sendMessage(tabs[0].id, { type: 'sessionOverride', key: storageKey, value: value }, function () { void chrome.runtime.lastError; });
                    }
                });
            }
        }

        function setCheckboxState(element_to_check, id_of_toggle) {
            var currentToggle = document.getElementById(id_of_toggle);
            if (!currentToggle) return;

            chrome.storage.sync.get(element_to_check + "Status", function (result) {
                currentToggle.checked = !!result[element_to_check + "Status"];
            });
        }

        function toggleViewStatusCheckbox(element_to_change, id_of_toggle) {
            var currentCheckbox = document.getElementById(id_of_toggle);
            if (!currentCheckbox) return;

            currentCheckbox.addEventListener('click', function () {
                const newValue = currentCheckbox.checked;
                if (isSettingsLocked && protectedHiddenAtLock.has(element_to_change) && !newValue) {
                    currentCheckbox.checked = true;
                    return;
                }
                applySettingChange(element_to_change, newValue);
                currentCheckbox.classList.add('loading');

                setTimeout(() => {
                    currentCheckbox.classList.remove('loading');
                    updateLockProtectedUI();
                }, 800);
            }, false);
        }

        function setButtonStateFour(element_to_check, id_of_toggle) {
            var currentButton = document.getElementById(id_of_toggle);
            if (!currentButton) return;

            chrome.storage.sync.get(element_to_check + "Status", function (result) {
                let state = result[element_to_check + "Status"] || "On";
                currentButton.setAttribute("data-state", state);
            });
        }

        function toggleViewStatusMultiToggle(element_to_change, id_of_toggle) {
            var currentButton = document.getElementById(id_of_toggle);
            if (!currentButton) return;

            currentButton.addEventListener('click', function () {
                let currentState = currentButton.getAttribute("data-state");

                if (isSettingsLocked && protectedHiddenAtLock.has(element_to_change) && currentState !== "On") {
                    return;
                }

                let nextState;

                if (currentState == "On") {
                    nextState = "Off";
                } else if (currentState == "Off") {
                    nextState = "Blur";
                } else if (currentState == "Blur") {
                    nextState = "Black";
                } else {
                    nextState = "On";
                }
                currentButton.setAttribute("data-state", nextState);
                applySettingChange(element_to_change, nextState);
                currentButton.classList.add('loading'); // Add loading class for animation

                setTimeout(() => {
                    currentButton.classList.remove('loading');
                    updateLockProtectedUI();
                }, 800);
            }, false);
        }

        elementsThatCanBeHidden.forEach(function (item) {
            if (item.startsWith('youtube') || item.startsWith('facebook') || item.startsWith('x') ||
                item.startsWith('instagram') || item.startsWith('linkedin') || item.startsWith('whatsapp') ||
                item.startsWith('google') || item.startsWith('reddit')) {
                if (item === "youtubeThumbnails") {
                    setButtonStateFour(item, item + "Toggle");
                    toggleViewStatusMultiToggle(item, item + "Toggle");
                } else {
                    setCheckboxState(item, item + "Toggle");
                    toggleViewStatusCheckbox(item, item + "Toggle");
                }
            }
        });

        function setSwitch() { /* platform-level switch removed */ }

        function setupPlatformSwitchListener() { /* removed */ }

        // Shared add/edit dialog: a floating card on desktop and iPad, a full-screen sheet on iPhone (see popup.css).
        const CSS_SELECTOR_HELP_URL = 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics';

        function showEditDialog(siteIdentifier, selector, name, onSave, options) {
            options = options || {};
            const dialogTitle = options.title || 'Edit pick';
            const saveLabel = options.saveLabel || 'Save';
            const showRemove = typeof options.onRemove === 'function' && !options.selectorLocked;

            const overlay = document.createElement('div');
            overlay.className = 'edit-panel-overlay';
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-modal', 'true');
            overlay.setAttribute('aria-labelledby', 'edit-dialog-title');

            overlay.innerHTML = `
                <div class="edit-dialog-card">
                    <div class="edit-dialog-scroll">
                        <div class="edit-dialog-header">
                            <h3 id="edit-dialog-title">${dialogTitle}</h3>
                            ${showRemove ? `<button type="button" class="edit-dialog-trash" title="Remove" aria-label="Remove">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M3 6h18"></path>
                                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                                </svg>
                            </button>` : ''}
                        </div>
                        <div class="edit-dialog-field">
                            <label for="element-name">Name</label>
                            <input type="text" id="element-name" class="shadcn-input" placeholder="e.g., Reels button">
                        </div>
                        <div class="edit-dialog-field">
                            <label for="element-selector">
                                Selector
                                <button type="button" class="help-icon" aria-label="About CSS selectors" aria-expanded="false">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                        <circle cx="12" cy="12" r="10"></circle>
                                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
                                        <line x1="12" y1="17" x2="12.01" y2="17"></line>
                                    </svg>
                                </button>
                                <span class="help-icon-tooltip" role="tooltip">
                                    Learn about CSS selectors<br>from <a href="${CSS_SELECTOR_HELP_URL}" target="_blank" rel="noopener noreferrer">Mozilla</a>
                                </span>
                            </label>
                            <textarea id="element-selector" class="shadcn-input" rows="3" spellcheck="false" placeholder="e.g., div.class-name"${options.selectorLocked ? ' readonly' : ''}></textarea>
                            <p class="edit-dialog-hint">Without a name, the list shows the selector.</p>${options.selectorLocked ? `
                            <p class="edit-dialog-note">Settings are locked, so only the name can change.</p>` : ''}
                        </div>
                    </div>
                    <div class="edit-dialog-buttons">
                        ${showRemove ? '<button type="button" id="remove-edit" class="edit-dialog-remove">Remove</button>' : ''}
                        <div class="edit-dialog-buttons-right">
                            <button type="button" id="cancel-edit" class="secondary-btn">Cancel</button>
                            <button type="button" id="save-edit" class="primary-btn">${saveLabel}</button>
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(overlay);
            document.body.classList.add('modal-open');
            // On iOS the popup is a sheet: leave its size alone (no forced height, no autofocus below),
            // or Safari expands it to full height.
            const isIosSheet = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
                (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
            if (!isIosSheet) document.body.style.minHeight = '350px';

            const titleEl = overlay.querySelector('#edit-dialog-title');
            if (titleEl) titleEl.tabIndex = -1;
            overlay.querySelectorAll('.edit-dialog-field label, .help-icon').forEach(function (el) {
                el.tabIndex = -1;
            });

            // Help icon: on touch screens a tap shows or hides the tooltip (its link opens the page);
            // with a mouse the tooltip shows on hover and a click opens the page.
            const helpIcon = overlay.querySelector('.help-icon');
            const helpTooltip = overlay.querySelector('.help-icon-tooltip');
            if (helpIcon && helpTooltip) {
                helpIcon.addEventListener('click', function (e) {
                    e.preventDefault();
                    if (window.matchMedia('(hover: none)').matches) {
                        const open = !helpTooltip.classList.contains('is-open');
                        helpTooltip.classList.toggle('is-open', open);
                        helpIcon.setAttribute('aria-expanded', open ? 'true' : 'false');
                    } else {
                        window.open(CSS_SELECTOR_HELP_URL, '_blank', 'noopener');
                    }
                });
            }

            const nameInput = overlay.querySelector('#element-name');
            const selectorInput = overlay.querySelector('#element-selector');
            const removeBtn = overlay.querySelector('#remove-edit');
            const cancelBtn = overlay.querySelector('#cancel-edit');
            const saveBtn = overlay.querySelector('#save-edit');
            // Values set as properties so quotes or markup in a name/selector can't break the HTML
            nameInput.value = name || '';
            selectorInput.value = selector || '';
            [nameInput, selectorInput, removeBtn, cancelBtn, saveBtn].filter(Boolean).forEach(function (el, index) {
                el.tabIndex = index + 1;
            });

            // Focus the selector field when adding manually, otherwise the name input
            if (!isIosSheet) setTimeout(() => {
                const fieldToFocus = options.focusSelector ? selectorInput : nameInput;
                if (fieldToFocus) {
                    fieldToFocus.focus();
                }
            }, 50);

            const onEditKeydown = function (e) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closeDialog();
                }
            };

            const closeDialog = function () {
                document.removeEventListener('keydown', onEditKeydown);
                if (overlay.parentNode) document.body.removeChild(overlay);
                document.body.classList.remove('modal-open');
                document.body.style.minHeight = '';
            };

            document.addEventListener('keydown', onEditKeydown);

            // Handle save
            saveBtn.addEventListener('click', function () {
                const newName = nameInput.value.trim();
                const newSelector = options.selectorLocked ? selector : selectorInput.value.trim();

                if (!newSelector) {
                    alert('CSS Selector cannot be empty');
                    return;
                }

                try {
                    document.querySelector(newSelector);
                } catch (err) {
                    alert('This is not a valid CSS selector');
                    return;
                }

                onSave(newName, newSelector);
                closeDialog();
            });

            // Remove: a text button in the footer on desktop, the bin icon by the title on iPhone (CSS picks one)
            overlay.querySelectorAll('#remove-edit, .edit-dialog-trash').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    options.onRemove();
                    closeDialog();
                });
            });

            // Handle cancel
            cancelBtn.addEventListener('click', closeDialog);
        }

        /*
         * Save a site's picks. Safari (seen on iOS 26) rejects saving an empty list to
         * storage.sync with "Exceeded storage quota", so removing the last pick silently
         * kept it. No list and an empty list read the same, so delete the key instead.
         */
        function savePicks(storageKey, picks, callback) {
            const done = function () {
                if (chrome.runtime.lastError) console.error('Could not save picks:', chrome.runtime.lastError.message);
                if (callback) callback();
            };
            if (picks.length) chrome.storage.sync.set({ [storageKey]: picks }, done);
            else chrome.storage.sync.remove(storageKey, done);
        }

        // Remove a pick from storage and from the page's session, then redraw the list.
        function removePick(siteIdentifier, selector) {
            chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                if (!tabs || !tabs[0]) return;

                // First remove from storage
                const storageKey = `${siteIdentifier}CustomHiddenElements`;
                chrome.storage.sync.get(storageKey, function (result) {
                    let currentSelectors = result[storageKey] || [];
                    currentSelectors = currentSelectors.filter(s =>
                        (typeof s === 'string' ? s : s.selector) !== selector
                    );

                    savePicks(storageKey, currentSelectors, function () {
                        // Then remove from session memory and reapply styles
                        chrome.tabs.sendMessage(tabs[0].id, {
                            type: 'removeSessionSelector',
                            selector: selector
                        }, function (response) {
                            void chrome.runtime.lastError; // no content script on this page
                            // Use the fresh response from content script
                            if (response && response.customSelectors) {
                                updateCustomElementsList(siteIdentifier, response.customSelectors);
                            } else {
                                // Fallback to just storage
                                updateCustomElementsList(siteIdentifier, currentSelectors);
                            }
                        });
                    });
                });
            });
        }

        // A pick is on unless it was switched off (older picks are plain strings).
        const pickLoadingUntil = new Map(); // pick -> when its tick animation ends

        function isPickEnabled(item) {
            return typeof item === 'string' || item.enabled !== false;
        }

        function withPickEnabled(item, enabled) {
            const pick = typeof item === 'string' ? { name: '', selector: item } : { name: item.name || '', selector: item.selector };
            if (!enabled) pick.enabled = false;
            return pick;
        }

        // Tick or untick a pick: saved picks change in storage (the page follows the
        // storage change), picks only in this page's session change on the page.
        function setPickEnabled(siteIdentifier, selector, enabled) {
            const storageKey = `${siteIdentifier}CustomHiddenElements`;
            chrome.storage.sync.get(storageKey, function (result) {
                const saved = Array.isArray(result[storageKey]) ? result[storageKey] : [];
                const index = saved.findIndex(s => (typeof s === 'string' ? s : s.selector) === selector);
                if (index !== -1) {
                    saved[index] = withPickEnabled(saved[index], enabled);
                    chrome.storage.sync.set({ [storageKey]: saved });
                    return;
                }
                chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                    if (!tabs || !tabs[0]) return;
                    chrome.tabs.sendMessage(tabs[0].id, { type: 'setSessionSelectorEnabled', selector: selector, enabled: enabled }, function (response) {
                        void chrome.runtime.lastError;
                        if (response && response.customSelectors) updateCustomElementsList(siteIdentifier, response.customSelectors);
                    });
                });
            });
        }

        // Picks lists show the first few; which sites are expanded lasts while the popup is open.
        const PICKS_COLLAPSED_COUNT = 4;
        const expandedPickLists = new Set();

        function updateCustomElementsList(siteIdentifier, selectors) {
            console.log('updateCustomElementsList called for', siteIdentifier, 'with selectors:', selectors);
            const containerId = currentPlatform ? `${siteIdentifier}CustomElements` : 'genericCustomElements';
            const container = document.getElementById(containerId);
            if (!container) {
                console.error("Could not find custom elements container:", containerId);
                return;
            }
            container.innerHTML = '';
            container.classList.add('hide-checkboxes');

            if (!Array.isArray(selectors)) {
                console.warn("Selectors is not an array for", siteIdentifier, selectors);
                selectors = [];
            }

            selectors.forEach((item, index) => {
                // Support both old format (string) and new format (object with name and selector)
                let selector, name;
                if (typeof item === 'string') {
                    selector = item;
                    name = '';
                } else {
                    selector = item.selector || item;
                    name = item.name || '';
                }
                const enabled = isPickEnabled(item);

                // Same tick box as the built-in options: ticked = hidden
                const div = document.createElement('div');
                div.className = 'a-toggle custom-element';

                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.id = `${containerId}Pick${index}`;
                checkbox.checked = enabled;
                // Same ~800ms tick animation as the built-in options; it carries over the redraw a save causes.
                const loadingKey = containerId + '\n' + selector;
                const loadingLeft = (pickLoadingUntil.get(loadingKey) || 0) - Date.now();
                if (loadingLeft > 0) {
                    checkbox.classList.add('loading');
                    setTimeout(() => checkbox.classList.remove('loading'), loadingLeft);
                }
                checkbox.addEventListener('change', function () {
                    if (isSettingsLocked && !checkbox.checked) {
                        checkbox.checked = true;
                        return;
                    }
                    pickLoadingUntil.set(loadingKey, Date.now() + 800);
                    checkbox.classList.add('loading');
                    setTimeout(() => checkbox.classList.remove('loading'), 800);
                    setPickEnabled(siteIdentifier, selector, checkbox.checked);
                });

                const label = document.createElement('label');
                label.htmlFor = checkbox.id;
                label.textContent = name || selector;
                label.title = selector;

                const buttonsContainer = document.createElement('div');
                buttonsContainer.className = 'custom-element-buttons';

                // Edit button
                const editButton = document.createElement('button');
                editButton.className = 'icon-btn edit-symbol';
                editButton.innerHTML = `
                    <svg width="14px" height="14px" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
                    </svg>`;
                editButton.title = 'Edit';
                editButton.addEventListener('click', function () {
                    const selectorLocked = isPickLocked(checkbox.checked);
                    showEditDialog(siteIdentifier, selector, name, function (newName, newSelector) {
                        // Always edit in BOTH session AND storage (in case data exists in either)
                        chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                            if (!tabs || !tabs[0]) return;

                            // Edit in session memory
                            chrome.tabs.sendMessage(tabs[0].id, {
                                type: 'editSessionSelector',
                                oldSelector: selector,
                                newSelector: newSelector,
                                newName: newName
                            }, function (response) {
                                void chrome.runtime.lastError; // no content script on this page
                                // Also edit in storage (regardless of rememberSettingsEnabled)
                                const storageKey = `${siteIdentifier}CustomHiddenElements`;
                                chrome.storage.sync.get(storageKey, function (result) {
                                    let currentSelectors = result[storageKey] || [];
                                    const index = currentSelectors.findIndex(s =>
                                        (typeof s === 'string' ? s : s.selector) === selector
                                    );

                                    if (index !== -1) {
                                        // Selector was in storage, update it (keeping whether it is on)
                                        currentSelectors[index] = withPickEnabled({ name: newName, selector: newSelector }, isPickEnabled(currentSelectors[index]));
                                        chrome.storage.sync.set({ [storageKey]: currentSelectors }, function () {
                                            // Merge storage with any session selectors
                                            const sessionSelectors = (response && response.customSelectors) || [];
                                            const allItems = [...currentSelectors, ...sessionSelectors];
                                            const uniqueItems = allItems.filter((item, idx) => {
                                                const sel = typeof item === 'string' ? item : item.selector;
                                                return allItems.findIndex(i => (typeof i === 'string' ? i : i.selector) === sel) === idx;
                                            });
                                            updateCustomElementsList(siteIdentifier, uniqueItems);
                                        });
                                    } else {
                                        // Selector was only in session, use response
                                        if (response && response.customSelectors) {
                                            updateCustomElementsList(siteIdentifier, response.customSelectors);
                                        }
                                    }
                                });
                            });
                        });
                    }, { selectorLocked: selectorLocked, onRemove: function () { removePick(siteIdentifier, selector); } });
                });

                // Remove button
                const removeButton = document.createElement('button');
                removeButton.className = 'icon-btn remove-symbol';
                removeButton.innerHTML = `
                    <svg width="14px" height="14px" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>`;
                removeButton.title = 'Remove';
                removeButton.addEventListener('click', function () {
                    if (isPickLocked(checkbox.checked)) return;
                    removePick(siteIdentifier, selector);
                });

                buttonsContainer.appendChild(editButton);
                buttonsContainer.appendChild(removeButton);
                div.appendChild(checkbox);
                div.appendChild(label);
                div.appendChild(buttonsContainer);

                if (index >= PICKS_COLLAPSED_COUNT && !expandedPickLists.has(containerId)) div.hidden = true;
                container.appendChild(div);
            });

            const extraPicks = selectors.length - PICKS_COLLAPSED_COUNT;
            if (extraPicks > 0) {
                const expanded = expandedPickLists.has(containerId);
                const moreButton = document.createElement('button');
                moreButton.type = 'button';
                moreButton.className = 'picks-show-more';
                moreButton.textContent = expanded ? 'Show less' : `Show ${extraPicks} more`;
                moreButton.setAttribute('aria-expanded', String(expanded));
                moreButton.addEventListener('click', function () {
                    expanded ? expandedPickLists.delete(containerId) : expandedPickLists.add(containerId);
                    updateCustomElementsList(siteIdentifier, selectors);
                    const again = container.querySelector('.picks-show-more');
                    if (again) again.focus();
                });
                container.appendChild(moreButton);
            }

            console.log('Updated container content for', containerId, ':', container.innerHTML);
            // Safari doesn't recheck the CSS :has(+ :empty) rule when the last pick is
            // removed, so hide or show the "Your picks" heading here as well.
            const picksHeading = container.previousElementSibling;
            if (picksHeading && picksHeading.classList.contains('your-picks-heading')) {
                picksHeading.style.display = container.children.length ? 'block' : 'none';
            }
            updatePickLockUI();
            setupPopupTabOrder();
        }

        function setupGrayscaleToggle(siteIdentifier) {
            const platformSpecific = platformsWeTarget.includes(siteIdentifier);
            const anchorContainer = platformSpecific
                ? document.querySelector(`.dropdown.${siteIdentifier} .toggle-group`)
                : document.querySelector('#generic-site-options .toggle-group');
            if (!anchorContainer) return;

            const existing = document.getElementById('grayscale-toggle-row');
            if (existing) existing.remove();
            const existingWrapper = anchorContainer.querySelector('.grayscale-controls');
            if (existingWrapper) existingWrapper.remove();
            const existingFeatures = anchorContainer.querySelector('.site-feature-controls');
            if (existingFeatures) existingFeatures.remove();

            const wrapper = document.createElement('div');
            wrapper.className = 'hide-checkboxes grayscale-controls';

            const row = document.createElement('div');
            row.id = 'grayscale-toggle-row';
            row.className = 'a-toggle grayscale-toggle';
            row.innerHTML = `
                <input type="checkbox" id="grayscaleToggle" name="grayscaleToggle" aria-label="Greyscale">
                <label id="grayscaleToggleLabel">Greyscale</label>`;

            wrapper.appendChild(row);

            // Greyscale, Delay and Redirect open the section, as a row of cards.
            anchorContainer.prepend(wrapper);

            setupAccessDelayToggle(siteIdentifier, wrapper);
            setupRedirectToggle(siteIdentifier, wrapper);
            buildFeatureCards(wrapper);
            setupUseDefaults(wrapper);

            const toggle = document.getElementById('grayscaleToggle');
            if (!toggle) return;

            // Initial checked state is applied in initializePopupUI() before the popup is shown.

            toggle.addEventListener('change', function () {
                const enabled = toggle.checked;
                const protectKey = `${siteIdentifier}Grayscale`;
                if (isSettingsLocked && protectedHiddenAtLock.has(protectKey) && !enabled) {
                    toggle.checked = true;
                    return;
                }
                saveSiteFeature('Grayscale', enabled);
                // Tell the active tab to apply immediately. Relying on storage
                // sync alone is too slow/unreliable from the popup.
                chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                    if (!tabs || !tabs[0]) return;
                    chrome.tabs.sendMessage(tabs[0].id, { type: 'setGrayscale', enabled: enabled }, function () {
                        // Content script may not be loaded on this tab yet — ignore.
                        void chrome.runtime.lastError;
                    });
                });
                updateLockProtectedUI();
            });
        }

        const HOURGLASS_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/></svg>';

        /**
         * Greyscale, Delay and Redirect as three cards. The cards drive the
         * same checkboxes and inputs as before (their rows stay in the DOM,
         * visually hidden), so saving, locking and the redirect-loop check are
         * unchanged.
         *
         * Greyscale toggles on click. Delay and Redirect open an editor panel
         * below the cards: clicking an off card turns it on and opens the
         * panel; clicking an on card opens the panel to edit it. The panel's
         * "Turn off" unticks the checkbox; "Done" closes it.
         */
        function buildFeatureCards(wrapper) {
            const grayscaleToggle = document.getElementById('grayscaleToggle');
            const delayToggle = document.getElementById('accessDelayToggle');
            const redirectToggle = document.getElementById('redirectToggle');
            const secondsInput = document.getElementById('accessDelaySeconds');
            const redirectDetails = document.getElementById('redirect-details');
            const urlInput = document.getElementById('redirectUrl');
            if (!grayscaleToggle || !delayToggle || !redirectToggle) return;

            ['grayscale-toggle-row', 'access-delay-toggle-row', 'redirect-toggle-row'].forEach(function (id) {
                const row = document.getElementById(id);
                if (row) row.classList.add('feature-row');
            });

            const grid = document.createElement('div');
            grid.className = 'feature-cards';
            wrapper.prepend(grid);

            const panels = document.createElement('div');
            panels.className = 'feature-panels';
            grid.insertAdjacentElement('afterend', panels);

            let openFeature = null;

            function makeCard(feature, name, iconHtml) {
                const card = document.createElement('button');
                card.type = 'button';
                card.className = 'feature-card';
                card.dataset.feature = feature;
                card.innerHTML = `
                    <span class="feature-card-name">${name}</span>
                    <span class="feature-card-foot">
                        <span class="feature-card-state">Off</span>
                        <span class="feature-tile">${iconHtml}</span>
                    </span>`;
                grid.appendChild(card);
                return card;
            }

            const cards = {
                grayscale: makeCard('grayscale', 'Greyscale', '<img src="images/feature-greyscale.svg" alt="">'),
                delay: makeCard('delay', 'Delay', HOURGLASS_ICON),
                redirect: makeCard('redirect', 'Redirect', '<img src="images/feature-redirect.svg" alt="">')
            };
            const toggles = { grayscale: grayscaleToggle, delay: delayToggle, redirect: redirectToggle };

            function panelFooter(feature) {
                const footer = document.createElement('div');
                footer.className = 'feature-panel-actions';
                const off = document.createElement('button');
                off.type = 'button';
                off.className = 'feature-panel-off';
                off.textContent = 'Turn off';
                off.addEventListener('click', function () {
                    setToggle(toggles[feature], false);
                    if (!toggles[feature].checked) openPanel(null);
                });
                const done = document.createElement('button');
                done.type = 'button';
                done.className = 'feature-panel-done';
                done.textContent = 'Done';
                done.addEventListener('click', function () { openPanel(null); });
                footer.appendChild(off);
                footer.appendChild(done);
                return footer;
            }

            const delayPanel = document.createElement('div');
            delayPanel.className = 'feature-panel';
            delayPanel.hidden = true;
            const delayLine = document.createElement('div');
            delayLine.className = 'feature-panel-line';
            delayLine.appendChild(document.createTextNode('Delay by'));
            if (secondsInput) delayLine.appendChild(secondsInput);
            delayLine.appendChild(document.createTextNode('sec'));
            delayPanel.appendChild(delayLine);
            const repeatInput = document.getElementById('accessDelayRepeatSeconds');
            const repeatLine = document.createElement('div');
            repeatLine.className = 'feature-panel-line';
            repeatLine.appendChild(document.createTextNode('Then again after'));
            if (repeatInput) repeatLine.appendChild(repeatInput);
            repeatLine.appendChild(document.createTextNode('sec'));
            delayPanel.appendChild(repeatLine);
            delayPanel.appendChild(panelFooter('delay'));
            panels.appendChild(delayPanel);
            // The old "by N seconds" line is now the panel.
            const oldSuffix = document.getElementById('access-delay-suffix');
            if (oldSuffix) oldSuffix.remove();

            const redirectPanel = document.createElement('div');
            redirectPanel.className = 'feature-panel';
            redirectPanel.hidden = true;
            const redirectTitle = document.createElement('label');
            redirectTitle.className = 'feature-panel-title';
            redirectTitle.id = 'redirect-panel-title';
            redirectTitle.htmlFor = 'redirectUrl';
            redirectTitle.textContent = 'Redirect to';
            redirectPanel.appendChild(redirectTitle);
            if (redirectDetails) redirectPanel.appendChild(redirectDetails);
            redirectPanel.appendChild(panelFooter('redirect'));
            panels.appendChild(redirectPanel);

            const panelFor = { delay: delayPanel, redirect: redirectPanel };

            /*
             * Safari on macOS draws a newly shown panel before its popover has grown
             * to fit it. Keep the panel invisible (but laid out, so Safari still grows)
             * until the popup's resize events settle, then fade it in.
             */
            const SAFARI_MAC_POPOVER = location.protocol === 'safari-web-extension:' && navigator.maxTouchPoints === 0;

            function revealAfterPopupGrows(panel) {
                panel.classList.add('is-awaiting-resize');
                let settle = null;
                const reveal = function () {
                    window.removeEventListener('resize', onResize);
                    clearTimeout(settle);
                    clearTimeout(cap);
                    panel.classList.remove('is-awaiting-resize');
                };
                const onResize = function () {
                    clearTimeout(settle);
                    settle = setTimeout(reveal, 50);
                };
                window.addEventListener('resize', onResize);
                settle = setTimeout(reveal, 150); // no resize at all: the popup was already big enough
                const cap = setTimeout(reveal, 400);
            }

            function openPanel(feature) {
                openFeature = feature;
                Object.keys(panelFor).forEach(function (key) {
                    if (SAFARI_MAC_POPOVER && key === feature && panelFor[key].hidden) revealAfterPopupGrows(panelFor[key]);
                    panelFor[key].hidden = key !== feature;
                    cards[key].classList.toggle('is-editing', key === feature);
                    cards[key].setAttribute('aria-expanded', key === feature ? 'true' : 'false');
                });
                if (feature === 'redirect' && urlInput && !urlInput.value) urlInput.focus();
                if (feature === 'delay' && secondsInput) secondsInput.focus();
            }

            function setToggle(toggle, value) {
                if (toggle.checked === value) return;
                toggle.checked = value;
                toggle.dispatchEvent(new Event('change', { bubbles: true }));
            }

            function shortDestination(url) {
                return String(url || '').replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
            }

            function sync() {
                const lockedRows = {
                    grayscale: document.getElementById('grayscale-toggle-row'),
                    delay: document.getElementById('access-delay-toggle-row'),
                    redirect: document.getElementById('redirect-toggle-row')
                };
                Object.keys(cards).forEach(function (key) {
                    const on = toggles[key].checked;
                    const card = cards[key];
                    card.classList.toggle('is-on', on);
                    card.setAttribute('aria-pressed', on ? 'true' : 'false');
                    const row = lockedRows[key];
                    card.classList.toggle('lock-protected', !!(row && row.classList.contains('lock-protected')));
                    let state = 'Off';
                    if (on && key === 'grayscale') state = 'On';
                    if (on && key === 'delay') state = `${secondsInput ? secondsInput.value : 10} sec`;
                    if (on && key === 'redirect') {
                        const dest = urlInput ? shortDestination(urlInput.value.trim()) : '';
                        state = dest || 'Set up';
                    }
                    const stateEl = card.querySelector('.feature-card-state');
                    stateEl.textContent = state;
                    stateEl.title = state;
                });
                if (openFeature && !toggles[openFeature].checked) openPanel(null);
            }

            // Code elsewhere sets .checked and .value directly (load, reset,
            // lock). Watching the property setters keeps the cards in step
            // with every one of those paths, not only with user clicks.
            function watch(el, prop) {
                if (!el) return;
                const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, prop);
                Object.defineProperty(el, prop, {
                    configurable: true,
                    get: function () { return desc.get.call(this); },
                    set: function (v) { desc.set.call(this, v); sync(); }
                });
            }
            [grayscaleToggle, delayToggle, redirectToggle].forEach(function (t) {
                watch(t, 'checked');
                t.addEventListener('change', sync);
            });
            watch(secondsInput, 'value');
            watch(urlInput, 'value');
            if (secondsInput) secondsInput.addEventListener('input', sync);
            if (urlInput) urlInput.addEventListener('input', sync);

            cards.grayscale.addEventListener('click', function () {
                setToggle(grayscaleToggle, !grayscaleToggle.checked);
            });
            ['delay', 'redirect'].forEach(function (key) {
                cards[key].addEventListener('click', function () {
                    if (!toggles[key].checked) {
                        setToggle(toggles[key], true);
                        if (toggles[key].checked) openPanel(key);
                        return;
                    }
                    openPanel(openFeature === key ? null : key);
                });
            });

            sync();
        }

        function getPopupDisplayHost() {
            const el = document.getElementById('currentSiteName');
            const name = el && el.textContent ? el.textContent.trim() : '';
            return name || currentSiteIdentifier || 'this site';
        }

        function updateAccessDelaySuffixVisibility() {
            const toggle = document.getElementById('accessDelayToggle');
            const suffix = document.getElementById('access-delay-suffix');
            if (!toggle || !suffix) return;
            suffix.hidden = !toggle.checked;
        }

        function setupAccessDelayToggle(siteIdentifier, grayscaleWrapper) {
            if (!grayscaleWrapper) return;

            const row = document.createElement('div');
            row.id = 'access-delay-toggle-row';
            row.className = 'a-toggle access-delay-toggle';

            const toggle = document.createElement('input');
            toggle.type = 'checkbox';
            toggle.id = 'accessDelayToggle';
            toggle.name = 'accessDelayToggle';

            const label = document.createElement('label');
            label.id = 'accessDelayToggleLabel';
            label.textContent = 'Delay opening ' + getPopupDisplayHost();
            toggle.setAttribute('aria-label', label.textContent);

            const suffix = document.createElement('div');
            suffix.id = 'access-delay-suffix';
            suffix.className = 'access-delay-suffix';
            suffix.hidden = true;
            suffix.appendChild(document.createTextNode('by '));

            const secondsInput = document.createElement('input');
            secondsInput.type = 'number';
            secondsInput.id = 'accessDelaySeconds';
            secondsInput.name = 'accessDelaySeconds';
            secondsInput.value = '10';
            secondsInput.min = '5';
            secondsInput.max = '600';
            secondsInput.inputMode = 'numeric';
            secondsInput.setAttribute('pattern', '[0-9]*');
            secondsInput.className = 'access-delay-seconds-input compact-seconds-input';
            secondsInput.setAttribute('aria-label', 'Delay seconds');

            suffix.appendChild(secondsInput);
            suffix.appendChild(document.createTextNode(' seconds'));

            const repeatInput = document.createElement('input');
            repeatInput.type = 'number';
            repeatInput.id = 'accessDelayRepeatSeconds';
            repeatInput.name = 'accessDelayRepeatSeconds';
            repeatInput.value = String(FALLBACK_REPEAT_SECONDS);
            repeatInput.min = String(REPEAT_SECONDS_MIN);
            repeatInput.max = String(REPEAT_SECONDS_MAX);
            repeatInput.inputMode = 'numeric';
            repeatInput.setAttribute('pattern', '[0-9]*');
            repeatInput.className = 'access-delay-seconds-input access-delay-repeat-input compact-seconds-input';
            repeatInput.setAttribute('aria-label', 'Seconds before the delay comes back');
            suffix.appendChild(repeatInput);

            row.appendChild(toggle);
            row.appendChild(label);
            row.appendChild(suffix);
            grayscaleWrapper.appendChild(row);

            // Values are filled in by showSiteSettings() before the popup is shown.

            toggle.addEventListener('change', function () {
                const enabled = toggle.checked;
                const protectKey = `${siteIdentifier}AccessDelay`;
                if (isSettingsLocked && protectedHiddenAtLock.has(protectKey) && !enabled) {
                    toggle.checked = true;
                    updateAccessDelaySuffixVisibility();
                    return;
                }
                updateAccessDelaySuffixVisibility();
                saveSiteFeature('AccessDelay', enabled);
                updateLockProtectedUI();
            });

            // A time that matches your defaults isn't saved for the site, so it keeps following them.
            [[secondsInput, 'AccessDelaySeconds', 'delaySeconds', 'defaultDelaySeconds', {}],
                [repeatInput, 'AccessDelayRepeatSeconds', 'repeatSeconds', 'defaultRepeatSeconds', REPEAT_LIMITS]
            ].forEach(function ([input, suffix, current, central, limits]) {
                input.addEventListener('click', function (e) { e.stopPropagation(); });
                bindSecondsFieldCommit(input, Object.assign({
                    isProtected: function () {
                        return isSettingsLocked && protectedHiddenAtLock.has(`${siteIdentifier}AccessDelay`);
                    },
                    getRestoreValue: function () { return siteSettings[current]; },
                    onCommit: function (seconds) {
                        if (siteSettings && siteSettings[current] === seconds) return;
                        saveSetting(siteIdentifier + suffix, siteSettings && siteSettings[central] === seconds ? undefined : seconds, () => refreshSiteSettings());
                    }
                }, limits));
            });
        }

        function updateRedirectDetailsVisibility() {
            const toggle = document.getElementById('redirectToggle');
            const details = document.getElementById('redirect-details');
            if (!toggle || !details) return;
            details.hidden = !toggle.checked;
            refreshRedirectRulesToCurrentSiteList();
        }

        function normalizeRedirectHost(host) {
            return String(host || '').toLowerCase().replace(/^www\./, '');
        }

        // Known sites are saved without www. (and protocol); the redirect adds www. back (content.js resolveRedirectTarget).
        function tidyRedirectDestination(raw) {
            const m = raw.match(/^(?:https?:\/\/)?(?:www\.)?([^\/?#]+)(.*)$/i);
            return m && Object.values(platformHostnames).some(hosts => hosts.includes('www.' + m[1].toLowerCase())) ? m[1] + m[2] : raw;
        }

        function extractRedirectDestinationHost(rawInput) {
            const raw = (rawInput || '').trim();
            if (!raw || raw.startsWith('/')) return null;
            try {
                const hostname = /^https?:\/\//i.test(raw)
                    ? new URL(raw).hostname
                    : new URL('https://' + raw).hostname;
                // Ignore partial domains (e.g. "youtube") — warn only once a TLD is present
                if (!hostname || !hostname.includes('.')) return null;
                return hostname;
            } catch (e) {
                return null;
            }
        }

        function redirectSiteIdCandidatesForHost(hostname) {
            const bare = normalizeRedirectHost(hostname);
            const candidates = [];
            function add(id) {
                if (id && candidates.indexOf(id) === -1) candidates.push(id);
            }
            add(bare);
            add('www.' + bare);
            add(String(hostname || '').toLowerCase());
            for (const platform in platformHostnames) {
                const hosts = platformHostnames[platform] || [];
                if (hosts.some(function (h) { return normalizeRedirectHost(h) === bare; })) {
                    add(platform);
                }
            }
            return candidates;
        }

        function currentSiteHostSet() {
            const hosts = new Set();
            function add(host) {
                const bare = normalizeRedirectHost(host);
                if (bare) hosts.add(bare);
            }
            add(currentPageHostname);
            add(currentSiteIdentifier);
            if (currentPlatform && platformHostnames[currentPlatform]) {
                platformHostnames[currentPlatform].forEach(add);
            }
            return hosts;
        }

        function displayHostLabel(host) {
            return normalizeRedirectHost(host) || host || 'this site';
        }

        function displayNameForRedirectSite(siteId) {
            if (platformHostnames[siteId] && platformHostnames[siteId][0]) {
                return platformHostnames[siteId][0].replace(/^www\./, '');
            }
            return String(siteId || '').replace(/^www\./, '');
        }

        function siteIdFromRedirectFromInput(raw) {
            let value = (raw || '').trim();
            if (!value) return null;
            value = value.replace(/^https?:\/\//i, '');
            const hostPart = value.split('/')[0].split('?')[0].toLowerCase();
            if (!hostPart) return null;
            const bare = hostPart.replace(/^www\./, '');
            for (let i = 0; i < platformsWeTarget.length; i++) {
                const platform = platformsWeTarget[i];
                const hosts = platformHostnames[platform] || [];
                if (hosts.some(function (h) {
                    return h === hostPart || h.replace(/^www\./, '') === bare;
                })) {
                    return platform;
                }
            }
            return bare;
        }

        function collectRedirectRulesToCurrentSite(all) {
            const currentHosts = currentSiteHostSet();
            const rules = [];
            Object.keys(all || {}).forEach(function (key) {
                if (!key.endsWith('RedirectStatus') || all[key] !== true) return;
                const siteId = key.slice(0, -'RedirectStatus'.length);
                if (!siteId) return;
                if (siteId === currentSiteIdentifier) return;
                const siteIdHost = normalizeRedirectHost(siteId);
                if (siteIdHost && currentHosts.has(siteIdHost)) return;
                const urlKey = `${siteId}RedirectUrl`;
                const url = typeof all[urlKey] === 'string' ? all[urlKey].trim() : '';
                if (!url) return;
                const destHost = extractRedirectDestinationHost(url);
                if (!destHost) return;
                if (!currentHosts.has(normalizeRedirectHost(destHost))) return;
                rules.push({
                    siteId: siteId,
                    from: displayNameForRedirectSite(siteId),
                    url: url
                });
            });
            rules.sort(function (a, b) {
                return String(a.from).localeCompare(String(b.from)) ||
                    String(a.url).localeCompare(String(b.url));
            });
            return rules;
        }

        function saveRedirectRule(siteId, destination, callback) {
            if (!siteId) {
                if (callback) callback();
                return;
            }
            const url = (destination || '').trim();
            chrome.storage.sync.set({
                [`${siteId}RedirectStatus`]: !!url,
                [`${siteId}RedirectUrl`]: url
            }, function () {
                if (siteId === currentSiteIdentifier) {
                    const redirectToggle = document.getElementById('redirectToggle');
                    const redirectUrl = document.getElementById('redirectUrl');
                    if (redirectToggle) redirectToggle.checked = !!url;
                    if (redirectUrl) redirectUrl.value = url;
                    updateRedirectDetailsVisibility();
                    updateLockProtectedUI();
                }
                if (callback) callback();
                else refreshRedirectRulesToCurrentSiteList();
            });
        }

        function deleteRedirectRule(siteId, callback) {
            if (!siteId) {
                if (callback) callback();
                return;
            }
            chrome.storage.sync.set({
                [`${siteId}RedirectStatus`]: false,
                [`${siteId}RedirectUrl`]: ''
            }, function () {
                if (siteId === currentSiteIdentifier) {
                    const redirectToggle = document.getElementById('redirectToggle');
                    const redirectUrl = document.getElementById('redirectUrl');
                    if (redirectToggle) redirectToggle.checked = false;
                    if (redirectUrl) redirectUrl.value = '';
                    updateRedirectDetailsVisibility();
                    updateLockProtectedUI();
                }
                if (callback) callback();
                else refreshRedirectRulesToCurrentSiteList();
            });
        }

        function createRedirectPairRow(options) {
            const opts = options || {};
            const pair = document.createElement('div');
            pair.className = 'redirect-pair';

            const fromInput = document.createElement('input');
            fromInput.type = 'text';
            fromInput.className = 'redirect-url-input redirect-from-input';
            fromInput.spellcheck = false;
            fromInput.autocomplete = 'off';
            fromInput.placeholder = opts.fromPlaceholder || 'instagram.com';
            fromInput.setAttribute('aria-label', opts.fromLabel || 'Redirect from');
            if (opts.fromValue != null) fromInput.value = opts.fromValue;

            const arrow = document.createElement('span');
            arrow.className = 'redirect-pair-arrow';
            arrow.setAttribute('aria-hidden', 'true');
            arrow.textContent = '→';

            const toInput = document.createElement('input');
            toInput.type = 'text';
            toInput.className = 'redirect-url-input redirect-to-input';
            toInput.spellcheck = false;
            toInput.autocomplete = 'off';
            toInput.placeholder = opts.toPlaceholder || 'wikipedia.org';
            toInput.setAttribute('aria-label', opts.toLabel || 'Redirect destination');
            if (opts.toValue != null) toInput.value = opts.toValue;

            pair.appendChild(fromInput);
            pair.appendChild(arrow);
            pair.appendChild(toInput);

            if (opts.showRemove) {
                const removeButton = document.createElement('button');
                removeButton.type = 'button';
                removeButton.className = 'redirect-rule-remove';
                removeButton.textContent = '×';
                removeButton.setAttribute('aria-label', 'Remove redirect');
                removeButton.title = 'Remove redirect';
                if (typeof opts.onRemove === 'function') {
                    removeButton.addEventListener('click', function (e) {
                        e.stopPropagation();
                        opts.onRemove();
                    });
                }
                pair.appendChild(removeButton);
                pair._removeButton = removeButton;
            }

            pair._fromInput = fromInput;
            pair._toInput = toInput;
            return pair;
        }

        function renderRedirectRulesToCurrentSiteList(rules) {
            const list = document.getElementById('redirect-to-current-site-list');
            const group = document.getElementById('redirect-to-current-site-group');
            if (!list || !group) return;
            // A save re-renders the list; remember which field had focus (e.g. the one
            // just clicked into, which blurred the other and caused the save).
            const focused = list.contains(document.activeElement) ? document.activeElement : null;
            const refocus = focused && focused.closest('.redirect-pair') && {
                siteId: focused.closest('.redirect-pair').dataset.siteId,
                field: focused.classList.contains('redirect-from-input') ? '_fromInput' : '_toInput'
            };
            list.innerHTML = '';

            if (!rules || rules.length === 0) {
                group.hidden = true;
                return;
            }

            group.hidden = false;

            rules.forEach(function (rule) {
                let activeSiteId = rule.siteId;
                const pair = createRedirectPairRow({
                    fromValue: rule.from,
                    toValue: rule.url,
                    showRemove: true,
                    onRemove: function () {
                        deleteRedirectRule(activeSiteId, function () {
                            refreshRedirectRulesToCurrentSiteList();
                            updateLockProtectedUI();
                        });
                    }
                });
                pair.dataset.siteId = activeSiteId;

                function commitRule() {
                    const fromRaw = pair._fromInput.value.trim();
                    const toRaw = pair._toInput.value.trim();
                    pair._fromInput.value = fromRaw;
                    pair._toInput.value = toRaw;
                    if (fromRaw === rule.from && toRaw === rule.url) return;

                    // Nothing to save: put the rule back as it was, so an empty field
                    // never looks like a change. The × is the only way to delete.
                    const newSiteId = fromRaw && toRaw && siteIdFromRedirectFromInput(fromRaw);
                    if (!newSiteId) {
                        pair._fromInput.value = rule.from;
                        pair._toInput.value = rule.url;
                        return;
                    }

                    if (newSiteId === activeSiteId) {
                        saveRedirectRule(activeSiteId, toRaw, function () {
                            refreshRedirectRulesToCurrentSiteList();
                            updateLockProtectedUI();
                        });
                        return;
                    }

                    const previousSiteId = activeSiteId;
                    activeSiteId = newSiteId;
                    pair.dataset.siteId = newSiteId;
                    deleteRedirectRule(previousSiteId, function () {
                        saveRedirectRule(newSiteId, toRaw, function () {
                            refreshRedirectRulesToCurrentSiteList();
                            updateLockProtectedUI();
                        });
                    });
                }

                [pair._fromInput, pair._toInput].forEach(function (input) {
                    input.addEventListener('click', function (e) {
                        e.stopPropagation();
                    });
                    input.addEventListener('change', commitRule);
                    input.addEventListener('blur', commitRule);
                    input.addEventListener('keydown', function (e) {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            input.blur();
                        }
                    });
                });

                list.appendChild(pair);
                if (refocus && refocus.siteId === activeSiteId) {
                    const input = pair[refocus.field];
                    input.focus();
                    input.setSelectionRange(input.value.length, input.value.length);
                }
            });
        }

        function refreshRedirectRulesToCurrentSiteList() {
            const list = document.getElementById('redirect-to-current-site-list');
            if (!list) return;
            chrome.storage.sync.get(null, function (all) {
                if (!document.getElementById('redirect-to-current-site-list')) return;
                renderRedirectRulesToCurrentSiteList(collectRedirectRulesToCurrentSite(all));
            });
        }

        function setupRedirectToggle(siteIdentifier, wrapper) {
            if (!wrapper) return;

            const row = document.createElement('div');
            row.id = 'redirect-toggle-row';
            row.className = 'a-toggle redirect-toggle';
            row.innerHTML = `
                <input type="checkbox" id="redirectToggle" name="redirectToggle" aria-label="Redirect to another page / website">
                <label id="redirectToggleLabel">Redirect to another page / website</label>
                <div id="redirect-details" class="redirect-details" hidden>
                    <input type="text" id="redirectUrl" name="redirectUrl" class="redirect-url-input" placeholder="/feed/subscriptions" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" enterkeyhint="done" aria-label="Redirect destination">
                    <p id="redirect-loop-warning" class="redirect-loop-warning" hidden role="alert"></p>
                    <label id="redirect-all-pages-row" class="redirect-all-pages" hidden><input type="checkbox" id="redirectAllPages"><span id="redirectAllPagesLabel"></span></label>
                    <p class="how-to-description redirect-help">Either a page on this site (e.g. <code>/feed/subscriptions</code>) or another website (e.g. <code>wikipedia.org</code>).</p>
                </div>
                <div id="redirect-to-current-site-group" class="redirect-to-current-site-group">
                    <p id="redirect-to-current-site-heading" class="redirect-to-current-site-heading"></p>
                    <div id="redirect-to-current-site-list" class="redirect-to-current-site-list"></div>
                </div>`;
            wrapper.appendChild(row);

            const toggle = document.getElementById('redirectToggle');
            const urlInput = document.getElementById('redirectUrl');
            const loopWarning = document.getElementById('redirect-loop-warning');
            const redirectToCurrentSiteHeading = document.getElementById('redirect-to-current-site-heading');
            if (!toggle || !urlInput || !loopWarning || !redirectToCurrentSiteHeading) return;

            redirectToCurrentSiteHeading.textContent = `Redirects to ${getPopupDisplayHost()}`;

            const urlKey = `${siteIdentifier}RedirectUrl`;
            const allPagesKey = `${siteIdentifier}RedirectAllPages`;
            const allPagesRow = document.getElementById('redirect-all-pages-row');
            const allPagesToggle = document.getElementById('redirectAllPages');
            document.getElementById('redirectAllPagesLabel').textContent = `Always load ${getPopupDisplayHost()} on this page`;
            let redirectLoopConflict = null;
            let loopCheckGeneration = 0;

            function setLoopWarning(conflict) {
                redirectLoopConflict = conflict;
                if (!conflict) {
                    loopWarning.hidden = true;
                    loopWarning.textContent = '';
                    urlInput.removeAttribute('aria-invalid');
                    return;
                }
                const fromHost = displayHostLabel(conflict.fromHost);
                const toHost = displayHostLabel(conflict.toHost);
                loopWarning.textContent =
                    `You are already redirecting from ${fromHost} to ${toHost}.`;
                loopWarning.hidden = false;
                urlInput.setAttribute('aria-invalid', 'true');
            }

            function refreshRedirectLoopWarning() {
                const generation = ++loopCheckGeneration;
                const destHost = extractRedirectDestinationHost(urlInput.value);
                if (!destHost) {
                    setLoopWarning(null);
                    return;
                }

                const currentHosts = currentSiteHostSet();
                const destBare = normalizeRedirectHost(destHost);
                // Same-site destination can't form a reverse loop with another site's rule
                if (currentHosts.has(destBare)) {
                    setLoopWarning(null);
                    return;
                }

                const candidateIds = redirectSiteIdCandidatesForHost(destHost);
                const keys = [];
                candidateIds.forEach(function (id) {
                    keys.push(`${id}RedirectStatus`, `${id}RedirectUrl`);
                });

                chrome.storage.sync.get(keys, function (result) {
                    if (generation !== loopCheckGeneration) return;

                    let conflict = null;
                    for (let i = 0; i < candidateIds.length; i++) {
                        const id = candidateIds[i];
                        if (result[`${id}RedirectStatus`] !== true) continue;
                        const storedUrl = typeof result[`${id}RedirectUrl`] === 'string'
                            ? result[`${id}RedirectUrl`]
                            : '';
                        const storedDestHost = extractRedirectDestinationHost(storedUrl);
                        if (!storedDestHost) continue;
                        if (!currentHosts.has(normalizeRedirectHost(storedDestHost))) continue;
                        conflict = {
                            fromHost: destBare,
                            toHost: normalizeRedirectHost(currentPageHostname) || destBare
                        };
                        break;
                    }
                    setLoopWarning(conflict);
                });
            }

            // Same-site destinations redirect from the home page only (unless ticked); other sites redirect everywhere.
            // Same rule as content.js redirectAppliesHere.
            function refreshRedirectScope() {
                const raw = urlInput.value.trim();
                const site = host => String(host || '').toLowerCase().replace(/^(www|m)\./, '');
                const sameSite = raw.startsWith('/') || site(extractRedirectDestinationHost(raw)) === site(currentPageHostname);
                const title = document.getElementById('redirect-panel-title');
                const host = getPopupDisplayHost();
                if (title) title.textContent = !raw ? 'Redirect to' : sameSite ? `Redirect from the ${host} home page to` : `Redirect all of ${host} to`;
                allPagesRow.hidden = !sameSite;
            }

            allPagesToggle.addEventListener('change', function () {
                if (isUrlProtected()) {
                    allPagesToggle.checked = !allPagesToggle.checked;
                    return;
                }
                chrome.storage.sync.set({ [allPagesKey]: allPagesToggle.checked });
            });

            chrome.storage.sync.get([urlKey, allPagesKey], function (result) {
                urlInput.value = typeof result[urlKey] === 'string' ? result[urlKey] : '';
                allPagesToggle.checked = result[allPagesKey] === true;
                refreshRedirectScope();
                refreshRedirectLoopWarning();
                refreshRedirectRulesToCurrentSiteList();
            });

            toggle.addEventListener('change', function () {
                const enabled = toggle.checked;
                const protectKey = `${siteIdentifier}Redirect`;
                if (isSettingsLocked && protectedHiddenAtLock.has(protectKey) && !enabled) {
                    toggle.checked = true;
                    updateRedirectDetailsVisibility();
                    return;
                }
                updateRedirectDetailsVisibility();
                applySettingChange(`${siteIdentifier}Redirect`, enabled);
                updateLockProtectedUI();
            });

            function isUrlProtected() {
                return isSettingsLocked && protectedHiddenAtLock.has(`${siteIdentifier}RedirectUrl`);
            }

            function commitRedirectUrl() {
                if (isUrlProtected()) {
                    chrome.storage.sync.get(urlKey, function (result) {
                        urlInput.value = typeof result[urlKey] === 'string' ? result[urlKey] : '';
                        refreshRedirectLoopWarning();
                    });
                    return;
                }

                const rawValue = tidyRedirectDestination(urlInput.value.trim());
                const destHost = extractRedirectDestinationHost(rawValue);
                const currentHosts = currentSiteHostSet();

                function saveValue(value) {
                    urlInput.value = value;
                    setLoopWarning(null);
                    chrome.storage.sync.set({ [urlKey]: value });
                    updateLockProtectedUI();
                }

                function clearRejectedValue() {
                    urlInput.value = '';
                    refreshRedirectScope();
                    setLoopWarning(null);
                    chrome.storage.sync.set({ [urlKey]: '' });
                    updateLockProtectedUI();
                }

                // Already flagged, or no cross-site host to check
                if (redirectLoopConflict) {
                    clearRejectedValue();
                    return;
                }
                if (!destHost || currentHosts.has(normalizeRedirectHost(destHost))) {
                    saveValue(rawValue);
                    return;
                }

                // Re-check storage before save (covers blur before input check finishes)
                const candidateIds = redirectSiteIdCandidatesForHost(destHost);
                const keys = [];
                candidateIds.forEach(function (id) {
                    keys.push(`${id}RedirectStatus`, `${id}RedirectUrl`);
                });
                chrome.storage.sync.get(keys, function (result) {
                    const hasConflict = candidateIds.some(function (id) {
                        if (result[`${id}RedirectStatus`] !== true) return false;
                        const storedUrl = typeof result[`${id}RedirectUrl`] === 'string'
                            ? result[`${id}RedirectUrl`]
                            : '';
                        const storedDestHost = extractRedirectDestinationHost(storedUrl);
                        return storedDestHost && currentHosts.has(normalizeRedirectHost(storedDestHost));
                    });
                    if (hasConflict) {
                        clearRejectedValue();
                        return;
                    }
                    saveValue(rawValue);
                });
            }

            urlInput.addEventListener('click', function (e) {
                e.stopPropagation();
            });
            urlInput.addEventListener('input', refreshRedirectLoopWarning);
            urlInput.addEventListener('input', refreshRedirectScope);
            urlInput.addEventListener('change', commitRedirectUrl);
            urlInput.addEventListener('blur', commitRedirectUrl);
            urlInput.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    // Same as pressing Done; save here too, as blur doesn't fire when the popup window lacks focus
                    commitRedirectUrl();
                    urlInput.blur();
                    const panel = urlInput.closest('.feature-panel');
                    if (panel) panel.querySelector('.feature-panel-done').click();
                }
            });
        }

        /**
         * The Custom section is no longer collapsible and has no heading:
         * the feature cards open it, then a divider, then "Hide distractions"
         * with its Pick… button, then the user's picks under "Your picks".
         */
        function setupCustomSectionCollapse(siteIdentifier) {
            const group = currentPlatform
                ? document.querySelector('.dropdown.' + currentPlatform + ' > .toggle-group')
                : document.querySelector('#generic-site-options > .toggle-group');
            if (!group || group.dataset.customLayoutBound === 'true') return;
            group.dataset.customLayoutBound = 'true';
            group.classList.add('custom-section');

            const heading = Array.prototype.find.call(group.children, function (el) {
                return el.tagName === 'H2' && el.textContent.trim().toLowerCase() === 'custom';
            });
            if (heading) heading.remove();

            const controls = group.querySelector('.custom-elements-controls');
            if (controls) {
                const divider = document.createElement('hr');
                divider.className = 'custom-section-divider';
                controls.insertAdjacentElement('beforebegin', divider);

                const title = document.createElement('div');
                title.className = 'hide-distractions-title';
                title.textContent = 'Hide distractions';
                controls.prepend(title);
            }

            const list = group.querySelector('.custom-elements');
            if (list) {
                const picksHeading = document.createElement('h2');
                picksHeading.className = 'your-picks-heading';
                picksHeading.textContent = 'Your picks';
                list.insertAdjacentElement('beforebegin', picksHeading);
            }
            setupPopupTabOrder();
        }

        function addCustomSelector(siteIdentifier, name, selector) {
            const storageKey = `${siteIdentifier}CustomHiddenElements`;
            chrome.storage.sync.get(storageKey, function (result) {
                let currentSelectors = result[storageKey] || [];
                if (!Array.isArray(currentSelectors)) currentSelectors = [];

                const alreadyExists = currentSelectors.some(s =>
                    (typeof s === 'string' ? s : s.selector) === selector
                );
                if (alreadyExists) {
                    alert('This selector is already in the list');
                    return;
                }

                currentSelectors.push({ name: name, selector: selector });
                chrome.storage.sync.set({ [storageKey]: currentSelectors }, function () {
                    // The content script picks up the storage change and hides the
                    // element; ask it for the merged list (storage + session) so the
                    // popup list stays in sync.
                    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                        if (!tabs || !tabs[0]) {
                            updateCustomElementsList(siteIdentifier, currentSelectors);
                            return;
                        }
                        chrome.tabs.sendMessage(tabs[0].id, { type: 'getSessionOverrides' }, function (response) {
                            if (chrome.runtime.lastError || !response || !Array.isArray(response.customSelectors)) {
                                updateCustomElementsList(siteIdentifier, currentSelectors);
                            } else {
                                updateCustomElementsList(siteIdentifier, response.customSelectors);
                            }
                        });
                    });
                });
            });
        }

        /*
         * Pick mode lives in the active tab only (see content.js,
         * notifySelectionState). The popup starts and stops it by message and
         * asks the tab for its state when it opens.
         */
        function currentPickButton() {
            const id = currentPlatform ? `${currentSiteIdentifier}AddElementButton` : 'genericAddElementButton';
            return document.getElementById(id);
        }

        function showSelectionState(active) {
            isSelectionModeActive = active;
            const addButton = currentPickButton();
            if (!addButton) return;
            addButton.classList.toggle('active', active);
            addButton.textContent = active ? 'Click to hide' : 'Pick…';
        }

        /*
         * A tab opened before Focus was installed, updated or reloaded has no
         * Focus script in it (browsers add it to new page loads only), so
         * nothing there answers the popup, and Pick… and the options did
         * nothing until the page was reloaded. Say so, with a button that
         * reloads it.
         */
        function showPageNeedsReload(tabId) {
            if (document.getElementById('page-needs-reload')) return;
            const scroll = document.querySelector('#popup-content .popup-main-scroll');
            if (!scroll) return;
            const note = document.createElement('div');
            note.id = 'page-needs-reload';
            note.className = 'page-needs-reload';
            note.setAttribute('role', 'status');
            const text = document.createElement('p');
            text.textContent = 'Reload this page to use Focus on it.';
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Reload page';
            button.addEventListener('click', function () {
                chrome.tabs.reload(tabId, {}, function () {
                    void chrome.runtime.lastError;
                    window.close();
                });
            });
            note.appendChild(text);
            note.appendChild(button);
            scroll.insertBefore(note, scroll.firstChild);
        }

        function setActiveTabSelection(active) {
            chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                if (!tabs || !tabs[0]) return;
                chrome.tabs.sendMessage(tabs[0].id, { type: 'setSelectionActive', active: active }, function (response) {
                    if (chrome.runtime.lastError) {
                        // No Focus script on the page: pick mode did not start.
                        showSelectionState(false);
                        showPageNeedsReload(tabs[0].id);
                        return;
                    }
                    if (!response) return;
                    showSelectionState(response.active === true);
                    // Close once picking starts: in Safari an open popup keeps the keyboard,
                    // so the first click on the page went to closing it and Esc, Enter and
                    // the arrow keys never reached the picker.
                    if (active && response.active === true) window.close();
                });
            });
        }

        function syncSelectionStateFromTab(siteIdentifier) {
            chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                if (!tabs || !tabs[0]) return;
                chrome.tabs.sendMessage(tabs[0].id, { type: 'getSelectionState' }, function (response) {
                    if (chrome.runtime.lastError) {
                        showPageNeedsReload(tabs[0].id);
                        return;
                    }
                    if (!response) return;
                    showSelectionState(response.active === true);
                });
            });
            // Older versions kept pick mode in storage.sync. Drop that key so it
            // does not linger (or keep syncing) on this site.
            const staleKey = `${siteIdentifier}SelectionActive`;
            chrome.storage.sync.get(staleKey, function (result) {
                if (result && Object.prototype.hasOwnProperty.call(result, staleKey)) {
                    chrome.storage.sync.remove(staleKey);
                }
            });
        }

        function setupCustomElementControls(siteIdentifier) {
            const platformSpecific = platformsWeTarget.includes(siteIdentifier);
            const addButtonId = platformSpecific ? `${siteIdentifier}AddElementButton` : 'genericAddElementButton';
            const addButton = document.getElementById(addButtonId);

            syncSelectionStateFromTab(siteIdentifier);

            if (addButton) {
                addButton.addEventListener('click', function () {
                    if (isSelectionModeActive) {
                        isSelectionModeActive = false;
                        addButton.classList.remove('active');
                        addButton.textContent = 'Pick…';
                        setActiveTabSelection(false);
                    } else {
                        isSelectionModeActive = true;
                        addButton.classList.add('active');
                        addButton.textContent = 'Click to hide';
                        setActiveTabSelection(true);
                    }
                });
            } else { console.error("Add button not found:", addButtonId); }

            const manualAddButtonId = platformSpecific ? `${siteIdentifier}ManualAddButton` : 'genericManualAddButton';
            const manualAddButton = document.getElementById(manualAddButtonId);

            if (manualAddButton) {
                manualAddButton.addEventListener('click', function () {
                    showEditDialog(siteIdentifier, '', '', function (newName, newSelector) {
                        addCustomSelector(siteIdentifier, newName, newSelector);
                    }, { title: 'Add CSS Selector', saveLabel: 'Add', focusSelector: true });
                });
            } else { console.error("Manual add button not found:", manualAddButtonId); }
        }

        function isBlockedPageUrl(url) {
            if (typeof url !== 'string') return false;
            if (url.startsWith(chrome.runtime.getURL('blocked.html'))) return true;
            try {
                const parsed = new URL(url);
                const isExtensionPage = [
                    'chrome-extension:',
                    'moz-extension:',
                    'safari-web-extension:',
                ].includes(parsed.protocol);
                return isExtensionPage && parsed.pathname.replace(/^\/+/, '') === 'blocked.html';
            } catch {
                return false;
            }
        }

        function normalizeBlockedPageUrl(blockedPageUrl) {
            try {
                const parsed = new URL(blockedPageUrl);
                return chrome.runtime.getURL('blocked.html') + parsed.search;
            } catch {
                return blockedPageUrl;
            }
        }

        function renderBlockedPagePopup(blockedPageUrl) {
            const popupContainer = document.getElementById('popup-content');
            const delayContent = document.getElementById('delay-content');
            const saveFooter = document.getElementById('save-controls');
            const reviewPrompt = document.getElementById('reviewPrompt');
            const errorPrompt = document.getElementById('error-prompt');
            const foot = document.querySelector('footer');
            if (delayContent) delayContent.style.display = 'none';
            if (saveFooter) saveFooter.style.display = 'none';
            if (reviewPrompt) reviewPrompt.style.display = 'none';
            if (errorPrompt) errorPrompt.style.display = 'none';
            if (foot) foot.style.display = 'none';
            document.body.classList.add('popup-showing-blocked-page');

            popupContainer.innerHTML = '';
            popupContainer.classList.add('blocked-page-popup');
            popupContainer.style.display = 'block';

            const frame = document.createElement('iframe');
            frame.className = 'blocked-page-frame';
            frame.title = 'Blocked by Digital Habits: Blocker';
            try {
                const frameUrl = new URL(normalizeBlockedPageUrl(blockedPageUrl));
                frameUrl.searchParams.set('popup', '1');
                frame.src = frameUrl.toString();
            } catch {
                frame.src = blockedPageUrl;
            }
            popupContainer.appendChild(frame);
            dismissPopupLoading();
        }

        function showUnsupportedPageMessage(message) {
            const popupContent = document.getElementById('popup-content');
            const delayContent = document.getElementById('delay-content');
            const errorContainer = document.getElementById('error-prompt');
            // Hide the "needs to initialise" fallback — this is an intentional unsupported-page state.
            if (errorContainer) errorContainer.style.display = 'none';
            if (popupContent) {
                // The message can hold part of the tab's address, so it goes in as text, never as HTML.
                const messageEl = document.createElement('p');
                messageEl.className = 'error-message';
                messageEl.textContent = message;
                popupContent.replaceChildren(messageEl);
                popupContent.style.display = 'block';
            }
            if (delayContent) delayContent.style.display = 'none';
            dismissPopupLoading();
        }

        chrome.tabs.query({ active: true, currentWindow: true }, function (tab) {
            if (chrome.runtime.lastError || !tab || tab.length === 0 || !tab[0].url) {
                console.error("Could not get active tab information.");
                showUnsupportedPageMessage('Could not get tab information. Try reloading the page.');
                return;
            }

            let currentURL;
            try {
                currentURL = new URL(tab[0].url);
            } catch (e) {
                console.warn("Invalid URL:", tab[0].url);
                showUnsupportedPageMessage(`Cannot run on this page (${tab[0].url.split('/')[0]}...).`);
                return;
            }

            if (isBlockedPageUrl(tab[0].url)) {
                renderBlockedPagePopup(tab[0].url);
                return;
            }

            // Extension pages aren't sites (Safari uses the extension UUID as hostname).
            if (/^(chrome|chrome-extension|moz-extension|safari-web-extension|about):/.test(currentURL.protocol)) {
                showUnsupportedPageMessage('Open a website tab to use Digital Habits: Focus.');
                return;
            }

            // Usage count fallback: on some iOS versions a content script's
            // message does not wake the background, so the popup asks too.
            chrome.tabs.sendMessage(tab[0].id, { type: 'hasActiveRule' }, function (response) {
                if (chrome.runtime.lastError || !response || !response.active) return;
                chrome.runtime.sendMessage({ type: 'usagePing', url: tab[0].url }, function () { void chrome.runtime.lastError; });
            });

            const currentHost = currentURL.hostname;
            currentPageHostname = currentHost;
            const displayHost = currentHost.replace(/^www\./, '');
            const currentSiteNameEl = document.getElementById('currentSiteName');
            if (currentSiteNameEl) currentSiteNameEl.textContent = displayHost;
            const currentSiteNameModalEl = document.getElementById('currentSiteNameModal');
            if (currentSiteNameModalEl) currentSiteNameModalEl.textContent = displayHost;

            // Precisely identify the platform using the shared platformHostnames map
            for (const platform in platformHostnames) {
                if (platformHostnames[platform].includes(currentHost)) {
                    currentPlatform = platform;
                    break; // Found it
                }
            }

            // If a platform was matched, use its name as the identifier.
            if (currentPlatform) {
                currentSiteIdentifier = currentPlatform;
            }

            if (currentPlatform) {
                document.querySelector('.dropdown.' + currentPlatform).classList.add('shown');
                const websiteToggles = document.getElementById('website-toggles');
                if (websiteToggles) websiteToggles.style.display = 'none';
                document.getElementById('generic-site-options').style.display = 'none';
                document.getElementById('currentSiteInfo').style.display = 'block';

                setSwitch(currentPlatform, currentPlatform + "Switch");
                setupPlatformSwitchListener(currentPlatform);

                setupCustomElementControls(currentPlatform);
                const storageKey = `${currentPlatform}CustomHiddenElements`;
                chrome.storage.sync.get(storageKey, function (result) {
                    updateCustomElementsList(currentPlatform, result[storageKey] || []);
                });

            } else if (currentHost) {
                currentSiteIdentifier = currentHost;
                const websiteToggles = document.getElementById('website-toggles');
                if (websiteToggles) websiteToggles.style.display = 'none';
                document.getElementById('generic-site-options').style.display = 'block';
                document.getElementById('currentSiteInfo').style.display = 'block';

                setupCustomElementControls(currentSiteIdentifier);
                const storageKey = `${currentSiteIdentifier}CustomHiddenElements`;
                chrome.storage.sync.get(storageKey, function (result) {
                    updateCustomElementsList(currentSiteIdentifier, result[storageKey] || []);
                });

                platformsWeTarget.forEach(p => {
                    const dropdown = document.querySelector(`.dropdown.${p}`);
                    if (dropdown) dropdown.classList.remove('shown');
                });

            } else {
                showUnsupportedPageMessage(`Extension cannot modify this page (${currentURL.protocol}//...).`);
            }

            if (currentSiteIdentifier) {
                setupFrictionDelay(currentSiteIdentifier);
                setupGrayscaleToggle(currentSiteIdentifier);
                setupCustomSectionCollapse(currentSiteIdentifier);
                setupSettingsLock(currentSiteIdentifier);
                initializePopupUI();
            }

            // Setup Remember settings UI now that we know the site identifier
            const rememberToggle = document.getElementById('rememberSettingsToggle');
            const saveFooter = document.getElementById('save-controls');
            const saveBtn = document.getElementById('saveButton');
            const saveStatus = document.getElementById('saveStatus');
            if (rememberToggle && saveFooter) {
                rememberToggle.addEventListener('change', function () {
                    rememberSettingsEnabled = rememberToggle.checked;
                    updateSaveFooterVisibility();
                    let obj = {};
                    obj[`${currentSiteIdentifier}RememberSettings`] = rememberSettingsEnabled;
                    chrome.storage.sync.set(obj);
                    if (!rememberSettingsEnabled) {
                        chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                            if (!tabs || !tabs[0]) return;
                            chrome.tabs.sendMessage(tabs[0].id, { type: 'getSessionOverrides' }, function (response) {
                                void chrome.runtime.lastError; // no content script on this page
                                if (response && response.overrides) {
                                    applyOverridesToUI(response.overrides);
                                }
                                if (isSettingsLocked) {
                                    setTimeout(function () {
                                        captureProtectedHiddenSnapshot();
                                        updateLockProtectedUI();
                                    }, 50);
                                }
                                // Also update custom elements list with session selectors
                                if (response && response.customSelectors && Array.isArray(response.customSelectors)) {
                                    updateCustomElementsList(currentSiteIdentifier, response.customSelectors);
                                }
                            });
                        });
                    }
                });
                if (saveBtn) {
                    saveBtn.addEventListener('click', function () {
                        const originalLabel = saveBtn.textContent;
                        saveBtn.textContent = 'Saving...';
                        saveBtn.disabled = true;

                        // Ask content script for current session overrides and persist them
                        chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                            if (!tabs || !tabs[0]) {
                                saveBtn.textContent = 'Save as default';
                                saveBtn.disabled = false;
                                return;
                            }
                            chrome.tabs.sendMessage(tabs[0].id, { type: 'getSessionOverrides' }, function (response) {
                                void chrome.runtime.lastError; // no content script on this page
                                if (!response) {
                                    saveBtn.textContent = originalLabel;
                                    saveBtn.disabled = false;
                                    return;
                                }
                                const toSet = {};
                                if (response.overrides) {
                                    Object.keys(response.overrides).forEach(k => { toSet[k] = response.overrides[k]; });
                                }
                                const writes = [];
                                if (Object.keys(toSet).length > 0) { writes.push(chrome.storage.sync.set(toSet)); }
                                if (response.customSelectors && Array.isArray(response.customSelectors)) {
                                    const customKey = `${currentSiteIdentifier}CustomHiddenElements`;
                                    // An empty list can't be saved in Safari (see savePicks): delete it instead.
                                    writes.push(response.customSelectors.length
                                        ? chrome.storage.sync.set({ [customKey]: response.customSelectors })
                                        : chrome.storage.sync.remove(customKey));
                                }
                                Promise.all(writes).then(() => {
                                    // Clear session selectors since they're now saved to storage
                                    chrome.tabs.sendMessage(tabs[0].id, { type: 'clearSessionSelectors' }, function () { void chrome.runtime.lastError; });

                                    saveBtn.textContent = 'Saved!';
                                    saveBtn.classList.add('is-success');
                                    setTimeout(() => {
                                        saveBtn.textContent = originalLabel;
                                        saveBtn.classList.remove('is-success');
                                        saveBtn.disabled = false;
                                    }, 1000);
                                }).catch(() => {
                                    saveBtn.textContent = originalLabel;
                                    saveBtn.disabled = false;
                                });
                            });
                        });
                    });
                }
            }
        });

        function applyOverridesToUI(overrides) {
            if (!overrides) return;
            // Apply grayscale override (available on all sites)
            const grayscaleKey = `${currentSiteIdentifier}GrayscaleStatus`;
            if (Object.prototype.hasOwnProperty.call(overrides, grayscaleKey)) {
                const grayscaleToggle = document.getElementById('grayscaleToggle');
                if (grayscaleToggle) grayscaleToggle.checked = overrides[grayscaleKey] === true;
            }
            const accessDelayKey = `${currentSiteIdentifier}AccessDelayStatus`;
            if (Object.prototype.hasOwnProperty.call(overrides, accessDelayKey)) {
                const accessDelayToggle = document.getElementById('accessDelayToggle');
                if (accessDelayToggle) {
                    accessDelayToggle.checked = overrides[accessDelayKey] === true;
                    updateAccessDelaySuffixVisibility();
                }
            }
            const redirectUrlKey = `${currentSiteIdentifier}RedirectUrl`;
            if (Object.prototype.hasOwnProperty.call(overrides, redirectUrlKey)) {
                const redirectUrlInput = document.getElementById('redirectUrl');
                if (redirectUrlInput && typeof overrides[redirectUrlKey] === 'string') {
                    redirectUrlInput.value = overrides[redirectUrlKey];
                }
            }
            const redirectKey = `${currentSiteIdentifier}RedirectStatus`;
            if (Object.prototype.hasOwnProperty.call(overrides, redirectKey)) {
                const redirectToggle = document.getElementById('redirectToggle');
                if (redirectToggle) {
                    redirectToggle.checked = overrides[redirectKey] === true;
                    updateRedirectDetailsVisibility();
                }
                if (overrides[redirectKey] !== true) {
                    const redirectUrlInput = document.getElementById('redirectUrl');
                    if (redirectUrlInput && !Object.prototype.hasOwnProperty.call(overrides, redirectUrlKey)) {
                        redirectUrlInput.value = '';
                    }
                }
            }
            // Apply platform status override
            if (currentPlatform) {
                const platformKey = `${currentPlatform}Status`;
                if (Object.prototype.hasOwnProperty.call(overrides, platformKey)) {
                    const platformSwitch = document.querySelector('#website-toggles #toggle-' + currentPlatform + ' input');
                    if (platformSwitch) platformSwitch.checked = overrides[platformKey] !== false;
                }
                // Apply element overrides
                elementsThatCanBeHidden.filter(e => e.startsWith(currentPlatform)).forEach(item => {
                    const statusKey = item + 'Status';
                    if (!Object.prototype.hasOwnProperty.call(overrides, statusKey)) return;
                    const toggleEl = document.getElementById(item + 'Toggle');
                    if (!toggleEl) return;
                    if (toggleEl.tagName === 'BUTTON') {
                        let state = overrides[statusKey] || 'On';
                        toggleEl.setAttribute('data-state', state);
                    } else if (toggleEl.type === 'checkbox') {
                        toggleEl.checked = !!overrides[statusKey];
                    }
                });
            }
        }

        function delay(time) {
            return new Promise(resolve => setTimeout(resolve, time));
        }

        function setupAccordion(triggerId, contentId, arrowRightId, arrowDownId) {
            const trigger = document.querySelector(triggerId);
            const content = document.querySelector(contentId);
            const arrowRight = document.querySelector(arrowRightId);
            const arrowDown = document.querySelector(arrowDownId);
            const previewsText = trigger && trigger.querySelector('.previews-text');

            if (!trigger || !content || !arrowRight || !arrowDown || !previewsText) return;

            const headerBtn = document.createElement('button');
            headerBtn.type = 'button';
            headerBtn.className = 'preview-accordion-trigger';
            headerBtn.setAttribute('aria-controls', content.id);
            headerBtn.setAttribute('aria-expanded', content.style.display === 'none' ? 'false' : 'true');

            headerBtn.appendChild(arrowRight);
            headerBtn.appendChild(arrowDown);
            headerBtn.appendChild(previewsText);
            trigger.insertBefore(headerBtn, content);

            function toggleAccordion() {
                const isHidden = content.style.display === 'none';
                content.style.display = isHidden ? 'block' : 'none';
                arrowRight.style.display = isHidden ? 'none' : 'flex';
                arrowDown.style.display = isHidden ? 'flex' : 'none';
                headerBtn.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
            }

            headerBtn.addEventListener('click', toggleAccordion);
        }

        function setupHelpAndFAQ() {
            const helpBtn = document.getElementById('help-icon-btn');
            const faqDropdown = document.getElementById('faq-dropdown');
            const faqOverlay = document.getElementById('faq-overlay'); // Get the overlay
            const faqItems = document.querySelectorAll('.faq-item');

            // Make sure all elements exist
            if (!helpBtn || !faqDropdown || !faqOverlay) return;

            const versionEl = document.getElementById('settings-app-version');
            if (versionEl && chrome.runtime.getManifest) {
                const manifest = chrome.runtime.getManifest();
                versionEl.textContent = 'Version ' + (manifest.version_name || manifest.version);
            }

            // Toggle FAQ dropdown and overlay visibility
            helpBtn.addEventListener('click', (event) => {
                event.stopPropagation();
                const isVisible = faqDropdown.style.display === 'block';
                if (isVisible) {
                    closeSettingsPanel();
                } else {
                    openSettingsPanel();
                }
            });



            // Handle accordion items (no change here)
            faqItems.forEach(item => {
                const trigger = item.querySelector('.faq-trigger');
                if (trigger) {
                    trigger.addEventListener('click', () => {
                        const isOpen = item.dataset.state === 'open';
                        item.dataset.state = isOpen ? 'closed' : 'open';
                    });
                }
            });

            const firstFaqItem = document.querySelector('.settings-panel-faq .faq-item');
            if (firstFaqItem) {
                firstFaqItem.querySelectorAll('.faq-content a').forEach(function (link) {
                    link.tabIndex = -1;
                });
            }

            // handle the close button
            const closeBtn = document.getElementById('faq-close-btn');
            if (closeBtn) {
                closeBtn.addEventListener('click', (event) => {
                    event.stopPropagation();
                    closeSettingsPanel();
                });
            }

            // Close dropdown and overlay if clicking outside
            document.addEventListener('click', (event) => {
                if (!faqDropdown.contains(event.target) && !helpBtn.contains(event.target)) {
                    if (faqDropdown.style.display === 'block') {
                        closeSettingsPanel();
                    }
                }
            });
        }

        function setupButtonEnterKeyActivation() {
            document.addEventListener('keydown', function (e) {
                if (e.key !== 'Enter') return;
                const el = e.target;
                if (!(el instanceof HTMLButtonElement) || el.disabled) return;
                e.preventDefault();
                el.click();
            });
            document.addEventListener('keyup', function (e) {
                if (e.key !== 'Enter') return;
                if (e.target instanceof HTMLButtonElement) {
                    e.preventDefault();
                }
            });
        }

        // Setup all interactive elements at the end
        setupButtonEnterKeyActivation();
        setupHelpAndFAQ();
        setupAccordion('#hide-previews', '#how-to-description', '#how-to-arrow-right', '#how-to-arrow-down');
        setupAccordion('#hide-previews-not-mobile', '#how-to-description-not-mobile', '#how-to-arrow-right-not-mobile', '#how-to-arrow-down-not-mobile');

        // Listen for storage changes to update UI automatically
        chrome.storage.onChanged.addListener(function (changes, namespace) {
            if (namespace === 'sync' && currentSiteIdentifier) {
                if (Object.keys(changes).some(function (key) {
                    return key.endsWith('RedirectStatus') || key.endsWith('RedirectUrl');
                })) {
                    refreshRedirectRulesToCurrentSiteList();
                }

                if (siteSettings && siteSettingKeys(currentSiteIdentifier).some(key => changes[key])) {
                    refreshSiteSettings();
                }

                // Check for custom element changes
                const customStorageKey = `${currentSiteIdentifier}CustomHiddenElements`;
                if (changes[customStorageKey]) {
                    const newSelectors = changes[customStorageKey].newValue || [];
                    updateCustomElementsList(currentSiteIdentifier, newSelectors);
                }

            }
        });

        // The active tab reports when pick mode starts or stops (Done, Escape
        // on the page), so the Pick… button follows it.
        chrome.runtime.onMessage.addListener(function (message) {
            if (message && message.type === 'selectionStateChanged' &&
                currentSiteIdentifier && message.siteIdentifier === currentSiteIdentifier) {
                showSelectionState(message.active === true);
            }
        });

        // Listen for session-only selector changes from content script
        // This handles the case when auto-save is disabled but elements are being hidden
        chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
            if (message && message.type === 'sessionSelectorsChanged') {
                // Only update if the message is for the current site
                if (currentSiteIdentifier && message.siteIdentifier === currentSiteIdentifier) {
                    console.log('Session selectors changed, updating list:', message.selectors);
                    updateCustomElementsList(currentSiteIdentifier, message.selectors || []);
                }
            }
        });
        }

        chrome.storage.local.get(EULA_STORAGE_KEY, function (result) {
            const data = result[EULA_STORAGE_KEY];
            if (data && data.acceptedRevision === CURRENT_EULA_REVISION) {
                runMain();
            } else {
                acceptedInApp(function (accepted) {
                    if (accepted) runMain();
                    else showEulaOverlayThen(runMain);
                });
            }
        });
    }
}, false);
