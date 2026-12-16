import type { ReactNode } from "react";

/**
 * Renders a coach reply. Supports only paragraphs, simple lists and **bold**;
 * everything is output as text, so a reply can never inject markup.
 */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <strong key={i} className="font-semibold text-navy">{part.slice(2, -2)}</strong> : part));
}

export function MessageText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  text.split(/\n{2,}/).forEach((block, b) => {
    const lines = block.split("\n").filter((l) => l.trim() !== "");
    let i = 0;
    while (i < lines.length) {
      const kind = /^[-•]\s+/.test(lines[i]) ? "ul" : /^\d+[.)]\s+/.test(lines[i]) ? "ol" : "p";
      const group: string[] = [];
      while (i < lines.length && (/^[-•]\s+/.test(lines[i]) ? "ul" : /^\d+[.)]\s+/.test(lines[i]) ? "ol" : "p") === kind) group.push(lines[i++]);
      const key = `${b}-${i}`;
      if (kind === "ul") out.push(<ul key={key} className="list-disc space-y-1 pl-5">{group.map((l, n) => <li key={n}>{inline(l.replace(/^[-•]\s+/, ""))}</li>)}</ul>);
      else if (kind === "ol") out.push(<ol key={key} className="list-decimal space-y-1 pl-5">{group.map((l, n) => <li key={n}>{inline(l.replace(/^\d+[.)]\s+/, ""))}</li>)}</ol>);
      else out.push(<p key={key}>{group.map((l, n) => <span key={n}>{n > 0 ? <br /> : null}{inline(l)}</span>)}</p>);
    }
  });
  return <div className="space-y-2.5 text-sm leading-relaxed">{out}</div>;
}
