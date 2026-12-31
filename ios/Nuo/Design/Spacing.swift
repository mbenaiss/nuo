import CoreGraphics

/// 4-point spacing scale shared by cards, dashboards and docs.
enum Spacing {
    static let xxs: CGFloat = 4
    static let xs: CGFloat = 8
    static let sm: CGFloat = 12
    static let md: CGFloat = 16
    static let lg: CGFloat = 20
    static let xl: CGFloat = 24
    static let xxl: CGFloat = 32
    /// Horizontal margin between the screen edge and its content on iPhone.
    static let gutter = md
}

/// Rows of the home screen: every icon is centred in the column of the bots' pictures, every name starts on one line.
enum HomeRowMetrics {
    static let icon: CGFloat = 40
    static let gap: CGFloat = 14
}

enum TextMetrics {
    /// Extra leading of body prose (chat answers, docs).
    static let lineSpacing: CGFloat = 3
    /// Vertical gap between items of a bullet or numbered list.
    static let listItemGap: CGFloat = 6
    /// Indent per nesting level of a list.
    static let listIndent = Spacing.lg
    /// A bullet dot is centred on the x-height: this far above the baseline at body size.
    static let bulletLift: CGFloat = 4
    static let bulletSize: CGFloat = 5
    static let quoteBarWidth: CGFloat = 3
}
