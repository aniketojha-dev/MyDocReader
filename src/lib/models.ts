import type { ModelOption } from "@/types";

/** Free OpenRouter models offered in the picker. The API only accepts these ids. */
export const AVAILABLE_MODELS: ModelOption[] = [
  { id: "meta-llama/llama-3.3-70b-instruct:free", name: "Llama 3.3 70B", provider: "Meta" },
  { id: "openai/gpt-oss-120b:free", name: "GPT-OSS 120B", provider: "OpenAI" },
  { id: "openai/gpt-oss-20b:free", name: "GPT-OSS 20B", provider: "OpenAI" },
  { id: "google/gemma-4-31b-it:free", name: "Gemma 4 31B", provider: "Google" },
  { id: "nousresearch/hermes-3-llama-3.1-405b:free", name: "Hermes 3 405B", provider: "Nous Research" },
  { id: "nvidia/nemotron-3-super-120b-a12b:free", name: "Nemotron 3 Super", provider: "NVIDIA" },
];

export const DEFAULT_MODEL = AVAILABLE_MODELS[0].id;

export function isAllowedModel(id: string): boolean {
  return AVAILABLE_MODELS.some((m) => m.id === id);
}
