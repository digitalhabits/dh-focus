# Site check

Checks that Focus's ready-made hide options still work on the live sites. For
each option it applies the hide rule from `selectors.js` on its own, then
confirms that the target went away **and** that things that should stay (such
as YouTube's Home link) are still there.

Covers YouTube, Google, Facebook, Instagram and LinkedIn on desktop, and YouTube
at iPad and phone size. X, Reddit, WhatsApp and the other mobile sites are not
covered yet.

## Files

- `checks.json`: the pages to open, and what each option should and shouldn't hide.
- `build.mjs`: adds the current hide rules and writes one JSON file per site.
- `runner.js`: runs in the page and returns the report.

## Running it (Claude, with Claude in Chrome)

Only read pages. Don't post, react, follow, or change any account setting, and
don't edit code. Report counts, never names or post text.

1. Run `node scripts/site-check/build.mjs <scratch folder>`.
2. For each site, open its first page from `checks.json` in a new tab and wait
   4 seconds. If it shows a login or block page, mark the site "couldn't check".
3. Add a file input with the JavaScript tool, find its ref, and upload the
   site's JSON file to it:

   ```js
   const i = document.createElement('input'); i.type = 'file'; i.id = 'dhCheck';
   i.setAttribute('aria-label', 'DH site check file');
   i.style.cssText = 'position:fixed;top:60px;left:300px;z-index:99999'; document.body.append(i);
   ```

4. Follow the page's `setup`, if it has one. On Facebook, scroll down a few
   screens first so that more of the feed loads.
5. Run `runner.js` with `PAGE` set to the page's name.
6. Open the site's other pages in the same tab and repeat steps 4 and 5. The
   file stays available in that tab.
7. Close the tabs you opened.

The runner also switches off the Calm LinkedIn extension on the page while it
measures. That only works if nothing waits between that line and the checks.

## iPad and phone size (Claude's built-in browser)

Don't resize the Chrome window: it is the user's, and YouTube picks its mobile
site from the browser's identity, not its width. Use the built-in browser, which
emulates both. It is signed out of YouTube, so the home feed, You, History and
notifications can't be checked there. Decline optional cookies if asked.

- **iPad**: set the viewport to 820 x 1180 and run the `search`, `watch` and
  `channel` pages of `youtube`. Safari on iPad gets the desktop site. For the
  sidebar options on `home`, open the menu (top left) first.
- **Phone**: use the `mobile` preset and run `youtube-mobile`, which has its own
  file. Always set the preset before opening the page.
- Pages load slowly here. Wait for text on the page, such as "views", then scroll
  down a few screens so that thumbnails load.
- Reset the viewport to `desktop` when done.

This is Chrome posing as a phone, not Safari. It checks that the rules match the
pages, not how the extension behaves on iOS.

## Reading the result

- **works**: the target was there, and the rule hid it and nothing else we check.
- **BROKEN**: something is still showing, or the rule hid something it shouldn't.
  Look at the page before reporting it, since the check itself can be out of date.
- **COULDN'T CHECK (not on page)**: the target wasn't on the page. Often harmless (no
  unread badge today), but if an option gets this several runs in a row, the
  site has probably changed.
- **not found**: something that should always be there wasn't seen before the
  rule was applied, so the check for that page needs updating.

The check runs with an English-language account and sees only the layout that
account gets.
