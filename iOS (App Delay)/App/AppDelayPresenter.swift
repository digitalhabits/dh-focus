//
//  AppDelayPresenter.swift
//  Adds the app delay to the UIKit app: its page, and the breathing screen.
//

import ManagedSettings
import SwiftUI
import UIKit

@available(iOS 26.5, *)
@MainActor
enum AppDelayPresenter {
    private static weak var breathing: UIViewController?

    /// Puts the Safari extension setup page and the app delay behind one switch.
    static func addPages(to window: UIWindow?) {
        guard let window, let websites = window.rootViewController else { return }
        let apps = UIHostingController(rootView: AppDelaySettingsView())
        window.rootViewController = FocusPagesController(websites: websites, apps: apps)
    }

    static func selectAppsPage(in window: UIWindow?) {
        (window?.rootViewController as? FocusPagesController)?.select(.apps)
    }

    static func sceneDidBecomeActive(_ window: UIWindow?) {
        // Also catches a shield whose return iOS missed while we were away.
        AppDelayStore.reconcile()
        if let token = AppDelayStore.takeRequest() {
            showBreathing(token: token, returnApp: AppDelayStore.config.returnApps[token], in: window)
        }
    }

    /// Leaving part way ends the pause without opening the app, so the
    /// countdown can't be sat out somewhere else.
    static func sceneDidEnterBackground() {
        breathing?.dismiss(animated: false)
    }

    static func showBreathing(token: ApplicationToken?, returnApp: ReturnApp?, in window: UIWindow?) {
        guard breathing == nil, var top = window?.rootViewController else { return }
        // Where people land after "Not now".
        selectAppsPage(in: window)
        while let next = top.presentedViewController { top = next }
        let host = UIHostingController(rootView: BreathingView(token: token, returnApp: returnApp, config: AppDelayStore.config) {
            breathing?.dismiss(animated: true)
        })
        host.modalPresentationStyle = .fullScreen
        breathing = host
        top.present(host, animated: false)
    }
}
