#if DEBUG
import Foundation

/// `-demo -demoModels 340` adds an OpenCode agent with that many models, as once connected to OpenRouter, and runs the
/// Travel bot on it, to try the model choice on a long list.
enum DemoBulkModels {
    static var count: Int? {
        let arguments = ProcessInfo.processInfo.arguments
        guard arguments.contains("-demo"), let index = arguments.firstIndex(of: "-demoModels"), index + 1 < arguments.count else { return nil }
        return Int(arguments[index + 1])
    }

    static func agent(_ count: Int) -> AgentInfo {
        let families = [("amazon", "Ergo"), ("anthropic", "Claude Sonnet"), ("deepseek", "DeepSeek"), ("google", "Gemini Flash"),
                        ("meta-llama", "Llama"), ("mistralai", "Mistral Large"), ("openai", "GPT"), ("qwen", "Qwen Coder")]
        let models = (0..<count).map { index in
            let (vendor, family) = families[index * families.count / count]
            let version = "\(1 + index / 10 % 9).\(index % 10)"
            let variant = ["", " Mini", " Thinking", " Preview"][index / 90 % 4]
            let name = "\(family) \(version)\(variant)"
            return ModelInfo(id: "openrouter/\(vendor)/" + name.lowercased().replacingOccurrences(of: " ", with: "-"),
                             name: "OpenRouter / \(name)", isDefault: index == count / 2 ? true : nil,
                             efforts: index % 3 == 0 ? ["low", "medium", "high"] : nil)
        }
        return AgentInfo(id: .opencode, name: "OpenCode", available: true, authenticated: true, models: models)
    }

    static func assign(_ agent: AgentInfo, to bots: inout [Bot]) {
        guard let index = bots.firstIndex(where: { $0.id == "voyages" }), let model = agent.models.last,
              let published = bots[index].published else { return }
        func moved(_ config: BotConfig) -> BotConfig {
            var config = config
            config.agent = agent.id
            config.model = model.id
            config.effort = model.efforts?.first
            return config
        }
        bots[index].published = BotVersion(version: published.version, config: moved(published.config), note: published.note,
                                           publishedAt: published.publishedAt)
        bots[index].draft = bots[index].draft.map(moved)
    }
}
#endif
