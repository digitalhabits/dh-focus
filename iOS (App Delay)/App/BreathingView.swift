//
//  BreathingView.swift
//  The native version of the website delay screen (see startAccessDelayGate in
//  content.js), shown after someone taps "Take a breath" on a shield. It opens
//  the app by itself when the countdown ends.
//

import FamilyControls
import ManagedSettings
import SwiftUI
import UIKit

@available(iOS 26.5, *)
struct BreathingView: View {
    /// nil only in the DEBUG preview, where there is no real app to open.
    let token: ApplicationToken?
    /// The name chosen for this app in the settings, if any.
    let returnApp: ReturnApp?
    let config: AppDelayConfig
    let onClose: () -> Void

    @State private var remaining: Int
    @State private var start = Date()
    @State private var ringsCenter = CGPoint.zero
    /// Set only when people have to open the app themselves.
    @State private var isUnlocked = false
    /// The countdown must not finish while the screen animates away.
    @State private var isClosing = false

    private static let canvas = Color(red: 0xF5 / 255, green: 0xF1 / 255, blue: 0xEA / 255)
    private static let navy = Color(red: 0x1B / 255, green: 0x3D / 255, blue: 0x4A / 255)
    private static let teal = Color(red: 0, green: 0x5D / 255, blue: 0x53 / 255)

    init(token: ApplicationToken?, returnApp: ReturnApp?, config: AppDelayConfig, onClose: @escaping () -> Void) {
        self.token = token
        self.returnApp = returnApp
        self.config = config
        self.onClose = onClose
        _remaining = State(initialValue: config.seconds)
    }

    private var pace: BreathPace { BreathPace(seconds: config.seconds) }

    private var sessionLength: String {
        config.sessionMinutes == 1 ? "minute" : "\(config.sessionMinutes) minutes"
    }

    var body: some View {
        VStack(spacing: 20) {
            Spacer(minLength: 0)
            Text(isUnlocked ? "\(returnApp?.name ?? "Your app") is unlocked" : config.displayMessage)
                .font(FocusFont.heading(38, relativeTo: .largeTitle))
                .tightHeading()
                .multilineTextAlignment(.center)
                .minimumScaleFactor(0.5)
                .layoutPriority(2)
            middle
                .frame(maxWidth: .infinity, minHeight: BreathingRings.innerRadius * 2, maxHeight: 320)
                .layoutPriority(1)
                .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { ringsCenter = CGPoint(x: $0.midX, y: $0.midY) }
            status
                .layoutPriority(2)
            Spacer(minLength: 0)
            buttons
        }
        .font(FocusFont.text(17))
        .padding(.horizontal, 28)
        .padding(.top, 36)
        .padding(.bottom, 16)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .foregroundStyle(Self.navy)
        .background {
            ZStack {
                Self.canvas
                BreathingRings(pace: pace, start: start, center: ringsCenter)
            }
            .ignoresSafeArea()
        }
        .preferredColorScheme(.light)
        .task { await countDown() }
    }

    /// Inside the innermost ring.
    @ViewBuilder private var middle: some View {
        if isUnlocked {
            Image(systemName: "checkmark")
                .font(.largeTitle)
                .foregroundStyle(Self.teal)
                .accessibilityHidden(true)
        } else {
            Text("\(remaining)")
                .font(FocusFont.heading(40))
                .monospacedDigit()
                .foregroundStyle(Self.teal)
                .accessibilityLabel("\(remaining) seconds left")
                .dynamicTypeSize(...DynamicTypeSize.xLarge)
        }
    }

    private var status: some View {
        Text(isUnlocked
            ? "Open it from your Home Screen. It’s allowed for the next \(sessionLength)."
            : "After the countdown, \(returnApp?.name ?? "your app") will be allowed for \(config.sessionMinutes) \(config.sessionMinutes == 1 ? "minute" : "minutes")")
            .multilineTextAlignment(.center)
    }

    private var buttons: some View {
        Button {
            isClosing = true
            onClose()
        } label: {
            Text(isUnlocked ? "Done" : "Not now")
                .font(FocusFont.text(17, weight: .semibold))
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 8)
        }
        .buttonStyle(.borderedProminent)
        .tint(Self.teal)
        .frame(maxWidth: 420)
    }

    /// Runs until the pause is over, then opens the app. Closing the screen
    /// cancels it.
    private func countDown() async {
        start = Date()
        let end = start.addingTimeInterval(TimeInterval(config.seconds))
        // iOS won't open another app while something like Control Center covers us.
        while remaining > 0 || UIApplication.shared.applicationState != .active {
            do { try await Task.sleep(for: .milliseconds(100)) } catch { return }
            remaining = max(0, Int(end.timeIntervalSinceNow.rounded(.up)))
        }
        guard !isClosing else { return }
        open()
    }

    private func open() {
        if let token { AppDelayStore.startSession(for: token) }
        guard let returnApp, let url = returnApp.url else {
            isUnlocked = true
            return
        }
        // When this works we go to the background, which closes this screen.
        returnApp.open(url) { opened in
            guard !opened else { return }
            AppDelayStore.log("Could not open \(returnApp.name)")
            isUnlocked = true
        }
    }
}
