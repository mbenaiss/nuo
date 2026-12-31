import SceneKit
import SwiftUI

// MARK: Loading

/// The parts read lately, so that a card scrolled back into view or opened in full does not read its file again.
private enum ModelCache {
    nonisolated(unsafe) static let models: NSCache<NSString, PartModel> = {
        let cache = NSCache<NSString, PartModel>()
        cache.countLimit = 6
        return cache
    }()

    nonisolated(unsafe) static let pictures: NSCache<NSString, PlatformImage> = {
        let cache = NSCache<NSString, PlatformImage>()
        cache.countLimit = 24
        return cache
    }()
}

extension PartModel {
    static func read(_ file: URL) async throws -> PartModel {
        if let known = ModelCache.models.object(forKey: file.path as NSString) { return known }
        let model = try await Task.detached(priority: .userInitiated) { try PartModel(Data(contentsOf: file)) }.value
        ModelCache.models.setObject(model, forKey: file.path as NSString)
        return model
    }
}

// MARK: Viewer

/// A 3D part to turn with a finger or the mouse, zoom, and bring back with a double tap.
struct ModelViewer: View {
    let model: PartModel
    @State private var showsDimensions = true
    @State private var reframes = 0
    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        ModelViewport(model: model, dark: colorScheme == .dark, showsDimensions: showsDimensions, reframes: reframes)
            .ignoresSafeArea(edges: .bottom)
            .accessibilityElement()
            .accessibilityLabel("3D part, \(ModelSize.text(model.size))")
            .overlay(alignment: .bottomTrailing) {
                HStack(spacing: Spacing.xs) {
                    button(showsDimensions ? "Hide dimensions" : "Show dimensions", symbol: showsDimensions ? "ruler.fill" : "ruler") { showsDimensions.toggle() }
                    button("Recenter", symbol: "viewfinder") { reframes += 1 }
                }
                .padding(Spacing.md)
            }
    }

    private func button(_ title: LocalizedStringKey, symbol: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol).font(.headline).foregroundStyle(Color.ink).frame(width: 44, height: 44).contentShape(Circle())
        }
        .buttonStyle(.plain)
        .glassEffect(.regular.interactive(), in: .circle)
        .accessibilityLabel(Text(title))
        .help(Text(title))
    }
}

/// A 3D file that has to be read first.
struct ModelFileViewer<ID: Hashable>: View {
    let id: ID
    let read: () async throws -> PartModel
    @State private var model: PartModel?
    @State private var failure: String?

    var body: some View {
        Group {
            if let model {
                ModelViewer(model: model)
            } else if let failure {
                WorkspaceEmptyState(symbol: "cube", title: String(localized: "Unreadable 3D part"), message: failure)
            } else {
                ProgressView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .task(id: id) {
            do {
                model = try await read()
                failure = nil
            } catch is CancellationError {
            } catch {
                model = nil
                failure = error.localizedDescription
            }
        }
    }
}

/// A 3D part from a bot, full screen, with sharing (which also saves it to Files or opens it in a slicer).
struct ModelPageView: View {
    let title: String
    let file: URL
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ModelFileViewer(id: file) { try await PartModel.read(file) }
                .background(Color.canvas)
                .navigationTitle(title)
                #if os(iOS)
                .navigationBarTitleDisplayMode(.inline)
                #endif
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Close") { dismiss() }.tint(Color.ink)
                    }
                    ToolbarItem(placement: .primaryAction) {
                        ShareLink(item: file) { Label("Share", systemImage: "square.and.arrow.up") }
                    }
                }
        }
        #if os(macOS)
        .frame(minWidth: 900, minHeight: 680)
        #endif
    }
}

// MARK: Picture

/// A still picture of a part for a card: a live view would take the drags that scroll the conversation.
struct ModelPicture: View {
    let file: URL
    let model: PartModel
    @State private var size = CGSize.zero
    @State private var picture: PlatformImage?
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.displayScale) private var scale

    private struct Request: Hashable {
        var path: String
        var width: Int
        var height: Int
        var dark: Bool

        var key: NSString { "\(path)|\(width)x\(height)|\(dark)" as NSString }
    }

    private var request: Request {
        Request(path: file.path, width: Int(size.width * scale), height: Int(size.height * scale), dark: colorScheme == .dark)
    }

    var body: some View {
        Color.chip
            .overlay {
                if let picture { Image(platformImage: picture).resizable().scaledToFill() }
            }
            .clipped()
            .onGeometryChange(for: CGSize.self) { $0.size } action: { size = $0 }
            .task(id: request) { await draw(request) }
            .accessibilityHidden(true)
    }

    private func draw(_ request: Request) async {
        guard request.width > 0, request.height > 0 else { return }
        if let known = ModelCache.pictures.object(forKey: request.key) { return picture = known }
        // The window may still be resizing.
        if picture != nil { try? await Task.sleep(for: .milliseconds(200)) }
        guard !Task.isCancelled else { return }
        let model = model
        let drawn = await Task.detached(priority: .userInitiated) {
            SendablePicture(image: Self.picture(of: model, size: CGSize(width: request.width, height: request.height), dark: request.dark))
        }.value.image
        guard let drawn else { return }
        ModelCache.pictures.setObject(drawn, forKey: request.key)
        if !Task.isCancelled { picture = drawn }
    }

    private struct SendablePicture: @unchecked Sendable {
        let image: PlatformImage?
    }

    private nonisolated static func picture(of model: PartModel, size: CGSize, dark: Bool) -> PlatformImage? {
        guard let device = MTLCreateSystemDefaultDevice() else { return nil }
        let scene = ModelScene(model, dark: dark)
        scene.frame(in: size, tight: true)
        let renderer = SCNRenderer(device: device, options: nil)
        renderer.scene = scene.scene
        renderer.pointOfView = scene.camera
        return renderer.snapshot(atTime: 0, with: size, antialiasingMode: .multisampling4X)
    }
}

// MARK: SceneKit view

private final class ModelSCNView: SCNView {
    var onResize: (() -> Void)?

    #if os(macOS)
    override func layout() {
        super.layout()
        onResize?()
    }
    #else
    override func layoutSubviews() {
        super.layoutSubviews()
        onResize?()
    }
    #endif
}

@MainActor
private final class ModelViewportCoordinator: NSObject {
    private weak var view: ModelSCNView?
    private var shown: (model: PartModel, dark: Bool, scene: ModelScene)?
    private var reframes = 0
    private var framedSize = CGSize.zero
    /// Where the last framing left the camera: elsewhere means the user turned the part.
    private var framedAt: simd_float4x4?

    func makeView() -> ModelSCNView {
        let view = ModelSCNView()
        view.allowsCameraControl = true
        view.defaultCameraController.interactionMode = .orbitTurntable
        view.defaultCameraController.inertiaEnabled = true
        view.defaultCameraController.maximumVerticalAngle = 89
        view.antialiasingMode = .multisampling4X
        view.autoenablesDefaultLighting = false
        view.onResize = { [weak self] in self?.resized() }
        #if os(macOS)
        let tap = NSClickGestureRecognizer(target: self, action: #selector(recenter))
        tap.numberOfClicksRequired = 2
        #else
        let tap = UITapGestureRecognizer(target: self, action: #selector(recenter))
        tap.numberOfTapsRequired = 2
        #endif
        view.addGestureRecognizer(tap)
        self.view = view
        return view
    }

    func update(model: PartModel, dark: Bool, showsDimensions: Bool, reframes: Int) {
        guard let view else { return }
        if shown?.model !== model || shown?.dark != dark {
            let seen = shown?.model === model ? view.pointOfView?.simdTransform : nil
            let scene = ModelScene(model, dark: dark)
            shown = (model, dark, scene)
            view.scene = scene.scene
            view.pointOfView = scene.camera
            // A new appearance keeps the angle the user chose.
            if let seen { scene.camera.simdTransform = seen } else { frame(animated: false) }
            view.defaultCameraController.target = scene.target
        }
        shown?.scene.showDimensions(showsDimensions)
        if reframes != self.reframes {
            self.reframes = reframes
            recenter()
        }
    }

    @objc private func recenter() { frame(animated: true) }

    private func resized() {
        guard let view, view.bounds.size != framedSize, framedAt == nil || framedAt == view.pointOfView?.simdTransform else { return }
        frame(animated: false)
    }

    private func frame(animated: Bool) {
        guard let view, let scene = shown?.scene, view.bounds.width > 0, view.bounds.height > 0 else { return }
        view.defaultCameraController.stopInertia()
        // Once the user turns the part, SceneKit shows it through a camera of its own.
        if let current = view.pointOfView, current !== scene.camera {
            scene.camera.simdTransform = current.simdTransform
            view.pointOfView = scene.camera
        }
        SCNTransaction.begin()
        SCNTransaction.animationDuration = animated ? 0.35 : 0
        scene.frame(in: view.bounds.size)
        SCNTransaction.commit()
        view.defaultCameraController.target = scene.target
        framedSize = view.bounds.size
        framedAt = scene.camera.simdTransform
    }
}

private struct ModelViewport {
    let model: PartModel
    let dark: Bool
    let showsDimensions: Bool
    let reframes: Int

    @MainActor func makeCoordinator() -> ModelViewportCoordinator { ModelViewportCoordinator() }

    @MainActor private func update(_ coordinator: ModelViewportCoordinator) {
        coordinator.update(model: model, dark: dark, showsDimensions: showsDimensions, reframes: reframes)
    }
}

#if os(macOS)
extension ModelViewport: NSViewRepresentable {
    func makeNSView(context: Context) -> ModelSCNView { context.coordinator.makeView() }
    func updateNSView(_ view: ModelSCNView, context: Context) { update(context.coordinator) }
}
#else
extension ModelViewport: UIViewRepresentable {
    func makeUIView(context: Context) -> ModelSCNView { context.coordinator.makeView() }
    func updateUIView(_ view: ModelSCNView, context: Context) { update(context.coordinator) }
}
#endif
