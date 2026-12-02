import Testing

struct ModelSearchTests {
    private let models = [
        ModelInfo(id: "openrouter/amazon/ergo-1.0", name: "OpenRouter / Ergo 1.0"),
        ModelInfo(id: "openrouter/anthropic/claude-sonnet-5.5", name: "OpenRouter / Claude Sonnet 5.5", isDefault: true),
        ModelInfo(id: "openrouter/openai/gpt-5.1", name: "OpenRouter / GPT-5.1"),
        ModelInfo(id: "openrouter/openai/gpt-4.1-2025-04-15", name: "OpenRouter / GPT-4.1"),
        ModelInfo(id: "openrouter/meta-llama/llama-3.3-70b-instruct", name: "OpenRouter / Llama 3.3 70B"),
    ]

    private func found(_ query: String) -> [String] { ModelSearch.filter(models, query: query).map(\.name) }

    @Test func findsAModelByItsNameOrItsId() {
        #expect(found("ergo") == ["OpenRouter / Ergo 1.0"])
        #expect(found("70b-instruct") == ["OpenRouter / Llama 3.3 70B"])
        #expect(found("openrouter/openai") == ["OpenRouter / GPT-5.1", "OpenRouter / GPT-4.1"])
        #expect(found("mixtral").isEmpty)
    }

    @Test func ignoresCaseAccentsAndTheOrderOfTheWords() {
        #expect(found("  SONNET claude ") == ["OpenRouter / Claude Sonnet 5.5"])
        #expect(found("érgo") == ["OpenRouter / Ergo 1.0"])
        #expect(found("llama instruct") == ["OpenRouter / Llama 3.3 70B"])
    }

    @Test func aVersionIsOneWord() {
        #expect(found("gpt-5.1") == ["OpenRouter / GPT-5.1"])
        #expect(found("gpt 5.1") == ["OpenRouter / GPT-5.1"])
    }

    @Test func noQueryKeepsTheWholeListInOrder() {
        #expect(ModelSearch.filter(models, query: "") == models)
        #expect(ModelSearch.filter(models, query: "  ") == models)
    }

    @Test func theModelInUseThenTheDefaultOneComeFirst() {
        let ids = ModelSearch.pinned(models, current: "openrouter/openai/gpt-5.1").map(\.id)
        #expect(ids == ["openrouter/openai/gpt-5.1", "openrouter/anthropic/claude-sonnet-5.5"])
        #expect(ModelSearch.pinned(models, current: nil).map(\.id) == ["openrouter/anthropic/claude-sonnet-5.5"])
    }

    @Test func theDefaultModelInUseIsShownOnce() {
        #expect(ModelSearch.pinned(models, current: "openrouter/anthropic/claude-sonnet-5.5") == [models[1]])
    }

    @Test func aModelTheAgentNoLongerListsStaysVisible() {
        let retired = "openrouter/mistralai/mistral-large-2407"
        #expect(ModelSearch.pinned([models[0]], current: retired) == [ModelInfo(id: retired, name: retired)])
    }

    @Test func onlyALongListOpensTheSearch() {
        func list(_ count: Int) -> [ModelInfo] {
            (0..<count).map { ModelInfo(id: "openrouter/qwen/qwen3-\($0)b", name: "OpenRouter / Qwen3 \($0)B") }
        }
        #expect(!ModelSearch.isLong([]))
        #expect(!ModelSearch.isLong(list(ModelSearch.menuLimit)))
        #expect(ModelSearch.isLong(list(ModelSearch.menuLimit + 1)))
        #expect(ModelSearch.isLong(list(336)))
    }
}
