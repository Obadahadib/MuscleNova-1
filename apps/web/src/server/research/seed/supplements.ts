/**
 * The supplement guide. Educational only: every statement about evidence, benefit or risk
 * is drawn from the abstracts of the library articles listed under `sources` (by DOI).
 * No dosing instructions are given beyond what those sources state, and nothing here
 * presents a supplement as necessary.
 */
import type { EvidenceLevel } from "@/lib/research";

export type SeedSupplement = {
  slug: string;
  name: string;
  whatItIs: string;
  evidence: string;
  evidenceLevel: EvidenceLevel;
  benefits: string[];
  limitations: string[];
  risks: string[];
  sources: string[];
};

export const seedSupplements: SeedSupplement[] = [
  {
    slug: "creatine",
    name: "Creatine",
    whatItIs:
      "Creatine is a compound stored in muscle, where it helps supply energy for short, intense efforts. It is also present in the diet. Supplements, most commonly creatine monohydrate, are taken to raise the amount stored in muscle.",
    evidence:
      "The International Society of Sports Nutrition's position stand states that studies have consistently shown creatine supplementation increases muscle creatine concentrations, which may help explain observed improvements in high-intensity exercise performance and greater training adaptations. A separate review of contest-preparation nutrition lists creatine monohydrate among the few popular supplements that appear to have beneficial effects.",
    evidenceLevel: "strong",
    benefits: [
      "Raises the amount of creatine stored in muscle.",
      "May improve performance in high-intensity exercise, which can lead to greater training adaptations.",
      "Possible roles in recovery and in several clinical conditions are being studied, and are not established.",
    ],
    limitations: [
      "It supports training; it does not replace it, and it is not necessary for progress.",
      "The main sources are a society position stand and a narrative review, which are expert readings of the evidence, not single definitive trials.",
      "The sources summarised here do not describe how much individual responses vary.",
    ],
    risks: [
      "The position stand describes short- and long-term use as safe and well tolerated in healthy individuals. That is a statement about the groups studied, not a guarantee for every person.",
      "If you have kidney disease or any other medical condition, are pregnant, or take medication, speak to a doctor before using creatine.",
      "Supplements are not checked the way medicines are; product quality varies.",
    ],
    sources: ["10.1186/s12970-017-0173-z", "10.1186/1550-2783-11-20"],
  },
  {
    slug: "protein-supplements",
    name: "Protein powders",
    whatItIs:
      "Protein powders, such as whey, casein or plant-protein blends, are concentrated food proteins. They are a convenient way to add protein to the diet; they do nothing that the same amount of protein from food would not.",
    evidence:
      "A meta-analysis of 49 randomised controlled trials found that protein supplementation increased the strength and fat-free mass gained from resistance training, with no further benefit once total intake passed about 1.6 g per kg of body weight per day. The International Society of Sports Nutrition considers 1.4 to 2.0 g/kg/day sufficient for most exercising people and notes that whole foods can supply it. A further meta-analysis found that the timing of protein around training made no significant difference once total intake was accounted for.",
    evidenceLevel: "strong",
    benefits: [
      "Helps you reach an adequate total daily protein intake when food alone falls short.",
      "In pooled trials, added protein increased fat-free mass gained during resistance training by 0.30 kg on average.",
      "Practical when appetite, time or calorie limits make whole-food protein difficult.",
    ],
    limitations: [
      "The benefit comes from total protein intake. If your diet already provides enough, a powder is unlikely to add anything.",
      "The average added gain in the pooled trials was modest.",
      "The effect was smaller with increasing age and larger in resistance-trained people.",
      "Drinking it immediately after training is not required.",
    ],
    risks: [
      "The recommendations in these sources are for healthy people. If you have kidney disease or another medical condition, ask a doctor what protein intake is right for you.",
      "Powders can contain milk, soy or other allergens: check the label.",
      "Supplements are not checked the way medicines are; product quality varies.",
    ],
    sources: ["10.1136/bjsports-2017-097608", "10.1186/s12970-017-0177-8", "10.1186/1550-2783-10-53"],
  },
  {
    slug: "caffeine",
    name: "Caffeine",
    whatItIs:
      "Caffeine is a stimulant found in coffee, tea and many drinks, and sold in tablets and pre-workout products. It is taken before exercise with the aim of improving performance.",
    evidence:
      "An umbrella review of 21 published meta-analyses found that caffeine improved aerobic endurance, muscle strength, muscle endurance, power, jumping performance and exercise speed. The quality of evidence was generally rated moderate, with some outcomes rated low or very low, and the effect appeared generally greater for aerobic than for anaerobic exercise.",
    evidenceLevel: "strong",
    benefits: [
      "Improves performance across a broad range of exercise tasks in pooled analyses.",
      "Effects on muscle endurance, muscle strength, anaerobic power and aerobic endurance are supported by moderate-quality evidence.",
    ],
    limitations: [
      "Most of the underlying studies were conducted in young men, so it is less certain how well the findings apply to women and to middle-aged and older adults.",
      "Not every analysis gave a definite direction of effect.",
      "The review summarised here does not establish a dose, so none is given.",
    ],
    risks: [
      "The source summarised here does not assess side effects, so this guide cannot describe them from the evidence in the library.",
      "Caffeine is a stimulant. If you are pregnant, have a heart condition, high blood pressure or an anxiety disorder, or take medication, ask a doctor before using it for training.",
      "Concentrated caffeine powders and stacked products make it easy to take far more than intended.",
    ],
    sources: ["10.1136/bjsports-2018-100278", "10.1186/1550-2783-11-20"],
  },
  {
    slug: "beta-alanine",
    name: "Beta-alanine",
    whatItIs:
      "Beta-alanine is an amino acid the body uses to make carnosine, a compound in muscle that buffers the acidity produced during hard exercise.",
    evidence:
      "The International Society of Sports Nutrition's position stand concludes that four weeks of beta-alanine (4 to 6 g daily) significantly raises muscle carnosine, and that daily use for at least two to four weeks has been shown to improve exercise performance, most clearly in efforts lasting one to four minutes. It says more research is needed on its effects on strength.",
    evidenceLevel: "moderate",
    benefits: [
      "Raises muscle carnosine when taken daily for several weeks.",
      "Has been shown to improve performance in hard efforts lasting about one to four minutes.",
    ],
    limitations: [
      "Its effect on strength is not established; the position stand calls for more research.",
      "It has to be taken daily for weeks. A single dose before training does not have this effect.",
      "The benefit is specific to certain kinds of effort, and is of limited relevance to low-repetition strength work.",
    ],
    risks: [
      "Tingling of the skin (paraesthesia) is the reported side effect. The position stand says it can be reduced with smaller divided doses or a sustained-release formula.",
      "It is described as appearing safe in healthy populations at recommended doses. If you have a medical condition or take medication, ask a doctor first.",
      "Supplements are not checked the way medicines are; product quality varies.",
    ],
    sources: ["10.1186/s12970-015-0090-y", "10.1186/1550-2783-11-20"],
  },
  {
    slug: "bcaa",
    name: "Branched-chain amino acids (BCAAs)",
    whatItIs:
      "The branched-chain amino acids are leucine, isoleucine and valine: three of the essential amino acids found in every complete dietary protein. They are sold separately as powders and drinks with the claim that they stimulate muscle building.",
    evidence:
      "A review of that claim found no human studies measuring the muscle-building response to BCAAs taken by mouth on their own, and only two studies in which they were infused intravenously, both of which found that muscle protein synthesis decreased. The author concluded that the claim that BCAAs alone produce an anabolic response in humans is unwarranted.",
    evidenceLevel: "limited",
    benefits: ["The review summarised here found no demonstrated muscle-building benefit from taking BCAAs on their own."],
    limitations: [
      "Building muscle protein needs all the essential amino acids, not only these three.",
      "Complete protein, from food or a protein powder, already supplies BCAAs.",
      "The conclusion rests on a theoretical argument and very few direct studies, so it describes missing evidence more than a proven absence of effect.",
    ],
    risks: [
      "The source summarised here does not assess safety.",
      "The main practical cost is paying for something unlikely to help if you already eat enough protein.",
      "If you have a medical condition or take medication, ask a doctor before using any amino acid supplement.",
    ],
    sources: ["10.1186/s12970-017-0184-9"],
  },
];
