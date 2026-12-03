import Foundation

/// `PATCH /api/conversation-projects/:id`: only what changes is sent.
struct NuoProjectChange: Encodable, Hashable, Sendable {
    var name: String?
    var instructions: String?
    /// The ids of its repositories, all of them.
    var repositories: [String]?
}

/// Separate from `NuoAPI` so the demo backend opts in here. `NuoProject`, as the reminders have projects of their own.
protocol NuoProjectsAPI: Sendable {
    func nuoProjects() async throws -> [NuoProject]
    func createNuoProject(name: String, instructions: String) async throws -> NuoProject
    func updateNuoProject(id: String, _ change: NuoProjectChange) async throws -> NuoProject
    func deleteNuoProject(id: String) async throws
    func addProjectFile(project: String, file: URL, name: String, contentType: String, progress: @escaping FileProgress) async throws -> NuoProject
    /// Writes it at `to`, where nothing is yet.
    func projectFile(project: String, file: NuoProjectFile, to: URL, progress: @escaping FileProgress) async throws
    func deleteProjectFile(project: String, file: String) async throws -> NuoProject
}

extension NuoClient: NuoProjectsAPI {
    func nuoProjects() async throws -> [NuoProject] { try await request("GET", "/api/conversation-projects") }

    func createNuoProject(name: String, instructions: String) async throws -> NuoProject {
        try await request("POST", "/api/conversation-projects", body: ["name": name, "instructions": instructions])
    }

    func updateNuoProject(id: String, _ change: NuoProjectChange) async throws -> NuoProject {
        try await request("PATCH", "/api/conversation-projects/\(id)", body: change)
    }

    func deleteNuoProject(id: String) async throws { try await send("DELETE", "/api/conversation-projects/\(id)") }

    func addProjectFile(project: String, file: URL, name: String, contentType: String, progress: @escaping FileProgress) async throws -> NuoProject {
        let path = "/api/conversation-projects/\(project)/files"
        let upload = UUID().uuidString.lowercased()
        do {
            let reply = try await FilePieces.send(file, progress: progress) { bytes, offset, size in
                var components = URLComponents()
                components.queryItems = [
                    URLQueryItem(name: "name", value: name), URLQueryItem(name: "upload", value: upload),
                    URLQueryItem(name: "offset", value: String(offset)), URLQueryItem(name: "size", value: String(size)),
                ]
                // Left as it is by Foundation, and read as a space by the gateway.
                let query = (components.percentEncodedQuery ?? "").replacingOccurrences(of: "+", with: "%2B")
                var request = try makeRequest("POST", "\(path)?\(query)", body: Optional<String>.none)
                request.httpBody = bytes
                request.timeoutInterval = 300
                request.setValue(contentType, forHTTPHeaderField: "Content-Type")
                return try await perform(request).0
            }
            return try NuoJSON.decoder().decode(NuoProject.self, from: reply)
        } catch {
            // In a task of its own, as this one may be cancelled: the gateway would keep what it received for a day.
            Task.detached { try? await send("DELETE", "\(path)/\(upload)") }
            throw error
        }
    }

    func projectFile(project: String, file: NuoProjectFile, to: URL, progress: @escaping FileProgress) async throws {
        try await FilePieces.receive(file.size, to: to, progress: progress) { range in
            var request = try makeRequest("GET", "/api/conversation-projects/\(project)/files/\(file.id)", body: Optional<String>.none)
            request.setValue("bytes=\(range.lowerBound)-\(range.upperBound - 1)", forHTTPHeaderField: "Range")
            request.cachePolicy = .reloadIgnoringLocalCacheData
            request.timeoutInterval = 300
            return try await perform(request).0
        }
    }

    func deleteProjectFile(project: String, file: String) async throws -> NuoProject {
        try await request("DELETE", "/api/conversation-projects/\(project)/files/\(file)")
    }
}
