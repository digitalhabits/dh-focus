//
//  ShieldActionExtension.swift
//  Handles the buttons on the shield.
//

import ManagedSettings

class ShieldActionExtension: ShieldActionDelegate {

    override func handle(action: ShieldAction, for application: ApplicationToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {
        // The primary button is "Not now"; the secondary one is "Take a breath".
        guard action == .secondaryButtonPressed else {
            completionHandler(.close)
            return
        }
        // Saved first: iOS may end this process as soon as it has the answer.
        AppDelayStore.requestBreath(for: application)
        completionHandler(.openParentalControlsApp)
    }
}
