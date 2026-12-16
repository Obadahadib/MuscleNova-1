/**
 * Live AI providers and models the platform knows how to price.
 * Prices are US dollars per million tokens, as published by the provider in
 * November 2026. They are used only to ESTIMATE spend for the budget
 * safeguard — the provider's own billing page is the source of truth.
 */
export const LIVE_PROVIDERS = [{ id: "anthropic", label: "Anthropic (Claude)", keyEnv: "ANTHROPIC_API_KEY" }] as const;
export type LiveProviderId = (typeof LIVE_PROVIDERS)[number]["id"];
export const PROVIDER_IDS = ["demo", ...LIVE_PROVIDERS.map((p) => p.id)] as const;

export const LIVE_MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5", provider: "anthropic", inputPerMTok: 4, outputPerMTok: 20 },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", provider: "anthropic", inputPerMTok: 2, outputPerMTok: 10 },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", provider: "anthropic", inputPerMTok: 0.1, outputPerMTok: 0.5 },
] as const;
export const MODEL_IDS = LIVE_MODELS.map((m) => m.id) as string[];
export const DEFAULT_MODEL = "claude-opus-5-5";

/**
 * Estimated cost in millionths of a dollar. Cached input is counted at the
 * full input price and an unknown model at the dearest known price, so the
 * estimate errs on the high side and the budget stops early rather than late.
 */
export function estimateCostMicroUsd(model: string, inputTokens: number, outputTokens: number): number {
  const known = LIVE_MODELS.find((m) => m.id === model);
  const input = known?.inputPerMTok ?? Math.max(...LIVE_MODELS.map((m) => m.inputPerMTok));
  const output = known?.outputPerMTok ?? Math.max(...LIVE_MODELS.map((m) => m.outputPerMTok));
  return Math.ceil(inputTokens * input + outputTokens * output);
}
