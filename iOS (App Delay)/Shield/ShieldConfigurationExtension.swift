//
//  ShieldConfigurationExtension.swift
//  The screen iOS puts over an app that has a delay.
//

import ManagedSettings
import ManagedSettingsUI
import UIKit

class ShieldConfigurationExtension: ShieldConfigurationDataSource {

    override func configuration(shielding application: Application) -> ShieldConfiguration {
        let navy = UIColor(red: 0x1B / 255, green: 0x3D / 255, blue: 0x4A / 255, alpha: 1)
        return ShieldConfiguration(
            backgroundColor: UIColor(red: 0xF5 / 255, green: 0xF1 / 255, blue: 0xEA / 255, alpha: 1),
            icon: UIImage(named: "Rings"),
            title: .init(text: AppDelayStore.config.displayMessage, color: navy),
            // Left out, iOS writes "You cannot use … because it is restricted" here.
            subtitle: .init(text: " ", color: navy),
            // Walking away is the prominent choice.
            primaryButtonLabel: .init(text: "Not now", color: .white),
            primaryButtonBackgroundColor: UIColor(red: 0, green: 0x5D / 255, blue: 0x53 / 255, alpha: 1),
            secondaryButtonLabel: .init(text: "Take a breath to open \(application.localizedDisplayName ?? "this app")", color: navy)
        )
    }

    override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration {
        configuration(shielding: application)
    }
}
