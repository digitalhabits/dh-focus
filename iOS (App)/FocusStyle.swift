//
//  FocusStyle.swift
//  Type and colours of the welcome screen. They match the setup page (the iOS
//  part of Style.css), so change the two together.
//

import CoreText
import SwiftUI

enum FocusFont {
    private static let registered: Void = {
        for name in ["SourceSerif4VF", "SchibstedGroteskVF"] {
            guard let url = Bundle.main.url(forResource: name, withExtension: "woff2") else { continue }
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
    }()

    static func heading(_ size: CGFloat, relativeTo style: Font.TextStyle = .title) -> Font {
        _ = registered
        return .custom("Source Serif 4", size: size, relativeTo: style).weight(.medium)
    }

    static func text(_ size: CGFloat, weight: Font.Weight = .regular) -> Font {
        _ = registered
        return .custom("Schibsted Grotesk", size: size, relativeTo: .body).weight(weight)
    }
}

extension Color {
    static let focusGreen = Color(uiColor: FocusColor.green)
    static let focusInk = Color(uiColor: FocusColor.ink)
}
