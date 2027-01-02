import type { ModelOption } from "@/types";

/**
 * Free OpenRouter models offered in the picker. The API only accepts these ids.
 * Free models come and go: "openrouter/free" routes to whichever free model is
 * available, and the server falls back to it when a chosen model is withdrawn.
 * Check https://openrouter.ai/api/v1/models for current ":free" ids.
 */
export const AUTO_FREE_MODEL = "openrouter/free";

export const AVAILABLE_MODELS: ModelOption[] = [
  { id: AUTO_FREE_MODEL, name: "Auto (best free model)", provider: "OpenRouter" },
  { id: "google/gemma-4-31b-it:free", name: "Gemma 4 31B", provider: "Google" },
  { id: "z-ai/glm-5.3:free", name: "GLM 5.3", provider: "Z.ai" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", name: "Nemotron 3 Ultra", provider: "NVIDIA" },
];

export const DEFAULT_MODEL = AVAILABLE_MODELS[0].id;

export function isAllowedModel(id: string): boolean {
  return AVAILABLE_MODELS.some((m) => m.id === id);
}
