//
//  FocusCanvas.swift
//  The background of the app: cream with a mint glow, as on the Digital Habits
//  Studio welcome page. The Websites page (HTML) and the Apps page are both
//  see-through and sit on top of it.
//

import UIKit

enum FocusColor {
    static let green = UIColor(red: 0, green: 0x5D / 255, blue: 0x53 / 255, alpha: 1)
    static let ink = UIColor(red: 0x1B / 255, green: 0x3D / 255, blue: 0x4A / 255, alpha: 1)
    static let cream = UIColor(red: 0xF5 / 255, green: 0xF1 / 255, blue: 0xEA / 255, alpha: 1)
    static let mint = UIColor(red: 0xA7 / 255, green: 0xDE / 255, blue: 0xD2 / 255, alpha: 1)
}

final class FocusCanvas: UIView {
    private let glow = CAGradientLayer()

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = FocusColor.cream
        isUserInteractionEnabled = false
        clipsToBounds = true
        autoresizingMask = [.flexibleWidth, .flexibleHeight]
        glow.type = .radial
        glow.colors = [FocusColor.mint.cgColor, FocusColor.mint.withAlphaComponent(0).cgColor]
        glow.startPoint = CGPoint(x: 0.4, y: 0.4)
        glow.endPoint = CGPoint(x: 1, y: 1)
        layer.addSublayer(glow)
    }

    required init?(coder: NSCoder) { fatalError("Not used from a storyboard") }

    override func layoutSubviews() {
        super.layoutSubviews()
        let size: CGFloat = bounds.width > 600 ? 183 : 111
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        glow.frame = CGRect(x: bounds.width - size * 0.72, y: -size * 0.24, width: size, height: size)
        glow.cornerRadius = size / 2
        glow.masksToBounds = true
        CATransaction.commit()
    }
}
