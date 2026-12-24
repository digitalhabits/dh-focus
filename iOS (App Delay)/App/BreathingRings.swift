//
//  BreathingRings.swift
//  Concentric rings that open as you breathe in and draw back as you breathe out.
//

import SwiftUI

/// Spreads whole breaths over the pause, so it always ends breathed out.
struct BreathPace {
    let breath: TimeInterval
    private let total: TimeInterval

    init(seconds: Int) {
        total = Double(max(seconds, 1))
        breath = total / max(1, (total / 9).rounded())
    }

    private static let inhaleEnds = 0.42
    private static let exhaleStarts = 0.48

    struct Moment {
        /// 0 is empty, 1 is full.
        var air: Double
        /// How far through the way in or the way out, 0 to 1.
        var progress: Double
        var isInhaling: Bool
    }

    func moment(at elapsed: TimeInterval) -> Moment {
        guard elapsed < total else { return Moment(air: 0, progress: 1, isInhaling: false) }
        let position = max(0, elapsed / breath).truncatingRemainder(dividingBy: 1)
        if position < Self.exhaleStarts {
            let progress = min(1, position / Self.inhaleEnds)
            return Moment(air: Self.ease(progress), progress: progress, isInhaling: true)
        }
        let progress = (position - Self.exhaleStarts) / (1 - Self.exhaleStarts)
        return Moment(air: 1 - Self.ease(progress), progress: progress, isInhaling: false)
    }

    private static func ease(_ x: Double) -> Double { (1 - cos(.pi * x)) / 2 }
}

@available(iOS 26.5, *)
struct BreathingRings: View {
    /// The inner circle never gets smaller than this, so text fits inside it.
    static let innerRadius = 64.0

    let pace: BreathPace
    let start: Date
    let center: CGPoint

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private static let count = 4
    private static let mint = Color(uiColor: FocusColor.mint)

    var body: some View {
        TimelineView(.animation(paused: reduceMotion)) { timeline in
            Canvas { context, _ in
                let elapsed = reduceMotion ? pace.breath * 0.21 : timeline.date.timeIntervalSince(start)
                for ring in (0..<Self.count).reversed() { draw(ring, in: context, elapsed: elapsed) }
            }
        }
        .accessibilityHidden(true)
    }

    private func draw(_ ring: Int, in context: GraphicsContext, elapsed: Double) {
        // Each ring follows the one inside it, so the breath travels outwards.
        let air = pace.moment(at: max(0, elapsed - Double(ring) * 0.18)).air
        let step = Double(ring)
        // The gaps widen towards the outside.
        let radius = Self.innerRadius + step * 10 + air * (26 + step * 22 + step * step * 3)
        let circle = Path(ellipseIn: CGRect(x: center.x - radius, y: center.y - radius, width: radius * 2, height: radius * 2))
        let fade = 1 - step / Double(Self.count)
        // Clearer in the middle and fuller at the rim, like glass.
        context.fill(circle, with: .radialGradient(
            Gradient(colors: [Self.mint.opacity(0.1 * fade), Self.mint.opacity(0.42 * fade)]),
            center: center, startRadius: radius * 0.35, endRadius: radius
        ))
        context.stroke(circle, with: .color(Color.focusGreen.opacity(0.32 * fade)), lineWidth: 1)
    }
}
