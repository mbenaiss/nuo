import Foundation
import Observation
import SwiftUI
import UniformTypeIdentifiers

/// The projects of the gateway, live: a change made on one device shows on the others.
@MainActor
@Observable
final class ProjectsStore {
    static let shared = ProjectsStore()

    private(set) var projects: [NuoProject] = []
    private(set) var loaded = false
    /// False until the gateway answers, and for good on one too old to have projects: nothing of them shows then.
    private(set) var supported = false
    private(set) var error: String?
    /// A change the gateway refused, for an alert.
    var failure: String?

    @ObservationIgnored private weak var session: SessionStore?
    @ObservationIgnored private weak var transport: (any LiveTransport)?
    @ObservationIgnored private var listeners: [Task<Void, Never>] = []
    /// Moves with each change and each gateway: a list asked for before it is older than what is shown.
    @ObservationIgnored private var clock = 0

    /// The socket answered once: what changed before was not heard.
    @ObservationIgnored private var connected = false

    private static let cacheKey = "conversation-projects"

    private var api: (any NuoProjectsAPI)? { session?.api as? any NuoProjectsAPI }

    func project(_ id: String?) -> NuoProject? { id.flatMap { id in projects.first { $0.id == id } } }

    func attach(_ session: SessionStore) {
        guard self.session !== session || transport !== session.transport else { return }
        clock += 1
        projects = []
        loaded = false
        supported = false
        error = nil
        connected = false
        self.session = session
        transport = session.transport
        listeners.forEach { $0.cancel() }
        let events = session.transport.events()
        let reconnects = session.transport.reconnects()
        listeners = [
            Task { [weak self] in
                for await event in events { self?.handle(event) }
            },
            Task { [weak self] in
                for await _ in reconnects { await self?.load() }
            },
        ]
    }

    func load() async {
        guard let api else { return }
        if !loaded, let cached = await WorkspaceCache.shared.value([NuoProject].self, Self.cacheKey), !loaded {
            show(cached)
            supported = !cached.isEmpty
        }
        let asked = clock
        do {
            let fresh = try await api.nuoProjects()
            guard asked == clock else { return await load() }
            show(fresh)
            supported = true
            error = nil
            WorkspaceCache.shared.store(projects, Self.cacheKey)
        } catch NuoError.notFound {
            guard asked == clock else { return }
            projects = []
            supported = false
            WorkspaceCache.shared.store(projects, Self.cacheKey)
        } catch {
            guard asked == clock else { return }
            self.error = error.localizedDescription
        }
        loaded = true
    }

    private func show(_ list: [NuoProject]) {
        let sorted = list.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
        guard sorted != projects else { return }
        withAnimation(.snappy(duration: 0.2)) { projects = sorted }
    }

    private func handle(_ event: ServerEvent) {
        switch event {
        case let .projectChanged(project): put(project)
        case let .projectDeleted(id): drop(id)
        case .turnsSnapshot where !connected:
            connected = true
            Task { await load() }
        default: break
        }
    }

    private func put(_ project: NuoProject) {
        // The reply to a change and its event come in any order.
        if let known = self.project(project.id), known.updatedAt > project.updatedAt { return }
        clock += 1
        show(projects.filter { $0.id != project.id } + [project])
        WorkspaceCache.shared.store(projects, Self.cacheKey)
    }

    private func drop(_ id: String) {
        clock += 1
        show(projects.filter { $0.id != id })
        WorkspaceCache.shared.store(projects, Self.cacheKey)
    }

    /// The next person paired on this gateway must not be shown them.
    func forget() {
        clock += 1
        projects = []
        adding.values.forEach { $0.cancel() }
        refused = [:]
        try? FileManager.default.removeItem(at: Self.copies)
        WorkspaceCache.shared.store(projects, Self.cacheKey)
    }

    // MARK: Changes

    func create(name: String, instructions: String) async throws -> NuoProject {
        guard let api else { throw NuoError.offline }
        let project = try await api.createNuoProject(name: name, instructions: instructions)
        put(project)
        return project
    }

    func update(_ id: String, _ change: NuoProjectChange) async throws {
        guard let api else { throw NuoError.offline }
        put(try await api.updateNuoProject(id: id, change))
        // A repository it took leaves the project it was in.
        if change.repositories != nil { await load() }
    }

    func delete(_ project: NuoProject) async {
        guard let api else { return }
        do {
            try await api.deleteNuoProject(id: project.id)
            drop(project.id)
            await ThreadsStore.shared.load()
        } catch NuoError.notFound {
            drop(project.id)
        } catch {
            failure = error.localizedDescription
        }
    }

    // MARK: Files

    static let fileLimit = 1024 * 1024 * 1024

    struct Upload: Equatable {
        let name: String
        let size: Int
        var sent = 0
    }

    /// The file on its way to each project. Here, not in the screen: it may take long, and the screen may close meanwhile.
    private(set) var uploads: [String: Upload] = [:]
    /// What went wrong the last time files were added to a project, for each file that was not.
    private(set) var refused: [String: [String]] = [:]
    @ObservationIgnored private var adding: [String: Task<Void, Never>] = [:]

    func add(_ urls: [URL], to id: String) {
        guard adding[id] == nil, !urls.isEmpty else { return }
        refused[id] = nil
        adding[id] = Task {
            for url in urls where !Task.isCancelled {
                if let problem = await add(url, to: id) { refused[id, default: []].append(problem) }
            }
            uploads[id] = nil
            adding[id] = nil
        }
    }

    func stopAdding(to id: String) { adding[id]?.cancel() }

    private func add(_ url: URL, to id: String) async -> String? {
        guard let api else { return NuoError.offline.localizedDescription }
        let name = url.lastPathComponent
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let size = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize else { return String(localized: "Could not read “\(name)”.") }
        guard size <= Self.fileLimit else { return String(localized: "“\(name)” is larger than 1 GB.") }
        uploads[id] = Upload(name: name, size: size)
        let type = UTType(filenameExtension: url.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        do {
            put(try await api.addProjectFile(project: id, file: url, name: name, contentType: type) { [weak self] sent in self?.uploads[id]?.sent = sent })
            return nil
        } catch {
            return Task.isCancelled ? nil : "\(name): \(error.localizedDescription)"
        }
    }

    private static let copies = FileManager.default.temporaryDirectory.appending(path: "project-files", directoryHint: .isDirectory)

    /// A copy on this device, to show it. A file of a project never changes: the copy made before serves again.
    func download(_ file: NuoProjectFile, of id: String, progress: @escaping FileProgress) async throws -> URL {
        guard let api else { throw NuoError.offline }
        let files = FileManager.default
        let directory = Self.copies.appending(path: file.id, directoryHint: .isDirectory)
        let url = directory.appending(path: file.name)
        if (try? files.attributesOfItem(atPath: url.path(percentEncoded: false))[.size] as? Int) == file.size { return url }
        try files.createDirectory(at: directory, withIntermediateDirectories: true)
        let part = directory.appending(path: "\(UUID().uuidString).part")
        try await api.projectFile(project: id, file: file, to: part, progress: progress)
        try? files.removeItem(at: url)
        try files.moveItem(at: part, to: url)
        return url
    }

    func remove(_ file: NuoProjectFile, from id: String) async {
        guard let api else { return }
        do {
            put(try await api.deleteProjectFile(project: id, file: file.id))
        } catch {
            failure = error.localizedDescription
        }
    }
}
