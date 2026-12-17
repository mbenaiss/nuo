import SwiftUI

/// Over a secret conversation's transcript: what it keeps (nothing), said before the first message as after.
struct SecretBanner: View {
    var body: some View {
        Label("Secret: no memory, no history. Erased as soon as you leave it.", systemImage: "eye.slash")
            .font(.caption)
            .foregroundStyle(Color.text2)
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
            .frame(maxWidth: .infinity)
            .background(Color.canvas)
            .accessibilityAddTraits(.isStaticText)
    }
}
