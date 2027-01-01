import SwiftUI

extension FoodScore.Level {
    var color: Color {
        switch self {
        case .excellent: Color(hex: 0x2FA862)
        case .good: Color(hex: 0x6CC04A)
        case .poor: Color(hex: 0xF29D38)
        case .bad: Color(hex: 0xE5484D)
        }
    }

    var label: String {
        switch self {
        case .excellent: String(localized: "Excellent")
        case .good: String(localized: "Good")
        case .poor: String(localized: "Poor")
        case .bad: String(localized: "Bad")
        }
    }
}

/// The score in a ring that fills to its share of 20.
struct FoodScoreRing: View {
    let score: FoodScore
    var size: CGFloat = 52
    var lineWidth: CGFloat = 6
    var showsScale = false
    @State private var progress: Double = 0

    var body: some View {
        let tint = score.level.color
        ZStack {
            Circle().inset(by: lineWidth / 2).stroke(tint.opacity(0.18), lineWidth: lineWidth)
            Circle().inset(by: lineWidth / 2)
                .trim(from: 0, to: progress)
                .stroke(tint, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
                .rotationEffect(.degrees(-90))
                // Only the ring, as in `ScoreRing`: `withAnimation` would also carry the height of the page around it.
                .animation(.spring(response: 0.9, dampingFraction: 0.85).delay(0.05), value: progress)
            VStack(spacing: -2) {
                Text(score.label)
                    .font(.system(size: size * 0.34, weight: .bold).monospacedDigit())
                    .foregroundStyle(Color.ink)
                if showsScale {
                    Text(verbatim: "/20")
                        .font(.system(size: size * 0.13, weight: .semibold))
                        .foregroundStyle(Color.text3)
                }
            }
        }
        .frame(width: size, height: size)
        .onAppear { progress = max(0.02, score.value / 20) }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(String(localized: "Quality \(score.label) out of 20, \(score.level.label)"))
    }
}

/// Ring, "16/20 · Excellent" and the bot's one-line reason; opens the details.
struct FoodScoreChip: View {
    let score: FoodScore
    let open: () -> Void

    var body: some View {
        Button {
            Haptics.tap()
            open()
        } label: {
            HStack(spacing: Spacing.sm) {
                FoodScoreRing(score: score, size: 46, lineWidth: 5)
                VStack(alignment: .leading, spacing: 2) {
                    Text(verbatim: "\(score.label)/20 · \(score.level.label)")
                        .font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                    if let summary = score.summary {
                        Text(summary).font(.caption).foregroundStyle(Color.text2).lineLimit(2)
                            .multilineTextAlignment(.leading)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Color.text3)
            }
            .padding(Spacing.sm)
            .background(Color.well, in: RoundedRectangle(cornerRadius: CardMetrics.tileRadius, style: .continuous))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// Why the score is what it is: strengths, what to watch, how to raise it.
struct FoodScoreDetail: View {
    let score: FoodScore
    @Environment(\.cardBotName) private var botName

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            HStack(spacing: Spacing.md) {
                FoodScoreRing(score: score, size: 96, lineWidth: 10, showsScale: true)
                VStack(alignment: .leading, spacing: Spacing.xxs) {
                    Text(score.level.label).font(.title2.weight(.bold)).foregroundStyle(score.level.color)
                    if let summary = score.summary {
                        Text(summary).font(.subheadline).foregroundStyle(Color.text2).fixedSize(horizontal: false, vertical: true)
                    }
                }
            }
            if !score.strengths.isEmpty {
                section(String(localized: "Strengths"), symbol: "hand.thumbsup.fill", tint: FoodScore.Level.excellent.color, score.strengths)
            }
            if !score.concerns.isEmpty {
                section(String(localized: "To watch"), symbol: "exclamationmark.triangle.fill", tint: FoodScore.Level.poor.color, score.concerns)
            }
            if let improve = score.improve {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.xs) {
                    Image(systemName: "sparkles").foregroundStyle(Color.text2)
                    Text(inlineMarkdown(improve)).font(.subheadline).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(Spacing.sm)
                .background(Color.well, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
            }
            Text(botName.map { String(localized: "Score estimated by \($0) from protein, fiber, sugars, salt, saturated fat and how processed the food is.") }
                 ?? String(localized: "Score estimated from protein, fiber, sugars, salt, saturated fat and how processed the food is."))
                .font(.caption).foregroundStyle(Color.text3).fixedSize(horizontal: false, vertical: true)
        }
    }

    private func section(_ title: String, symbol: String, tint: Color, _ criteria: [FoodScore.Criterion]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Kicker(text: title, symbol: symbol, tint: tint).padding(.bottom, Spacing.xxs)
            ForEach(Array(criteria.enumerated()), id: \.offset) { index, criterion in
                HStack(spacing: Spacing.sm) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(criterion.name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                        if let detail = criterion.detail {
                            Text(detail).font(.caption).foregroundStyle(Color.text2).fixedSize(horizontal: false, vertical: true)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    VStack(alignment: .trailing, spacing: Spacing.xxs) {
                        if let value = criterion.value {
                            Text(value).font(.subheadline.weight(.semibold).monospacedDigit()).foregroundStyle(Color.ink)
                        }
                        LevelGauge(level: criterion.level)
                    }
                }
                .padding(.vertical, Spacing.xs)
                .accessibilityElement(children: .combine)
                .accessibilityValue(criterion.level.label)
                if index < criteria.count - 1 { Divider().overlay(Color.line) }
            }
        }
        .card(padding: Spacing.sm)
    }
}

/// Four bars, lit from the left: four for excellent, none for bad.
private struct LevelGauge: View {
    let level: FoodScore.Level

    var body: some View {
        let lit = 4 - level.rawValue
        HStack(spacing: 2) {
            ForEach(0..<4, id: \.self) { index in
                Capsule().fill(level.color.opacity(index < lit ? 1 : 0.22)).frame(width: 14, height: 4)
            }
        }
        .accessibilityHidden(true)
    }
}

/// The details of a meal's score, as a sheet.
struct FoodScoreSheet: View {
    let title: String
    let score: FoodScore
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                FoodScoreDetail(score: score).padding(Spacing.md)
            }
            .background(Color.canvas)
            .navigationTitle(title)
            #if os(iOS)
            .navigationBarTitleDisplayMode(.inline)
            #endif
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(String(localized: "Done")) { dismiss() }.tint(Color.ink)
                }
            }
        }
        #if os(iOS)
        .presentationDetents([.medium, .large])
        #else
        .frame(minWidth: 420, minHeight: 560)
        #endif
    }
}
