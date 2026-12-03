import Foundation
import Observation

/// The owner's linked computers, shared by the settings, the browser and the terminal.
@MainActor
@Observable
final class ComputersStore {
    static let shared = ComputersStore()

    private(set) var list: [Computer] = []
    private(set) var loaded = false
    private(set) var error: String?

    func computer(_ id: String?) -> Computer? { list.first { $0.id == id } }

    func load(_ session: SessionStore) async {
        guard let api = session.api as? any NuoComputersAPI else { return }
        do {
            list = try await api.computers()
            error = nil
        } catch NuoError.notFound {
            // A gateway not yet updated, or a profile other than the owner: no computers.
            list = []
            error = nil
        } catch is CancellationError {
            return
        } catch {
            self.error = error.localizedDescription
        }
        loaded = true
    }

    func replace(_ computer: Computer) {
        guard let index = list.firstIndex(where: { $0.id == computer.id }) else { return }
        list[index] = computer
    }

    func drop(_ id: String) { list.removeAll { $0.id == id } }
}
