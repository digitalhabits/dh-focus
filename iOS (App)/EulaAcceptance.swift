//
//  EulaAcceptance.swift
//  Whether someone has agreed to the End User License Agreement, shared by the
//  iOS app and its Safari extension so that people are only asked once.
//

import Foundation

enum EulaAcceptance {
    /// Raise it to ask everyone again, together with CURRENT_EULA_REVISION in
    /// popup.js and EULA_REVISION in background.js.
    static let revision = 1

    private static let defaults = UserDefaults(suiteName: "group.com.reddblock.shared")
    private static let revisionKey = "eula.acceptedRevision"
    private static let dateKey = "eula.acceptedAt"

    static var isAccepted: Bool { defaults?.integer(forKey: revisionKey) == revision }

    static func accept(at date: Date = Date()) {
        defaults?.set(revision, forKey: revisionKey)
        defaults?.set(date.timeIntervalSince1970 * 1000, forKey: dateKey)
    }

    /// Answers the extension's "eula" message (see syncEulaWithApp in
    /// background.js). `accepted` is what the extension has stored, if anything.
    static func sync(accepted: [String: Any]?) -> [String: Any] {
        if !isAccepted, (accepted?["acceptedRevision"] as? NSNumber)?.intValue == revision {
            let milliseconds = (accepted?["acceptedAt"] as? NSNumber)?.doubleValue
            accept(at: milliseconds.map { Date(timeIntervalSince1970: $0 / 1000) } ?? Date())
        }
        guard isAccepted else { return [:] }
        return ["eula": ["acceptedRevision": revision, "acceptedAt": defaults?.double(forKey: dateKey) ?? 0]]
    }
}
