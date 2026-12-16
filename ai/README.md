# AI coaches

The AI coach code lives with the web application, in [`apps/web/src/server/ai`](../apps/web/src/server/ai):

- `seed.ts` — the five coach configurations (instructions, specialties) and their knowledge notes
- `safety.ts`, `routing.ts`, `retrieval.ts`, `prompt.ts` — what happens to a question before any answer
- `providers/` — the demo answerer and the (disabled) Anthropic Claude connection
- `service.ts`, `admin.ts`, `config.ts` — conversations, limits, admin controls, activation rules

All coaches run in free demo mode. To use live AI later, follow [docs/ai-activation](../docs/ai-activation/README.md).
