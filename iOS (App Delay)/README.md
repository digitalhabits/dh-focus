# App delay (iOS prototype)

Shows a breathing screen before chosen apps open, using Apple's Screen Time API.
Needs iOS 26.5, the first version where a shield button can open our app.
From that version Focus has a switch at the top between Websites (the Safari setup page) and Apps.
On older versions it only shows the setup page.

## How it works

1. `App/AppDelaySettingsView` asks for Screen Time access and stores the chosen apps.
   With no apps chosen, nothing is delayed.
2. `Shield` draws the screen iOS puts over those apps.
3. `ShieldAction` saves which app was tapped and opens Focus.
4. `App/BreathingView` counts down, lifts the shield for one session and opens
   the app, if we have a link for it from the settings.
5. `Monitor` runs in the background when the session ends and puts the shield back.

`Shared/AppDelayStore` holds the state, in the App Group container, and is the
only code that changes shields.

## Try it on an iPhone

Shields need a real device. Connect an iPhone on iOS 26.5 or later, pick the
`MindShield (iOS)` scheme in Xcode and press Run. Xcode registers the three new
app IDs, the App Group and Family Controls (Development) with the team.

Check, using the log at the bottom of the Apps page:

- the shield button opens the breathing screen
- the way back to the app, with and without a link that opens it
- how soon the shield returns after a 1 minute session: while the app is still
  in use, after leaving it, and after the phone has been locked

To see the screens in the Simulator, launch a Debug build with
`-appDelayScreen breathing` or `-appDelayScreen settings`.

## Before release

- iOS App Store builds fail until Apple approves Family Controls (Distribution)
  for the app and each of the three extensions. Request it at
  https://developer.apple.com/contact/request/family-controls-distribution
  To ship an iOS update before that, leave the three extensions and the
  Family Controls entitlement out of the build.
- Remove the prototype log.
