export const llmModels = [
    { id: "auto", name: "Auto (Recommended)", label: "Auto" },
    { id: "gemini", name: "Gemini", label: "Gemini" },
    { id: "groq", name: "Groq", label: "Groq" },
    { id: "nvidia", name: "NVIDIA (Llama 3.2)", label: "NVIDIA" },
    { id: "openrouter", name: "OpenRouter", label: "OpenRouter" },
    { id: "bedrock", name: "Bedrock", label: "Bedrock" },
] as const;

export type LLMModelId = (typeof llmModels)[number]["id"];

export const modelLabels: Record<string, string> = llmModels.reduce(
    (labels, model) => ({
        ...labels,
        [model.id]: model.label,
    }),
    {} as Record<string, string>
);

export function normalizeLLMModel(modelId: string | null | undefined): LLMModelId {
    if (llmModels.some((model) => model.id === modelId)) {
        return modelId as LLMModelId;
    }

    return "auto";
}
