//
//  FocusStyle.swift
//  Type and building blocks of the Apps page. They match the Websites page
//  (the iOS part of Style.css), so change the two together.
//

import CoreText
import SwiftUI
import UIKit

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

    static func uiText(_ size: CGFloat) -> UIFont {
        _ = registered
        return UIFont(name: "SchibstedGrotesk-Regular_SemiBold", size: size) ?? .systemFont(ofSize: size, weight: .semibold)
    }
}

extension Color {
    static let focusGreen = Color(uiColor: FocusColor.green)
    static let focusInk = Color(uiColor: FocusColor.ink)
}

/// Tight line spacing cuts off the tails of letters like g and p. This gives them room.
@available(iOS 26.5, *)
private struct RoomForTails: TextRenderer {
    var displayPadding: EdgeInsets { EdgeInsets(top: 16, leading: 4, bottom: 16, trailing: 4) }

    func draw(layout: Text.Layout, in context: inout GraphicsContext) {
        for line in layout { context.draw(line) }
    }
}

@available(iOS 26.5, *)
extension View {
    /// For the big headings.
    func tightHeading() -> some View {
        tracking(-0.9).lineHeight(.multiple(factor: 1.08)).textRenderer(RoomForTails())
    }
}

/// The top of a page: what it does, and one line on how.
@available(iOS 26.5, *)
struct PageIntro: View {
    let title: String
    let lead: String

    @Environment(\.horizontalSizeClass) private var width

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(title)
                .font(FocusFont.heading(width == .regular ? 52 : 38, relativeTo: .largeTitle))
                .tightHeading()
                .accessibilityAddTraits(.isHeader)
            Text(lead)
                .font(FocusFont.text(width == .regular ? 19 : 17))
                .lineHeight(.multiple(factor: 1.4))
                .padding(.top, 16)
        }
        .foregroundStyle(Color.focusInk)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// A numbered step: heading and instruction, with what you do underneath.
@available(iOS 26.5, *)
struct StepCard<Content: View>: View {
    let number: Int
    let title: String
    let instruction: String
    var hasContent = true
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text("\(number)")
                    .font(FocusFont.heading(22))
                    .foregroundStyle(Color.focusGreen)
                VStack(alignment: .leading, spacing: 4) {
                    Text(title)
                        .font(FocusFont.heading(22))
                        .tracking(-0.3)
                        .accessibilityAddTraits(.isHeader)
                    Text(instruction)
                        .font(FocusFont.text(15))
                        .lineHeight(.multiple(factor: 1.4))
                        .foregroundStyle(Color.focusInk.opacity(0.8))
                }
                // Wrap long text instead of cutting it off.
                .fixedSize(horizontal: false, vertical: true)
            }
            if hasContent { VStack(spacing: 0) { content } }
        }
        .foregroundStyle(Color.focusInk)
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white, in: .rect(cornerRadius: 16))
        .shadow(color: Color.focusInk.opacity(0.07), radius: 12, y: 4)
    }
}

/// Links two steps, so they read as one recipe.
struct StepConnector: View {
    var body: some View {
        Rectangle()
            .fill(Color.focusGreen.opacity(0.35))
            .frame(width: 2, height: 18)
            .frame(maxWidth: .infinity, alignment: .leading)
            // Under the step number.
            .padding(.leading, 23)
            .accessibilityHidden(true)
    }
}

/// The thin line between two rows in a card.
struct RowDivider: View {
    var body: some View { Rectangle().fill(Color.focusInk.opacity(0.1)).frame(height: 1) }
}
