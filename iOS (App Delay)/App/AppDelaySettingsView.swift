//
//  AppDelaySettingsView.swift
//  The Apps page: which apps get a delay, how long it lasts and what it says.
//

import FamilyControls
import ManagedSettings
import SwiftUI

@available(iOS 26.5, *)
struct AppDelaySettingsView: View {
    /// Side by side on an iPad, like the steps on the Websites page.
    @Environment(\.horizontalSizeClass) private var width
    @State private var config = AppDelayStore.config
    @State private var isPicking = false
    @State private var appsBeforePicking: Set<ApplicationToken> = []
    /// Newly chosen apps still to be matched, after the one on screen.
    @State private var matchQueue: [ApplicationToken] = []
    @State private var didMatch = false
    @State private var matching: AppToMatch?
    @State private var errorMessage: String?
    @State private var logLines = AppDelayStore.logLines

    private struct AppToMatch: Identifiable {
        let id: ApplicationToken
    }

    /// A set has no order, so without sorting the rows would swap places.
    private var apps: [ApplicationToken] {
        config.selection.applicationTokens
            .map { (token: $0, key: (try? JSONEncoder().encode($0))?.base64EncodedString() ?? "") }
            .sorted { $0.key < $1.key }
            .map(\.token)
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 14) {
                PageIntro(title: "Pause before opening apps", lead: "Take a breath, then decide if you still want to go in.")
                    .padding(.bottom, 10)
                let steps = width == .regular
                    ? AnyLayout(HStackLayout(alignment: .top, spacing: 16)) : AnyLayout(VStackLayout(spacing: 0))
                steps {
                    VStack(spacing: 0) {
                        appsStep
                        StepConnector()
                        continueStep
                    }
                    if width != .regular { StepConnector() }
                    delayStep
                }
                log
                Text("Made with ❤️ by [digitalhabits.org](https://digitalhabits.org)")
                    .font(FocusFont.text(13))
                    .foregroundStyle(Color.focusInk.opacity(0.7))
                    .padding(.top, 6)
            }
            .padding(.horizontal, width == .regular ? 32 : 20)
            .padding(.top, 20)
            .padding(.bottom, 16)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .onAppear { logLines = AppDelayStore.logLines }
        .tint(.focusGreen)
        .sheet(item: $matching, onDismiss: matchNext) { app in
            AppMatchView(app: app.id, match: $config.returnApps[app.id]) { didMatch = true }
        }
        .familyActivityPicker(isPresented: $isPicking, selection: $config.selection)
        .onChange(of: isPicking) {
            if !isPicking { matchNewApps() }
        }
        .onChange(of: config) { old, new in
            AppDelayStore.config = new
            // The message and lengths are read when needed; only this moves shields.
            if old.selection != new.selection {
                AppDelayStore.reconcile()
            }
        }
    }

    private var appsStep: some View {
        StepCard(
            number: 1,
            // The invisible joiners keep "10-second" on one line.
            title: "Choose apps to show a \(config.seconds)\u{2060}-\u{2060}second countdown for",
            instruction: appsInstruction
        ) {
            Button(action: chooseApps) {
                Text(apps.isEmpty ? "Choose apps" : "Add or remove apps")
                    .font(FocusFont.text(17, weight: .semibold))
                    .foregroundStyle(apps.isEmpty ? Color.white : Color.focusGreen)
                    .frame(maxWidth: .infinity, minHeight: 50)
                    .background(apps.isEmpty ? Color.focusGreen : .clear, in: .rect(cornerRadius: 8))
            }
            if let errorMessage {
                Text(errorMessage).font(FocusFont.text(15)).foregroundStyle(.red).padding(.top, 10)
            }
        }
    }

    private var continueStep: some View {
        StepCard(
            number: 2,
            title: "Choose the app to continue to automatically after the countdown (optional)",
            instruction: apps.isEmpty
                ? "Skip this, and you open the app yourself."
                : "Apple doesn’t tell us which apps you chose, so pick each one again here. Skip this, and you open the app yourself.",
            hasContent: !apps.isEmpty
        ) {
            ForEach(apps, id: \.self) { token in
                if token != apps.first { RowDivider() }
                Button { matching = AppToMatch(id: token) } label: {
                    appRow(Label(token), match: config.returnApps[token])
                }
            }
        }
    }

    private var appsInstruction: String {
        if !apps.isEmpty { return apps.count == 1 ? "1 app chosen." : "\(apps.count) apps chosen." }
        if AuthorizationCenter.shared.authorizationStatus == .approved { return "Pick as many as you like." }
        // Apple's prompt makes "Don't Allow" the big blue button.
        return "Pick as many as you like. When iOS asks about Screen Time, tap “Continue”, not the blue button."
    }

    private func appRow(_ label: some View, match: ReturnApp?) -> some View {
        HStack {
            label.foregroundStyle(Color.focusInk)
            Spacer()
            Image(systemName: "arrow.right")
                .font(.footnote.weight(.semibold))
                .foregroundStyle(Color.focusInk.opacity(0.4))
                .accessibilityLabel("continues to")
            // A filled-in value, or a gap to fill in, like in Shortcuts.
            Text(match?.name ?? "Choose app")
                .foregroundStyle(Color.focusGreen.opacity(match == nil ? 0.8 : 1))
                .lineLimit(1)
                .padding(.horizontal, 12)
                .padding(.vertical, 6)
                .background(Color(uiColor: FocusColor.mint).opacity(match == nil ? 0 : 0.45), in: .capsule)
                .overlay {
                    if match == nil {
                        Capsule().strokeBorder(Color.focusGreen.opacity(0.45), style: StrokeStyle(lineWidth: 1, dash: [4, 3]))
                    }
                }
        }
        .font(FocusFont.text(17))
        .frame(minHeight: 50)
        .contentShape(.rect)
    }

    private var delayStep: some View {
        StepCard(number: 3, title: "Set the countdown", instruction: "The same for every app you choose.") {
            Stepper("Wait \(config.seconds) seconds", value: $config.seconds, in: 5...600, step: 5)
                .frame(minHeight: 50)
            RowDivider()
            HStack {
                Text("Message")
                TextField(AppDelayConfig.defaultMessage, text: $config.message)
                    .multilineTextAlignment(.trailing)
                    .submitLabel(.done)
            }
            .frame(minHeight: 50)
            RowDivider()
            HStack {
                Text("Allow for the next")
                Spacer()
                Picker("Allow for the next", selection: $config.sessionMinutes) {
                    ForEach([1, 5, 10, 15, 30, 60], id: \.self) { Text($0 == 1 ? "1 minute" : "\($0) minutes").tag($0) }
                }
                .labelsHidden()
                .padding(.trailing, -12)
            }
            .frame(minHeight: 50)
        }
        .font(FocusFont.text(17))
    }

    private var log: some View {
        DisclosureGroup("Prototype log") {
            VStack(alignment: .leading, spacing: 6) {
                if logLines.isEmpty { Text("Nothing yet") }
                ForEach(Array(logLines.enumerated()), id: \.offset) { _, line in
                    Text(line).font(.caption.monospaced())
                }
                Button("Refresh") { logLines = AppDelayStore.logLines }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.top, 8)
        }
        .font(FocusFont.text(15))
        .foregroundStyle(Color.focusInk.opacity(0.7))
        .padding(.horizontal, 18)
        .padding(.top, 6)
    }

    /// iOS only shows its question the first time. After that this goes straight to the list.
    /// Asks about each new app straight away. Without a match we can't open it
    /// after the countdown, and the row is easy to overlook.
    private func matchNewApps() {
        Task {
            // Apple's picker has to be gone before the next sheet can open.
            try? await Task.sleep(for: .milliseconds(700))
            guard !isPicking, matching == nil else { return }
            matchQueue = apps.filter { !appsBeforePicking.contains($0) && config.returnApps[$0] == nil }
            didMatch = true
            matchNext()
        }
    }

    /// Goes on to the next app, unless someone closed the list without answering.
    private func matchNext() {
        if didMatch, !matchQueue.isEmpty {
            matching = AppToMatch(id: matchQueue.removeFirst())
        } else {
            matchQueue = []
        }
        didMatch = false
    }

    private func chooseApps() {
        errorMessage = nil
        Task {
            do {
                try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
                appsBeforePicking = config.selection.applicationTokens
                isPicking = true
            } catch FamilyControlsError.authorizationCanceled {
                errorMessage = "Screen Time access is off. Tap “Choose apps” again, then “Continue”."
            } catch {
                errorMessage = "Screen Time access wasn’t granted: \(error.localizedDescription)"
            }
        }
    }
}
