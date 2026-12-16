/**
 * Live provider: Anthropic's Claude, through the official SDK.
 *
 * This code only runs when an administrator has completed every activation
 * step (see ../config.ts and docs/ai-activation). The key is read from the
 * server environment and passed explicitly, so no other credential on the
 * machine can be picked up by accident. It is never sent to the browser.
 */
import Anthropic from "@anthropic-ai/sdk";
import { type CoachProvider, ProviderError, type ProviderReply, type ProviderRequest } from "./types";

/** Models for which the API can re-run a declined request on a fallback model. */
const SERVER_FALLBACK_MODELS = ["claude-opus-5-5", "claude-sonnet-5-5"];

export const anthropicProvider: CoachProvider = {
  id: "anthropic",
  async generate(req: ProviderRequest): Promise<ProviderReply> {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) throw new ProviderError("auth", "No API key is configured on the server.");
    const client = new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 });
    const useFallback = SERVER_FALLBACK_MODELS.includes(req.model);
    try {
      const response = await client.beta.messages.create({
        model: req.model,
        max_tokens: req.maxOutputTokens,
        // Short coaching answers: low effort keeps replies quick and inexpensive.
        output_config: { effort: "low" },
        ...(useFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
        // The coach's prompt never changes between requests, so it can be cached.
        system: [{ type: "text", text: req.system, cache_control: { type: "ephemeral" } }],
        messages: [...req.history.map((t) => ({ role: t.role, content: t.content })), { role: "user" as const, content: req.contextualQuestion }],
      });
      const usage = response.usage;
      const billed = { model: response.model, inputTokens: usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0), outputTokens: usage.output_tokens };
      if (response.stop_reason === "refusal") throw new ProviderError("refusal", "The model declined to answer this question.", billed);
      const text = response.content
        .flatMap((block) => (block.type === "text" ? [block.text] : []))
        .join("\n")
        .trim();
      if (!text) throw new ProviderError("empty", `The model returned no text (stop reason: ${response.stop_reason ?? "unknown"}).`, billed);
      return { text, ...billed };
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) throw new ProviderError("auth", "The provider rejected the API key.");
      if (error instanceof Anthropic.RateLimitError) throw new ProviderError("rate_limit", "The provider's rate limit was reached.");
      if (error instanceof Anthropic.BadRequestError) throw new ProviderError("bad_request", `The provider rejected the request: ${error.message}`.slice(0, 300));
      if (error instanceof Anthropic.APIConnectionError) throw new ProviderError("connection", "Could not reach the provider.");
      if (error instanceof Anthropic.APIError) throw new ProviderError("api", `Provider error ${error.status ?? ""}`.trim());
      throw new ProviderError("api", "Unexpected error while calling the provider.");
    }
  },
};
