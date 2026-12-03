import Foundation

/// The projects of the demo, around the conversations that `DemoThreads` and `DemoSeed` hold.
actor DemoProjects {
    static let shared = DemoProjects()
    static let shop = "pr-lumen"
    private static let recipes = "pr-recipes", trip = "pr-lisbon"

    /// Which conversations start in which project.
    static let filed = [
        "c-code-refund": shop, "c-code-passkey": shop, "c-code-orders": shop, "c-code-checkout": shop, "c-code-invoices": shop,
        "c-cobot-1": recipes, "c-voyages-2": trip,
    ]

    private static func ago(_ days: Double) -> Date { Date().addingTimeInterval(-days * 86_400) }

    private static let texts = [
        "f-refunds": String(localized: "demo.projects.refunds", defaultValue: """
        # Refund procedure

        1. Check the order number and the date of the delivery.
        2. Give the reason with every refund: the bank refuses the others.
        3. Above 200 €, Julie Martin approves it first.
        4. Write to the customer the same day.
        """),
        "f-brand": String(localized: "demo.projects.brand", defaultValue: """
        # Tone of the shop

        Short sentences, no jargon, the customer's first name. Prices always include VAT.
        """),
        "f-contacts": "name,role,email\nJulie Martin,Customer service,julie.martin@lumen.example\nKarim Benali,Warehouse,karim.benali@lumen.example\n",
        "f-trip": String(localized: "demo.projects.trip", defaultValue: """
        # Lisbon, from Friday evening to Monday

        A flat in Alfama. Two adults, one child of six. Belém on Sunday.
        """),
    ]

    private static func file(_ id: String, _ name: String, _ mime: String, days: Double) -> NuoProjectFile {
        NuoProjectFile(id: id, name: name, mime: mime, size: texts[id]?.utf8.count ?? 0, createdAt: ago(days))
    }

    private var contents = texts.mapValues { Data($0.utf8) }
    private var projects = [
        NuoProject(
            id: shop, name: String(localized: "Lumen shop"),
            instructions: String(localized: "demo.projects.shop", defaultValue: """
            The online shop of Lumen, which sells lamps. Amounts are in euros, VAT included.
            Follow the refund procedure. Nothing goes to production without my OK.
            """),
            files: [
                file("f-refunds", String(localized: "Refund procedure.md"), "text/markdown", days: 20),
                file("f-brand", String(localized: "Tone of the shop.md"), "text/markdown", days: 18),
                file("f-contacts", "contacts.csv", "text/csv", days: 6),
            ],
            repositories: [DemoProjects.repository("lumen-shop", "/Users/alex/Projects/lumen-shop", "MacBook Pro")], createdAt: ago(40), updatedAt: ago(6)),
        NuoProject(
            id: recipes, name: String(localized: "Recipe site"),
            instructions: String(localized: "A personal site, with no tracker and no advertising. Every recipe is for four people."),
            files: [], repositories: [DemoProjects.repository("p-recipes", DemoCode.folder, "nuo-server")], createdAt: ago(90), updatedAt: ago(12)),
        NuoProject(
            id: trip, name: String(localized: "Weekend in Lisbon"), instructions: String(localized: "We travel with a child of six: short walks, dinner before 8 pm."),
            files: [file("f-trip", String(localized: "Route.md"), "text/markdown", days: 30)], repositories: [], createdAt: ago(32), updatedAt: ago(30)),
    ]

    private static func repository(_ id: String, _ path: String, _ machine: String) -> NuoProjectRepository {
        NuoProjectRepository(id: id, name: path.split(separator: "/").last.map(String.init) ?? path, path: path, targetName: machine)
    }

    func all() -> [NuoProject] { projects }

    func create(name: String, instructions: String) -> NuoProject {
        let project = NuoProject(id: UUID().uuidString, name: name, instructions: instructions, files: [], repositories: [], createdAt: Date(), updatedAt: Date())
        projects.append(project)
        return project
    }

    func update(_ id: String, _ change: NuoProjectChange) async throws -> NuoProject {
        let repositories = await DemoCode.shared.all().filter { change.repositories?.contains($0.id) == true }
        if change.repositories != nil {
            for index in projects.indices { projects[index].repositories.removeAll { known in repositories.contains { $0.id == known.id } } }
        }
        return try mutate(id) { project in
            if let name = change.name { project.name = name }
            if let instructions = change.instructions { project.instructions = instructions }
            if change.repositories != nil {
                project.repositories = repositories.map { NuoProjectRepository(id: $0.id, name: $0.name, path: $0.path, targetName: $0.targetName) }
            }
        }
    }

    func delete(_ id: String) { projects.removeAll { $0.id == id } }

    func add(_ data: Data, name: String, mime: String, to id: String) throws -> NuoProject {
        let file = NuoProjectFile(id: UUID().uuidString, name: name, mime: mime, size: data.count, createdAt: Date())
        contents[file.id] = data
        return try mutate(id) { $0.files.append(file) }
    }

    func content(_ file: String) throws -> Data {
        guard let data = contents[file] else { throw NuoError.notFound }
        return data
    }

    func remove(_ file: String, from id: String) throws -> NuoProject { try mutate(id) { $0.files.removeAll { $0.id == file } } }

    private func mutate(_ id: String, _ change: (inout NuoProject) -> Void) throws -> NuoProject {
        guard let index = projects.firstIndex(where: { $0.id == id }) else { throw NuoError.notFound }
        change(&projects[index])
        projects[index].updatedAt = Date()
        return projects[index]
    }
}

extension DemoBackend: NuoProjectsAPI {
    func nuoProjects() async throws -> [NuoProject] { await DemoProjects.shared.all() }
    func createNuoProject(name: String, instructions: String) async throws -> NuoProject { await DemoProjects.shared.create(name: name, instructions: instructions) }
    func updateNuoProject(id: String, _ change: NuoProjectChange) async throws -> NuoProject { try await DemoProjects.shared.update(id, change) }

    func deleteNuoProject(id: String) async throws {
        await DemoProjects.shared.delete(id)
        leaveProject(id)
    }

    func addProjectFile(project: String, file: URL, name: String, contentType: String, progress: @escaping FileProgress) async throws -> NuoProject {
        try await DemoProjects.shared.add(Data(contentsOf: file, options: .mappedIfSafe), name: name, mime: contentType, to: project)
    }

    func projectFile(project: String, file: NuoProjectFile, to: URL, progress: @escaping FileProgress) async throws {
        try await DemoProjects.shared.content(file.id).write(to: to)
    }

    func deleteProjectFile(project: String, file: String) async throws -> NuoProject { try await DemoProjects.shared.remove(file, from: project) }
}
