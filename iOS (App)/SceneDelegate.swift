//
//  SceneDelegate.swift
//  iOS (App)
//
//  Created by ULRIK LYNGS on 30/11/2021.
//

import UIKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {

    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let _ = (scene as? UIWindowScene) else { return }
        // The app delay needs iOS 26.5. Before that, the setup page is the whole app.
        if #available(iOS 26.5, *) {
            AppDelayPresenter.addPages(to: window)
        }
        WelcomePresenter.showIfNeeded(in: window)
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        WelcomePresenter.sceneDidBecomeActive(window)
        guard #available(iOS 26.5, *) else { return }
        AppDelayPresenter.sceneDidBecomeActive(window)
#if DEBUG
        // Shields don't work in the Simulator. Launch with
        // `-appDelayScreen breathing` or `settings` to look at the screens there.
        switch UserDefaults.standard.string(forKey: "appDelayScreen") {
        case "breathing": AppDelayPresenter.showBreathing(token: nil, returnApp: ReturnApp(name: "Instagram", scheme: "instagram://"), in: window)
        case "settings": AppDelayPresenter.selectAppsPage(in: window)
        default: break
        }
#endif
    }

    func sceneDidEnterBackground(_ scene: UIScene) {
        guard #available(iOS 26.5, *) else { return }
        AppDelayPresenter.sceneDidEnterBackground()
    }

}
