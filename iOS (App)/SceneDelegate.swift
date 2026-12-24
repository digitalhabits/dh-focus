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
        WelcomePresenter.showIfNeeded(in: window)
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        WelcomePresenter.sceneDidBecomeActive(window)
    }

}
