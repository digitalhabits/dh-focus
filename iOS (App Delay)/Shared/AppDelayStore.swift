//
//  AppDelayStore.swift
//  State shared by the iOS app and its three Screen Time extensions.
//
//  An app with a delay is shielded all the time, except for the session after
//  someone has sat through the breathing screen. `reconcile` is the one place
//  that turns this state into shields, so any process can call it at any time.
//

import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

/// An app we can open after the pause. iOS does not tell us which app a token
/// stands for, so people choose or add the match themselves in the settings.
struct ReturnApp: Codable, Hashable, Identifiable {
    let name: String
    /// Such as "instagram://". Empty when we have no idea.
    let scheme: String

    var id: String { name }
    var url: URL? { scheme.isEmpty ? nil : URL(string: scheme) }

    /// Tidies a typed link: "spotify" and "spotify:" become "spotify://".
    /// Returns nil if it can't be a link.
    static func link(from input: String) -> String? {
        var text = input.trimmingCharacters(in: .whitespacesAndNewlines)
        if !text.contains(":") {
            // "example.com/page" is a web address, "spotify" is a scheme.
            text = text.contains(".") ? "https://" + text : text + "://"
        } else if text.hasSuffix(":") {
            text += "//"
        }
        guard let url = URL(string: text), let scheme = url.scheme, scheme.first?.isLetter == true else { return nil }
        if ["http", "https"].contains(scheme.lowercased()), URLComponents(string: text)?.host?.isEmpty != false { return nil }
        return text
    }

    /// Many apps use their own name as their link, so "Spotify" gives
    /// "spotify://". iOS can't tell us whether that is right without opening it.
    static func guessedLink(for name: String) -> String {
        let plain = name.folding(options: .diacriticInsensitive, locale: nil).lowercased()
            .filter { $0.isASCII && ($0.isLetter || $0.isNumber) }
        return plain.first?.isLetter == true ? plain + "://" : ""
    }
}

@available(iOS 26.5, *)
struct AppDelayConfig: Codable, Equatable {
    static let defaultMessage = "What's your intention?"

    /// The delay is on for whatever is chosen here, so there is no separate switch.
    /// includeEntireCategory: picking a whole category gives us its apps too.
    var selection = FamilyActivitySelection(includeEntireCategory: true)
    var seconds = 10
    var message = ""
    var sessionMinutes = 10
    var returnApps: [ApplicationToken: ReturnApp] = [:]

    var displayMessage: String {
        let trimmed = message.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? Self.defaultMessage : trimmed
    }
}

@available(iOS 26.5, *)
enum AppDelayStore {
    private struct Request: Codable {
        let token: ApplicationToken
        let date: Date
    }

    private enum Key {
        static let config = "appDelay.config"
        static let sessions = "appDelay.sessions"
        static let request = "appDelay.request"
        static let log = "appDelay.log"
    }

    private static let defaults = UserDefaults(suiteName: "group.com.reddblock.shared")!
    private static let settings = ManagedSettingsStore(named: .init("appDelay"))
    private static let reshield = DeviceActivityName("appDelay.reshield")
    /// A tap on the shield opens the app at once. Anything older is a leftover.
    private static let requestLifetime: TimeInterval = 60

    // MARK: Settings

    static var config: AppDelayConfig {
        get { read(AppDelayConfig.self, Key.config) ?? AppDelayConfig() }
        set { write(newValue, Key.config) }
    }

    // MARK: Shield button -> breathing screen

    static func requestBreath(for token: ApplicationToken) {
        write(Request(token: token, date: Date()), Key.request)
        log("Shield button tapped")
    }

    /// Returns the app someone just tried to open, once.
    static func takeRequest() -> ApplicationToken? {
        defer { defaults.removeObject(forKey: Key.request) }
        guard let request = read(Request.self, Key.request),
              Date().timeIntervalSince(request.date) < requestLifetime else { return nil }
        return request.token
    }

    // MARK: Sessions

    /// Lifts the shield from one app for the chosen session length.
    static func startSession(for token: ApplicationToken) {
        let config = config
        var sessions = openSessions()
        let end = Date().addingTimeInterval(TimeInterval(config.sessionMinutes * 60))
        if config.selection.applicationTokens.contains(token) {
            sessions[token] = end
        } else {
            // iOS can hand the shield a token that differs from the saved one.
            // Open every app then, so nobody waits and stays locked out.
            log("Token not recognised: opened all apps")
            for known in config.selection.applicationTokens { sessions[known] = end }
        }
        write(sessions, Key.sessions)
        log("Session started, \(config.sessionMinutes) min")
        reconcile()
    }

    /// Makes the shields match the settings and any session still running, and
    /// schedules the next time a shield has to come back.
    static func reconcile() {
        let config = config
        let sessions = openSessions()
        write(sessions, Key.sessions)

        let shielded = config.selection.applicationTokens.subtracting(sessions.keys)
        settings.shield.applications = shielded.isEmpty ? nil : shielded

        let center = DeviceActivityCenter()
        guard !config.selection.applicationTokens.isEmpty, let next = sessions.values.min() else {
            center.stopMonitoring([reshield])
            return
        }
        // The monitor runs when the interval starts. iOS refuses intervals under
        // 15 minutes, so the end is far away and only the start matters. It also
        // gives a phone that is asleep at that moment time to catch up.
        let units: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
        let calendar = Calendar.current
        let schedule = DeviceActivitySchedule(
            intervalStart: calendar.dateComponents(units, from: next),
            intervalEnd: calendar.dateComponents(units, from: next.addingTimeInterval(12 * 60 * 60)),
            repeats: false
        )
        do {
            try center.startMonitoring(reshield, during: schedule)
        } catch {
            log("Could not schedule the shield's return: \(error.localizedDescription)")
        }
    }

    private static func openSessions() -> [ApplicationToken: Date] {
        // The monitor may run a moment early; that session counts as over.
        let cutoff = Date().addingTimeInterval(5)
        return (read([ApplicationToken: Date].self, Key.sessions) ?? [:]).filter { $0.value > cutoff }
    }

    // MARK: Prototype log

    static var logLines: [String] { defaults.stringArray(forKey: Key.log) ?? [] }

    static func log(_ text: String) {
        let time = Date().formatted(date: .omitted, time: .standard)
        defaults.set(Array((["\(time)  \(text)"] + logLines).prefix(30)), forKey: Key.log)
    }

    // MARK: Storage

    private static func read<T: Decodable>(_ type: T.Type, _ key: String) -> T? {
        defaults.data(forKey: key).flatMap { try? PropertyListDecoder().decode(type, from: $0) }
    }

    private static func write<T: Encodable>(_ value: T, _ key: String) {
        guard let data = try? PropertyListEncoder().encode(value) else { return }
        defaults.set(data, forKey: key)
    }
}
