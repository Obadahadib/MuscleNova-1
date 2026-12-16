import { Badge } from "@/components/ui/feedback";

/** Tells the member plainly whether answers come from a live model or from prepared content. */
export function ModeBadge({ enabled, mode }: { enabled: boolean; mode: "live" | "demo" }) {
  if (!enabled) return <Badge tone="warn">Switched off</Badge>;
  return mode === "live" ? <Badge tone="success">Live AI</Badge> : <Badge tone="info">Demo mode</Badge>;
}

export function DemoNotice() {
  return (
    <>
      <strong>Demo mode.</strong> Answers here are prepared responses assembled from the MuscleNova exercise and anatomy library. They are not written by an AI model, so the coach can only answer questions that the library covers.
    </>
  );
}
