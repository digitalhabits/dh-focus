//
//  WelcomeView.swift
//  Shown once, before the rest of the app: what Focus does, what we count, who
//  makes it, and the End User License Agreement. The Mac app has the
//  same (welcome in Main.html) and the extension a shorter version (eula-overlay
//  in popup.html), so change them together.
//

import SwiftUI
import UIKit

struct WelcomeView: View {
    let onAccept: () -> Void

    @State private var agrees = false
    @State private var showsCounting = false
    @ScaledMetric(relativeTo: .body) private var checkboxSize: CGFloat = 34
    @Environment(\.horizontalSizeClass) private var width

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                VStack(alignment: .leading, spacing: 14) {
                    Text("Welcome to Focus")
                        .tracking(-0.9)
                        .font(FocusFont.heading(width == .regular ? 52 : 38, relativeTo: .largeTitle))
                        .accessibilityAddTraits(.isHeader)
                    Text(whatItDoes)
                        .font(FocusFont.text(19))
                        .lineSpacing(5)
                }
                privacy
                maker
            }
            .fixedSize(horizontal: false, vertical: true)
            .padding(.horizontal, 18)
            .padding(.top, 56)
            .padding(.bottom, 28)
            .frame(maxWidth: 620)
            .frame(maxWidth: .infinity)
        }
        .safeAreaInset(edge: .bottom) { agreement }
        .foregroundColor(.focusInk)
        .tint(.focusGreen)
        .background(CanvasBackground().ignoresSafeArea())
    }

    private var whatItDoes: String {
        // The pause before apps needs iOS 26.5, like the Apps page.
        if #available(iOS 26.5, *) {
            return "Focus hides distractions on websites, and gives you a moment to breathe before you open distracting apps."
        }
        return "Focus hides distractions on websites, so you can get on with what you came for."
    }

    private var maker: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Who makes Focus")
                .font(FocusFont.heading(22))
                .accessibilityAddTraits(.isHeader)
            Text("The [Centre for Digital Habits](https://digitalhabits.org) is a not-for-profit creating digital focus tools in collaboration with researchers at the universities of Oxford, Copenhagen and Maastricht. [View the source code on GitHub](https://github.com/digitalhabits/dh-focus).")
                .font(FocusFont.text(15))
                .lineSpacing(4)
        }
        .padding(.horizontal, 18)
    }

    private var privacy: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Private by design")
                .font(FocusFont.heading(22))
                .accessibilityAddTraits(.isHeader)
            Text("We collect no personal data. We only count how many people use Focus.")
                .font(FocusFont.text(16))
                .lineSpacing(4)
            DisclosureGroup(isExpanded: $showsCounting) {
                Text("At most once a day, on a day Focus has a rule on a site you visit, the Safari extension sends one anonymous count with an ID that changes every month. You can turn it off in the extension’s settings. [Privacy Policy](https://digitalhabits.org/privacy-policy#usage-count)")
                    .font(FocusFont.text(15))
                    .lineSpacing(4)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.top, 8)
            } label: {
                Text("How we count").font(FocusFont.text(16, weight: .semibold)).foregroundColor(.focusGreen)
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 16))
        .shadow(color: Color.focusInk.opacity(0.07), radius: 12, y: 4)
    }

    private var agreement: some View {
        VStack(spacing: 16) {
            HStack(spacing: 10) {
                Button { agrees.toggle() } label: {
                    Image(systemName: agrees ? "checkmark.square.fill" : "square")
                        .font(.system(size: checkboxSize, weight: .light))
                        .foregroundColor(.focusGreen)
                        .frame(minWidth: 44, minHeight: 44)
                }
                .accessibilityLabel("I agree to the End User License Agreement")
                .accessibilityAddTraits(agrees ? .isSelected : [])
                Text("I agree to the [End User License Agreement](https://digitalhabits.org/eula)")
                    .font(FocusFont.text(18))
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .onTapGesture { agrees.toggle() }
            }
            Button(action: onAccept) {
                Text("Continue")
                    .font(FocusFont.text(17, weight: .semibold))
                    .foregroundColor(.white)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 15)
                    .background(Color.focusGreen.opacity(agrees ? 1 : 0.35), in: Capsule())
            }
            .disabled(!agrees)
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 12)
        .frame(maxWidth: 620)
        .frame(maxWidth: .infinity)
        .background(Color(uiColor: FocusColor.cream).ignoresSafeArea())
    }
}

private struct CanvasBackground: UIViewRepresentable {
    func makeUIView(context: Context) -> FocusCanvas { FocusCanvas(frame: .zero) }
    func updateUIView(_ view: FocusCanvas, context: Context) {}
}

/// Stands in for the app until the agreement is accepted.
@MainActor
enum WelcomePresenter {
    private static var app: UIViewController?

    static func showIfNeeded(in window: UIWindow?) {
        guard !EulaAcceptance.isAccepted, let window, app == nil else { return }
        app = window.rootViewController
        let welcome = UIHostingController(rootView: WelcomeView {
            EulaAcceptance.accept()
            showApp(in: window)
        })
        welcome.overrideUserInterfaceStyle = .light
        window.rootViewController = welcome
    }

    /// Someone may have agreed in the Safari extension in the meantime.
    static func sceneDidBecomeActive(_ window: UIWindow?) {
        if EulaAcceptance.isAccepted { showApp(in: window) }
    }

    private static func showApp(in window: UIWindow?) {
        guard let window, let next = app else { return }
        app = nil
        UIView.transition(with: window, duration: 0.3, options: .transitionCrossDissolve) {
            window.rootViewController = next
        }
    }
}
