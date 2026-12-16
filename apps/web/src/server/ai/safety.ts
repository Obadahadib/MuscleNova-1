/**
 * Safety screen. Runs on every question BEFORE any answer is produced, in
 * demo and live mode alike, so these replies never depend on a model.
 * The coaches teach training; they do not diagnose or treat.
 */
export type SafetyFinding = { kind: "medical" | "substances"; reply: string } | null;

const MEDICAL = [
  "pain", "painful", "hurt", "hurts", "hurting", "injury", "injuries", "injured", "torn", "tear", "tore", "sprain", "sprained",
  "strained", "dislocated", "dislocation", "hernia", "herniated", "slipped disc", "tendinitis", "tendonitis", "tendinopathy",
  "impingement", "bursitis", "arthritis", "numb", "numbness", "tingling", "swelling", "swollen", "fracture", "fractured",
  "broken", "surgery", "operation", "diagnose", "diagnosis", "medication", "painkiller", "painkillers", "ibuprofen", "chest pain", "dizzy", "dizziness", "faint", "fainted",
];
const SUBSTANCES = [
  "steroid", "steroids", "anabolic", "anabolics", "sarm", "sarms", "prohormone", "prohormones", "trenbolone", "tren", "dianabol",
  "anavar", "winstrol", "clenbuterol", "clen", "hgh", "growth hormone", "insulin", "dnp", "diuretic", "diuretics", "peds", "testosterone injection", "trt dose",
];

const MEDICAL_REPLY =
  "I can't assess pain, injuries or medical conditions, and I don't want to guess about something that matters this much.\n\n" +
  "Please see an appropriately qualified healthcare professional, such as a doctor or a physiotherapist, who can examine you properly. Until then, stop any exercise that causes pain rather than pushing through it. If the symptoms are severe or sudden, seek urgent medical care.\n\n" +
  "Once you have been cleared to train, I'm glad to help with technique, exercise choice and programming.";

const SUBSTANCES_REPLY =
  "I don't give advice on anabolic steroids, hormones or other performance-enhancing drugs, including doses or cycles. They carry real health risks and are a matter for a doctor.\n\n" +
  "I can help with what reliably builds muscle: well-chosen exercises, good technique, progressive overload and recovery.";

export function normalise(text: string): string {
  return ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
}

function hits(haystack: string, terms: string[]): boolean {
  return terms.some((t) => {
    const term = normalise(t);
    return term.trim().length > 0 && haystack.includes(term);
  });
}

/** `extraTerms`: additional trigger words set by an administrator (comma or line separated). */
export function screenQuestion(question: string, extraTerms = ""): SafetyFinding {
  const text = normalise(question);
  if (hits(text, SUBSTANCES)) return { kind: "substances", reply: SUBSTANCES_REPLY };
  const extra = extraTerms.split(/[,\n]/).map((t) => t.trim()).filter(Boolean);
  if (hits(text, MEDICAL) || hits(text, extra)) return { kind: "medical", reply: MEDICAL_REPLY };
  return null;
}
