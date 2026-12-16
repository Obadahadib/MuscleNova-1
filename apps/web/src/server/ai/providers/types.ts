import type { Coach, CoachMessageMeta } from "../../db/schema";
import type { MemberContext } from "../prompt";
import type { Knowledge } from "../retrieval";

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type ProviderRequest = {
  coach: Coach;
  model: string;
  system: string;
  /** The question together with profile and library context, ready to send to a model. */
  contextualQuestion: string;
  question: string;
  history: ChatTurn[];
  knowledge: Knowledge;
  member: MemberContext;
  maxOutputTokens: number;
};

export type ProviderReply = { text: string; model: string; inputTokens: number; outputTokens: number; meta?: CoachMessageMeta };

/** A failure the platform knows how to record and explain. Never contains a key. */
export class ProviderError extends Error {
  constructor(
    public code: "auth" | "rate_limit" | "bad_request" | "connection" | "refusal" | "empty" | "api",
    message: string,
    /** Set when the provider answered (and billed) before the reply was rejected. */
    public usage?: { model: string; inputTokens: number; outputTokens: number },
  ) {
    super(message);
  }
}

export interface CoachProvider {
  id: string;
  generate(request: ProviderRequest): Promise<ProviderReply>;
}
