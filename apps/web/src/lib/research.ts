/** Fixed vocabularies for the research library, shared by the server, forms and pages. */

export const RESEARCH_CATEGORIES = [
  "hypertrophy",
  "exercise-physiology",
  "resistance-training",
  "strength",
  "recovery",
  "training-volume",
  "training-frequency",
  "nutrition",
  "protein",
  "supplements",
  "biomechanics",
  "exercise-technique",
  "sports-science",
] as const;
export type ResearchCategory = (typeof RESEARCH_CATEGORIES)[number];

export const RESEARCH_CATEGORY_LABELS: Record<ResearchCategory, string> = {
  hypertrophy: "Muscle hypertrophy",
  "exercise-physiology": "Exercise physiology",
  "resistance-training": "Resistance training",
  strength: "Strength development",
  recovery: "Recovery",
  "training-volume": "Training volume",
  "training-frequency": "Training frequency",
  nutrition: "Nutrition",
  protein: "Protein",
  supplements: "Supplements",
  biomechanics: "Biomechanics",
  "exercise-technique": "Exercise technique",
  "sports-science": "Sports science",
};

export const RESEARCH_TYPES = ["meta_analysis", "systematic_review", "rct", "observational", "narrative_review", "position_stand", "expert_article"] as const;
export type ResearchType = (typeof RESEARCH_TYPES)[number];

/** What each kind of publication can and cannot tell a reader. Shown on every article page. */
export const RESEARCH_TYPE_INFO: Record<ResearchType, { label: string; strength: string }> = {
  meta_analysis: {
    label: "Meta-analysis",
    strength: "Pools the numbers from several studies into one estimate. Usually among the strongest forms of evidence, but only as good as the studies it combines, which often differ in participants, programmes and how results were measured.",
  },
  systematic_review: {
    label: "Systematic review",
    strength: "Searches the literature with a stated method and assesses every study that qualifies. Strong for showing what is and is not known; its conclusions depend on the quality of the studies found.",
  },
  rct: {
    label: "Randomized controlled trial",
    strength: "Assigns participants to different programmes at random, which is the best way to show cause and effect in a single study. Training trials are usually small and short, so one trial rarely settles a question.",
  },
  observational: {
    label: "Observational study",
    strength: "Follows or compares people without assigning them a programme. Useful for long-term outcomes, but it shows association, not cause: other differences between the groups may explain the result.",
  },
  narrative_review: {
    label: "Narrative review",
    strength: "An expert overview of a topic. Helpful for understanding and for ideas, but the authors choose which studies to discuss, so it reflects their reading of the evidence.",
  },
  position_stand: {
    label: "Position stand",
    strength: "A statement from a scientific society summarising the evidence and giving recommendations. Carries the weight of an expert panel, but it is a reasoned judgement, not new data.",
  },
  expert_article: {
    label: "Expert educational article",
    strength: "An explanatory article written for MuscleNova members. It is not a scientific publication; check its references for the underlying evidence.",
  },
};

export const REVIEW_STATUSES = ["ai_drafted", "expert_reviewed"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export const REVIEW_LABELS: Record<ReviewStatus, string> = {
  ai_drafted: "Summary not yet expert-reviewed",
  expert_reviewed: "Expert-reviewed summary",
};

export const EVIDENCE_LEVELS = ["strong", "moderate", "limited"] as const;
export type EvidenceLevel = (typeof EVIDENCE_LEVELS)[number];
export const EVIDENCE_LABELS: Record<EvidenceLevel, string> = { strong: "Well supported", moderate: "Some support", limited: "Weak or mixed support" };

export const doiUrl = (doi: string) => `https://doi.org/${doi}`;

/** "Smith J, Jones A and 3 others" */
export function authorLine(authors: string[], max = 3): string {
  if (authors.length === 0) return "No author listed";
  if (authors.length <= max) return authors.join(", ");
  return `${authors.slice(0, max).join(", ")} and ${authors.length - max} ${authors.length - max === 1 ? "other" : "others"}`;
}
