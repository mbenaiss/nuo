import SwiftUI

/// The searchable list that replaces the model menus when the agent has too many models (`ModelSearch.isLong`).
struct ModelPickerSheet: View {
    let models: [ModelInfo]
    let current: String?
    /// Offers “Bot model” first, for a command that can do without a model of its own.
    var offersBotModel = false
    /// `nil` is “Bot model”.
    let onPick: (ModelInfo?) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var query = ""

    var body: some View {
        let results = ModelSearch.filter(models, query: query)
        NavigationStack {
            List {
                if query.trimmingCharacters(in: .whitespaces).isEmpty {
                    Section {
                        if offersBotModel {
                            row(String(localized: "Bot model"), selected: current == nil) { pick(nil) }
                        }
                        ForEach(ModelSearch.pinned(models, current: current), content: modelRow)
                    }
                    .listRowBackground(Color.card)
                }
                if !results.isEmpty {
                    Section {
                        ForEach(results, content: modelRow)
                    } header: {
                        SectionHeader(title: String(localized: "\(results.count) models"))
                    }
                    .listRowBackground(Color.card)
                }
            }
            .scrollContentBackground(.hidden)
            .background(Color.canvas)
            .overlay {
                if results.isEmpty {
                    ContentUnavailableView("No results", systemImage: "magnifyingglass", description: Text("No model matches “\(query)”."))
                }
            }
            .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Name or ID")
            .autocorrectionDisabled()
            .textInputAutocapitalization(.never)
            .navigationTitle("Model")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }.tint(Color.ink)
                }
            }
        }
        #if os(macOS)
        .frame(width: 480, height: 560)
        #endif
    }

    private func modelRow(_ model: ModelInfo) -> some View {
        row(model.name, detail: model.id == model.name ? nil : model.id, isDefault: model.isDefault == true, selected: model.id == current) {
            pick(model)
        }
    }

    private func row(_ name: String, detail: String? = nil, isDefault: Bool = false, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(name).foregroundStyle(Color.ink)
                    if let detail {
                        Text(detail).font(.caption.monospaced()).foregroundStyle(Color.text2).lineLimit(1).truncationMode(.middle)
                    }
                }
                Spacer(minLength: 0)
                if isDefault { Badge(text: String(localized: "Default")) }
                if selected { Image(systemName: "checkmark").font(.body.weight(.semibold)).foregroundStyle(Color.accentInk) }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    private func pick(_ model: ModelInfo?) {
        if model?.id != current { onPick(model) }
        dismiss()
    }
}

/// The “Model” row of the bot and command editors: a menu, or the searchable list for a long one.
struct ModelPickerRow: View {
    let models: [ModelInfo]
    let current: String?
    let value: String
    var offersBotModel = false
    let onPick: (ModelInfo?) -> Void
    @State private var searching = false

    var body: some View {
        Group {
            if ModelSearch.isLong(models) {
                Button { searching = true } label: { EditorRow(title: "Model", value: value) }
            } else {
                Menu {
                    if offersBotModel {
                        Button { onPick(nil) } label: {
                            if current == nil { Label("Bot model", systemImage: "checkmark") } else { Text("Bot model") }
                        }
                    }
                    ForEach(models) { model in
                        Button { onPick(model) } label: {
                            if model.id == current { Label(model.name, systemImage: "checkmark") } else { Text(model.name) }
                        }
                    }
                } label: {
                    EditorRow(title: "Model", value: value, chevron: "chevron.up.chevron.down")
                }
            }
        }
        .buttonStyle(.plain)
        .sheet(isPresented: $searching) {
            ModelPickerSheet(models: models, current: current, offersBotModel: offersBotModel) { model in
                Haptics.selection()
                onPick(model)
            }
        }
    }
}

/// The chat's version, presented by the chat itself: the menu that opens it changes place with the model's name.
struct ChatModelPickerSheet: View {
    let store: ConversationStore

    var body: some View {
        ModelPickerSheet(models: store.agent?.models ?? [], current: store.model) { model in
            if let model { store.selectModel(model.id) }
        }
    }
}

/// The “Model” part of the chat's menus when the list is long: the model in use, and the way to the list.
struct ChatModelSearchButton: View {
    let store: ConversationStore
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text("Choose a model…")
            Text(store.modelLabel)
        }
    }
}
