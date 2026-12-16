import { anthropicProvider } from "./anthropic";
import { demoProvider } from "./demo";
import type { CoachProvider } from "./types";

const providers = new Map<string, CoachProvider>([
  [demoProvider.id, demoProvider],
  [anthropicProvider.id, anthropicProvider],
]);

export function getProvider(id: string): CoachProvider | undefined {
  return providers.get(id);
}

/** Test helper: swap a provider for a fake so no network call is ever made in tests. */
export function setProviderForTests(provider: CoachProvider): () => void {
  const previous = providers.get(provider.id);
  providers.set(provider.id, provider);
  return () => {
    if (previous) providers.set(provider.id, previous);
    else providers.delete(provider.id);
  };
}

export { demoProvider };
