/**
 * The starter research library.
 *
 * Titles, authors, journals, years, PubMed IDs and open-access links are NOT written here:
 * they are read from bibliography.json, which was generated from the Crossref and PubMed
 * records for each DOI (checked 16 December 2026). This file holds only MuscleNova's own
 * description of each paper, written from its published abstract. Every number below
 * appears in that abstract. Nothing here is copied text.
 *
 * To add a study: look the DOI up at Crossref and PubMed, add the record to
 * bibliography.json, then describe it here from the abstract or full text.
 */
import type { ResearchCategory, ResearchType } from "@/lib/research";
import type { CategorySlug } from "@/server/library/taxonomy";

export type SeedArticle = {
  slug: string;
  doi: string;
  researchType: ResearchType;
  summary: string;
  keyFindings: string[];
  limitations: string[];
  practicalImplications: string[];
  categories: ResearchCategory[];
  tags: string[];
  /** Only set where the study measured or concerned particular muscle groups. */
  muscleCategories?: CategorySlug[];
  /** Exercises the abstract names. */
  exercises?: string[];
  /** Organisation named as author where the publication lists no individuals. */
  corporateAuthor?: string;
};

export const seedArticles: SeedArticle[] = [
  {
    slug: "weekly-training-volume-and-muscle-growth",
    doi: "10.1080/02640414.2016.1210197",
    researchType: "meta_analysis",
    summary:
      "This review pooled 15 studies (34 treatment groups) to ask whether doing more weekly sets for a muscle leads to more growth. It found a graded relationship: more weekly sets were associated with larger gains in muscle size.",
    keyFindings: [
      "Treated as a continuous measure, weekly set number had a significant effect on muscle growth (P = 0.002).",
      "Each additional weekly set was associated with a 0.37% larger percentage gain.",
      "Within studies, the higher-volume groups gained 3.9% more than the lower-volume groups.",
      "Comparing fewer than 5, 5 to 9 and 10 or more weekly sets per muscle showed only a trend (P = 0.074), not a significant difference.",
    ],
    limitations: [
      "Only 15 studies qualified, so the estimates rest on a small body of work.",
      "The three-level comparison did not reach statistical significance, so the review cannot say where returns start to level off.",
      "The abstract does not identify an upper limit beyond which more volume stops helping.",
    ],
    practicalImplications: [
      "If growth has stalled and recovery is good, adding sets for a muscle across the week is a reasonable first change.",
      "Increase volume gradually; this review shows a trend across groups, not an ideal number for any one person.",
    ],
    categories: ["hypertrophy", "training-volume", "resistance-training"],
    tags: ["sets", "dose-response", "volume"],
  },
  {
    slug: "training-frequency-and-muscle-growth",
    doi: "10.1007/s40279-016-0543-8",
    researchType: "meta_analysis",
    summary:
      "Ten studies that directly compared different weekly training frequencies were pooled to see how often a muscle group should be trained for growth. With total volume equal, training a muscle twice a week produced more growth than once a week.",
    keyFindings: [
      "Higher frequency was associated with a larger hypertrophy effect size than lower frequency (0.49 versus 0.30; P = 0.002).",
      "On a volume-equated basis, training muscle groups twice a week promoted better hypertrophic outcomes than once a week.",
      "Whether three times a week is better than twice could not be determined.",
    ],
    limitations: [
      "Only ten studies met the inclusion criteria.",
      "The studies compared training a muscle one to three days a week; higher frequencies are not covered.",
      "There were too few studies to analyse session frequency when frequency per muscle group was matched.",
    ],
    practicalImplications: [
      "Arrange the week so each major muscle group is trained at least twice, for example with an upper/lower or full-body split.",
      "There is no clear evidence here that a third weekly session per muscle adds more growth.",
    ],
    categories: ["hypertrophy", "training-frequency", "resistance-training"],
    tags: ["frequency", "training split"],
  },
  {
    slug: "low-load-versus-high-load-training",
    doi: "10.1519/JSC.0000000000002200",
    researchType: "meta_analysis",
    summary:
      "This meta-analysis of 21 studies compared training with lighter loads (60% of one-repetition maximum or less) against heavier loads (above 60%), with every set taken to momentary muscular failure. Muscle growth was similar, while maximal strength improved more with heavy loads.",
    keyFindings: [
      "Gains in one-repetition-maximum strength were significantly greater with high-load training.",
      "Isometric strength gains did not differ significantly between light and heavy loads.",
      "Changes in measures of muscle hypertrophy were similar between the two conditions.",
    ],
    limitations: [
      "Every included programme took all sets to momentary failure, so the findings may not apply to light-load training stopped well short of failure.",
      "Studies lasted a minimum of six weeks; the abstract does not describe long-term outcomes.",
    ],
    practicalImplications: [
      "For muscle size, a wide range of loads can work provided sets are taken close to failure.",
      "If maximal strength is the goal, include heavy loading.",
      "Lighter loads are a reasonable option when heavy loading is impractical, for example with limited equipment.",
    ],
    categories: ["hypertrophy", "strength", "resistance-training"],
    tags: ["load", "repetitions", "training to failure"],
  },
  {
    slug: "protein-supplementation-and-resistance-training-gains",
    doi: "10.1136/bjsports-2017-097608",
    researchType: "meta_analysis",
    summary:
      "Pooling 49 randomised controlled trials with 1,863 participants, this analysis asked whether adding protein to the diet increases the muscle and strength gained from resistance training lasting at least six weeks. It did, modestly, and the benefit levelled off at a total intake of about 1.6 g of protein per kg of body weight per day.",
    keyFindings: [
      "Protein supplementation increased gains in one-repetition-maximum strength by 2.49 kg and in fat-free mass by 0.30 kg on average.",
      "The effect on fat-free mass became smaller with increasing age and was larger in resistance-trained people.",
      "Total protein intakes above about 1.62 g/kg/day produced no further gains in fat-free mass.",
    ],
    limitations: [
      "The average added gain in fat-free mass was 0.30 kg, so the effect of supplementation is modest.",
      "The intake at which benefit levels off is a statistical estimate across studies, not a threshold measured in individuals.",
      "Participants were healthy adults; the findings do not address people with medical conditions.",
    ],
    practicalImplications: [
      "Aim for a total daily protein intake of around 1.6 g per kg of body weight when training for muscle.",
      "If you already eat that much, extra protein supplements are unlikely to add more fat-free mass.",
      "Protein from ordinary food counts toward the total; a supplement is a convenience, not a requirement.",
    ],
    categories: ["protein", "nutrition", "hypertrophy", "supplements"],
    tags: ["protein intake", "fat-free mass", "strength"],
  },
  {
    slug: "issn-position-stand-creatine",
    doi: "10.1186/s12970-017-0173-z",
    researchType: "position_stand",
    summary:
      "The International Society of Sports Nutrition reviews the evidence on creatine supplementation in exercise, sport and medicine. It concludes that creatine raises muscle creatine stores, can improve high-intensity exercise performance and training adaptations, and is safe and well tolerated in healthy people.",
    keyFindings: [
      "Studies have consistently shown that creatine supplementation increases creatine concentrations in muscle.",
      "This may help explain observed improvements in high-intensity exercise performance, leading to greater training adaptations.",
      "Short- and long-term supplementation (up to 30 g a day for 5 years) is described as safe and well tolerated in healthy individuals and several patient groups.",
      "Possible roles in recovery, injury prevention and a range of clinical conditions are discussed as areas of research.",
    ],
    limitations: [
      "A position stand is an expert panel's reading of the literature, not a new experiment.",
      "Several of the clinical uses it mentions are described as potential benefits and are not established treatments.",
      "The safety statement concerns healthy people and the patient groups studied; it is not individual medical advice.",
    ],
    practicalImplications: [
      "Creatine is one of the better-supported supplements for high-intensity training, though it is not necessary for progress.",
      "Anyone with a medical condition, or who takes medication, should speak to a doctor before using it.",
    ],
    categories: ["supplements", "nutrition", "sports-science"],
    tags: ["creatine", "position stand", "safety"],
  },
  {
    slug: "issn-position-stand-protein-and-exercise",
    doi: "10.1186/s12970-017-0177-8",
    researchType: "position_stand",
    summary:
      "The International Society of Sports Nutrition sets out its position on protein intake for healthy, exercising people. For most, 1.4 to 2.0 g of protein per kg of body weight per day is sufficient to build and maintain muscle, and whole foods can supply it.",
    keyFindings: [
      "Resistance exercise and protein intake both stimulate muscle protein synthesis, and work together when protein is eaten before or after training.",
      "A daily intake of 1.4 to 2.0 g/kg is described as sufficient for most exercising individuals.",
      "Higher intakes (2.3 to 3.1 g/kg/day) may be needed to retain lean mass in resistance-trained people during a calorie deficit.",
      "A general per-meal recommendation is 0.25 g of high-quality protein per kg of body weight, or 20 to 40 g, ideally spread every 3 to 4 hours.",
      "Physically active people can meet their protein needs from whole foods; supplements are described as a practical way to ensure adequate intake.",
    ],
    limitations: [
      "A position stand is a society's reasoned judgement, not new data.",
      "The stand itself calls the recommendations on optimal protein per serving mixed, and dependent on age and recent training.",
      "The suggestion that very high intakes (above 3.0 g/kg/day) may improve body composition is described as novel evidence, so it is preliminary.",
      "The recommendations are for healthy people and do not cover kidney disease or other medical conditions.",
    ],
    practicalImplications: [
      "Set a daily protein target in the 1.4 to 2.0 g/kg range and spread it over the day's meals.",
      "The stand treats timing around the workout as a matter of individual tolerance, since benefits come from protein before or after training.",
      "Build the target from ordinary foods first.",
    ],
    categories: ["protein", "nutrition", "supplements"],
    tags: ["protein intake", "position stand", "meal distribution"],
  },
  {
    slug: "mechanisms-of-muscle-hypertrophy",
    doi: "10.1519/JSC.0b013e3181e840f3",
    researchType: "narrative_review",
    summary:
      "A review of how resistance training makes muscle grow. It describes three factors that can each play a role, namely mechanical tension, muscle damage and metabolic stress, and discusses what they imply for programme design.",
    keyFindings: [
      "Many factors mediate muscle growth; mechanical tension, muscle damage and metabolic stress can all play a role.",
      "Bodybuilders typically use moderate loads with fairly short rests, and powerlifters heavy loads with long rests, yet both groups display impressive muscularity.",
      "At the time of writing, research was lacking on the best approach for maximising growth.",
    ],
    limitations: [
      "A narrative review reflects one author's selection and reading of the literature.",
      "It was published in 2010; later studies in this library test several of its ideas directly.",
      "It proposes mechanisms; it does not measure the outcome of a training programme.",
    ],
    practicalImplications: [
      "Useful background for understanding why programmes vary load, rest and volume.",
      "For decisions about your own programme, give more weight to the later meta-analyses on volume, frequency and load.",
    ],
    categories: ["hypertrophy", "exercise-physiology", "resistance-training"],
    tags: ["mechanical tension", "metabolic stress", "mechanisms"],
  },
  {
    slug: "rest-intervals-and-muscle-growth",
    doi: "10.1080/17461391.2017.1340524",
    researchType: "systematic_review",
    summary:
      "A systematic review of six studies comparing short rests between sets (60 seconds or less) with longer rests (more than 60 seconds) for muscle growth. Both can work; newer findings in trained participants suggest a possible advantage for longer rests.",
    keyFindings: [
      "Both short and long rest intervals may be useful for gaining muscle.",
      "Findings in trained participants, using sensitive measures of muscle size, suggest a possible advantage for long rest intervals.",
      "The authors call for more research before the two approaches can be clearly separated.",
    ],
    limitations: [
      "Only six studies met the inclusion criteria.",
      "The authors describe the existing findings as equivocal and note how few studies share a similar design.",
      "No pooled statistical estimate is reported in the abstract.",
    ],
    practicalImplications: [
      "There is no need to rush between sets in the hope of extra growth.",
      "On heavy compound lifts, resting longer than a minute is a reasonable default.",
      "Shorter rests remain an option when time is limited.",
    ],
    categories: ["hypertrophy", "resistance-training", "recovery"],
    tags: ["rest intervals", "programme design"],
  },
  {
    slug: "weekly-set-volume-and-strength-gain",
    doi: "10.1007/s40279-017-0762-7",
    researchType: "meta_analysis",
    summary:
      "This meta-analysis of nine studies (61 treatment groups) compared low, medium and high numbers of weekly sets per exercise for strength gain. More weekly sets produced somewhat greater strength gains, though the differences were small.",
    keyFindings: [
      "Strength gains were greater with high than with low weekly sets (mean effect size difference 0.18; P = 0.003).",
      "Medium weekly sets produced marginally greater gains than low weekly sets (effect size difference 0.15; P = 0.04).",
      "The pattern held for both multi-joint and isolation exercises.",
      "Low weekly sets still showed a pre- to post-training strength improvement (mean effect size 0.82).",
    ],
    limitations: [
      "Only nine studies met the restrictive inclusion criteria.",
      "The differences between set volumes are small in size.",
      "The abstract's conclusions refer mainly to novice and intermediate male trainees; other groups are less well covered.",
    ],
    practicalImplications: [
      "A few weekly sets per exercise can still build strength, which helps when time is short.",
      "Adding sets can bring a further, smaller improvement in strength.",
    ],
    categories: ["strength", "training-volume", "resistance-training"],
    tags: ["sets", "dose-response", "strength"],
  },
  {
    slug: "range-of-motion-and-muscle-development",
    doi: "10.1177/2050312120901559",
    researchType: "systematic_review",
    summary:
      "A systematic review of six studies (135 participants) comparing full and partial range of motion for muscle growth. For the lower body, full range of motion was beneficial; for the upper body the evidence was limited and conflicting.",
    keyFindings: [
      "Training through a full range of motion conferred beneficial effects on lower-body muscle growth compared with a partial range.",
      "Research on the upper limbs is limited and conflicting, so strong conclusions could not be drawn.",
      "No study had examined how range of motion affects growth of the trunk muscles.",
      "Some evidence suggests the response may differ from muscle to muscle.",
    ],
    limitations: [
      "Only six studies qualified: four on the lower limbs and two on the upper limbs.",
      "Of the 135 participants, 127 were men and 8 were women.",
      "The idea that the response is muscle-specific is described as a hypothesis needing further study.",
    ],
    practicalImplications: [
      "Use a full, controlled range of motion as the default for leg training.",
      "For upper-body exercises a full range is still a sensible default, but the evidence is less certain.",
      "Work within a range you can control without pain; if a movement hurts, see a qualified healthcare professional.",
    ],
    categories: ["exercise-technique", "hypertrophy", "biomechanics"],
    tags: ["range of motion", "partial repetitions", "technique"],
    muscleCategories: ["legs", "arms"],
  },
  {
    slug: "caffeine-and-exercise-performance-umbrella-review",
    doi: "10.1136/bjsports-2018-100278",
    researchType: "systematic_review",
    summary:
      "An umbrella review, which is a review of reviews, covering 11 reviews that contained 21 meta-analyses on caffeine and exercise performance. Caffeine improved performance across a broad range of tasks, with evidence of moderate quality for muscle strength, muscle endurance, anaerobic power and aerobic endurance.",
    keyFindings: [
      "In the meta-analyses, caffeine improved aerobic endurance, muscle strength, muscle endurance, power, jumping performance and exercise speed.",
      "The size of the effect seems generally greater for aerobic than for anaerobic exercise.",
      "All included reviews were of moderate or high methodological quality.",
      "Not every analysis gave a definite direction of effect once the 95% prediction interval was considered.",
    ],
    limitations: [
      "Most of the underlying studies were conducted in young men; the authors call for more research in women and in middle-aged and older adults.",
      "For some outcomes the quality of evidence was rated low or very low.",
      "The abstract does not address doses, side effects or individual tolerance.",
    ],
    practicalImplications: [
      "Caffeine before training may give a performance benefit.",
      "This review does not tell you how much to take; tolerance differs between people.",
      "People who are pregnant, have a heart condition or high blood pressure, or take medication should check with a doctor first.",
    ],
    categories: ["supplements", "sports-science", "nutrition"],
    tags: ["caffeine", "performance", "umbrella review"],
  },
  {
    slug: "natural-bodybuilding-contest-preparation-nutrition",
    doi: "10.1186/1550-2783-11-20",
    researchType: "narrative_review",
    summary:
      "A review of the scientific literature relevant to nutrition and supplementation for natural bodybuilders preparing for competition, ending in practical recommendations on rate of weight loss, protein, meal frequency and supplements. It also warns about dehydration practices and the risk of eating and body-image disorders.",
    keyFindings: [
      "Calorie intake should produce a body-weight loss of approximately 0.5 to 1% per week to maximise muscle retention.",
      "Most, but not all, bodybuilders are expected to respond best to 2.3 to 3.1 g of protein per kg of lean body mass per day, with 15 to 30% of calories from fat.",
      "Changes in nutrient timing and meal frequency appear to have little effect on fat loss or lean mass retention.",
      "Among popular supplements, creatine monohydrate, caffeine and beta-alanine appear to have beneficial effects relevant to contest preparation.",
      "Dehydration and electrolyte manipulation before competition can be dangerous and may not improve appearance.",
    ],
    limitations: [
      "A narrative review: the authors chose which studies to discuss.",
      "The authors note that evidence-based recommendations for the sport were lacking, so much is drawn from related research.",
      "Carbohydrate loading before competition is described as understudied.",
      "The recommendations are aimed at competitors in contest preparation, not at general training.",
    ],
    practicalImplications: [
      "When cutting, lose weight slowly and keep protein high to protect muscle.",
      "Do not use dehydration or electrolyte manipulation to change your appearance.",
      "Dieting to very low body fat carries a risk of eating and body-image problems; the authors say competitors should have access to appropriate mental health professionals.",
    ],
    categories: ["nutrition", "protein", "supplements"],
    tags: ["fat loss", "contest preparation", "bodybuilding"],
  },
  {
    slug: "post-exercise-recovery-techniques",
    doi: "10.3389/fphys.2018.00403",
    researchType: "meta_analysis",
    summary:
      "A meta-analysis of 99 studies on recovery techniques used after exercise, measuring delayed-onset muscle soreness, perceived fatigue, and blood markers of muscle damage and inflammation. Massage appeared to be the most effective method for reducing soreness and perceived fatigue.",
    keyFindings: [
      "Active recovery, massage, compression garments, water immersion, contrast water therapy and cryotherapy each reduced muscle soreness, by a small to large amount.",
      "Massage was the most effective technique for soreness and perceived fatigue.",
      "Perceived fatigue was also managed effectively with compression garments and water immersion.",
      "Massage and cold exposure were the most effective for reducing markers of inflammation.",
    ],
    limitations: [
      "The outcomes are soreness, perceived fatigue and blood markers; the abstract does not report effects on later performance or on long-term training gains.",
      "The analysis combined randomised trials, crossover trials and repeated-measure studies of differing design.",
      "Soreness and fatigue are self-reported, and techniques such as massage cannot easily be hidden from the person receiving them.",
    ],
    practicalImplications: [
      "If soreness bothers you, massage, light active recovery or compression garments are reasonable options.",
      "These methods ease how you feel; this study does not show that they build more muscle or strength.",
      "Pain that is sharp, one-sided or does not settle is not ordinary soreness: see a qualified healthcare professional.",
    ],
    categories: ["recovery", "sports-science", "exercise-physiology"],
    tags: ["muscle soreness", "massage", "cold water immersion"],
  },
  {
    slug: "training-volume-trial-in-trained-men",
    doi: "10.1249/MSS.0000000000001764",
    researchType: "rct",
    summary:
      "Thirty-four resistance-trained men were randomly assigned to perform one, three or five sets per exercise, three times a week for eight weeks. Strength and endurance improved similarly in all groups, while muscle growth was greater with higher volumes.",
    keyFindings: [
      "Squat and bench press strength and upper-body muscle endurance increased in all three groups, with no significant differences between them.",
      "Muscle size increased in most measured sites in all groups, with significantly greater increases in the higher-volume groups for the elbow flexors, mid-thigh and lateral thigh.",
      "The low-volume group trained in three sessions of about 13 minutes a week.",
    ],
    limitations: [
      "A small trial: 11 or 12 men in each group.",
      "It lasted eight weeks, so longer-term effects are unknown.",
      "All participants were healthy, resistance-trained men.",
      "The greater growth with higher volume was not found at every measured site.",
    ],
    practicalImplications: [
      "Short, low-volume sessions can build strength when time is limited.",
      "If muscle size is the main goal, more sets per session are likely to help, provided you recover well.",
    ],
    categories: ["training-volume", "hypertrophy", "strength", "resistance-training"],
    tags: ["sets", "trained lifters", "time-efficient training"],
    muscleCategories: ["arms", "legs"],
    exercises: ["barbell-back-squat", "barbell-bench-press"],
  },
  {
    slug: "exercise-load-and-hypertrophy-in-young-men",
    doi: "10.1152/japplphysiol.00307.2012",
    researchType: "rct",
    summary:
      "Eighteen young men trained each leg under a different, randomly assigned condition for ten weeks: 30% of maximum for three sets, 80% for one set, or 80% for three sets. Muscle volume, measured by magnetic resonance imaging, increased with no significant difference between conditions.",
    keyFindings: [
      "Muscle volume increased by 6.8% (30%, three sets), 3.2% (80%, one set) and 7.2% (80%, three sets); the difference between conditions was not significant (P = 0.18).",
      "Isotonic maximal strength gains were greater in both 80% conditions than in the 30% condition.",
      "Isometric strength gains did not differ between conditions.",
      "A lower load lifted to failure resulted in similar hypertrophy to a heavy load lifted to failure.",
    ],
    limitations: [
      "A small study of 18 young men.",
      "Each leg followed a different programme, so the comparison is between legs, not between separate groups of people.",
      "Ten weeks of leg training only; other muscles and longer periods were not tested.",
      "With so few participants, a real difference between conditions may have gone undetected.",
    ],
    practicalImplications: [
      "Light loads taken to failure can build muscle comparably to heavy loads.",
      "Heavy loads remain the better choice for maximal strength.",
    ],
    categories: ["hypertrophy", "strength", "exercise-physiology", "resistance-training"],
    tags: ["load", "training to failure", "MRI"],
    muscleCategories: ["legs"],
  },
  {
    slug: "acsm-progression-models-in-resistance-training",
    doi: "10.1249/MSS.0b013e3181915670",
    researchType: "position_stand",
    corporateAuthor: "American College of Sports Medicine",
    summary:
      "The American College of Sports Medicine's position stand on how healthy adults should progress resistance training. It gives recommendations on loads, repetitions, rest, frequency and exercise order for strength, hypertrophy, power and local muscular endurance at novice, intermediate and advanced levels.",
    keyFindings: [
      "For novices, loads corresponding to 8 to 12 repetition maximum are recommended.",
      "Recommended frequency is 2 to 3 days a week for novices, 3 to 4 for intermediates and 4 to 5 for advanced trainees.",
      "A 2 to 10% load increase is recommended once the current load can be performed for one to two repetitions over the target.",
      "For hypertrophy, loads of 1 to 12 repetition maximum used in a periodised way, with emphasis on 6 to 12, are recommended, along with higher-volume, multiple-set programmes.",
      "Exercise order: large muscle groups before small, and multiple-joint before single-joint exercises.",
    ],
    limitations: [
      "A position stand gives recommendations from an expert body; it is not new data.",
      "Published in 2009. Later studies in this library question some specifics, for example whether a particular loading zone is needed for muscle growth.",
      "The stand itself says its recommendations should be applied in context, depending on the individual's goals, physical capacity and training status.",
    ],
    practicalImplications: [
      "A sound starting framework: beginners train two to three days a week with loads they can lift 8 to 12 times.",
      "Add load in small steps once you can exceed your repetition target.",
      "Put large, multi-joint lifts early in the session.",
    ],
    categories: ["resistance-training", "strength", "hypertrophy", "sports-science"],
    tags: ["progressive overload", "position stand", "programme design"],
  },
  {
    slug: "training-frequency-and-strength-gains",
    doi: "10.1007/s40279-018-0872-x",
    researchType: "meta_analysis",
    summary:
      "A meta-analysis of 22 studies comparing strength gains across different weekly training frequencies. Higher frequencies produced greater strength gains overall, but not when total training volume was equal, which suggests that volume drives the effect.",
    keyFindings: [
      "Effect sizes for strength rose from 0.74 to 0.82, 0.93 and 1.08 for training 1, 2, 3 and 4 or more times a week (P = 0.003).",
      "In volume-equated studies, frequency had no significant effect on strength gains (P = 0.421).",
      "Frequency had a significant effect on multi-joint, but not single-joint, strength test results.",
    ],
    limitations: [
      "Most included studies were performed in untrained participants; the authors ask for more evidence in resistance-trained people.",
      "Four studies were rated of good methodological quality and the rest moderate.",
      "It remains unclear whether frequency on its own affects strength gain.",
    ],
    practicalImplications: [
      "Extra sessions are useful mainly as a way to fit in more total work.",
      "If your weekly volume is fixed, spread it across the week in whatever way suits your schedule.",
    ],
    categories: ["strength", "training-frequency", "resistance-training"],
    tags: ["frequency", "volume", "strength"],
  },
  {
    slug: "issn-position-stand-beta-alanine",
    doi: "10.1186/s12970-015-0090-y",
    researchType: "position_stand",
    summary:
      "The International Society of Sports Nutrition's position on beta-alanine. Daily supplementation raises muscle carnosine, which buffers acidity inside muscle, and has been shown to improve exercise performance, most clearly in efforts lasting one to four minutes.",
    keyFindings: [
      "Four weeks of beta-alanine (4 to 6 g daily) significantly increases muscle carnosine concentrations.",
      "Daily supplementation with 4 to 6 g for at least 2 to 4 weeks has been shown to improve exercise performance, with more pronounced effects in tasks lasting 1 to 4 minutes.",
      "It currently appears to be safe in healthy populations at recommended doses.",
      "The only reported side effect is tingling of the skin (paraesthesia), which can be reduced with divided lower doses (1.6 g) or a sustained-release formula.",
    ],
    limitations: [
      "A position stand is an expert panel's judgement, not new data.",
      "The stand says more research is needed on beta-alanine's effects on strength and on endurance performance beyond 25 minutes.",
      "Some reported benefits, such as tactical performance, are described as preliminary.",
    ],
    practicalImplications: [
      "Beta-alanine is most relevant to hard efforts of one to four minutes; its effect on strength is not established.",
      "It needs to be taken daily for weeks, not just before a session.",
      "Tingling of the skin is the reported side effect. Anyone with a medical condition should check with a doctor first.",
    ],
    categories: ["supplements", "sports-science", "nutrition"],
    tags: ["beta-alanine", "carnosine", "position stand"],
  },
  {
    slug: "protein-timing-and-muscle-gains",
    doi: "10.1186/1550-2783-10-53",
    researchType: "meta_analysis",
    summary:
      "A meta-analysis of randomised controlled trials (20 studies for strength, 23 for hypertrophy) asking whether eating protein close to a training session improves results. Once total protein intake and other factors were accounted for, timing made no significant difference.",
    keyFindings: [
      "A simple pooled analysis showed a small to moderate effect of protein timing on muscle growth and no significant effect on strength.",
      "In the full model controlling for covariates, there were no significant differences between timed protein and control for strength or hypertrophy.",
      "Total protein intake was the strongest predictor of the size of the hypertrophy effect.",
    ],
    limitations: [
      "The simple pooled analysis and the full model gave different answers for muscle growth, so the result depends on accounting for other factors such as total protein intake.",
      "The authors describe the findings of earlier long-term training studies on timing as decidedly mixed.",
    ],
    practicalImplications: [
      "Get your total daily protein right first.",
      "You do not need to rush a protein shake immediately after training.",
      "Eating protein around training is still a convenient way to reach your daily total.",
    ],
    categories: ["protein", "nutrition", "hypertrophy"],
    tags: ["protein timing", "anabolic window"],
  },
  {
    slug: "muscle-strengthening-activity-and-mortality",
    doi: "10.1136/bjsports-2021-105061",
    researchType: "meta_analysis",
    summary:
      "A systematic review and meta-analysis of 16 prospective cohort studies on muscle-strengthening activities and long-term health. People who did such activities had a 10 to 17% lower risk of death from any cause, cardiovascular disease, total cancer, diabetes and lung cancer. Because the underlying studies are observational, this shows an association, not proof of cause.",
    keyFindings: [
      "Muscle-strengthening activities were associated with a 10 to 17% lower risk of all-cause mortality, cardiovascular disease, total cancer, diabetes and lung cancer.",
      "The largest risk reduction for all-cause mortality, cardiovascular disease and total cancer was seen at approximately 30 to 60 minutes a week.",
      "Combining muscle-strengthening with aerobic activity was associated with lower risk of all-cause, cardiovascular and total cancer mortality.",
      "No association was found with some site-specific cancers (colon, kidney, bladder and pancreatic).",
    ],
    limitations: [
      "The included studies are observational cohorts: people who strength-train may differ in other ways that affect health.",
      "The associations were J-shaped, and the authors say the influence of higher volumes of activity is unclear.",
      "The abstract does not describe how activity was measured in each cohort.",
    ],
    practicalImplications: [
      "Regular strength training is associated with better long-term health, in addition to its effects on muscle and strength.",
      "Even modest weekly amounts were associated with benefit.",
      "Combining strength work with aerobic activity was associated with lower risk than doing neither.",
    ],
    categories: ["sports-science", "resistance-training", "exercise-physiology"],
    tags: ["health", "mortality", "cohort studies", "observational"],
  },
  {
    slug: "squat-depth-and-load-on-knee-and-spine",
    doi: "10.1007/s40279-013-0073-6",
    researchType: "narrative_review",
    summary:
      "A literature review drawing on more than 164 articles that asks whether half and quarter squats are safer for the knees and spine than deep squats. The authors conclude that concerns about deep squats harming passive tissues are unfounded, provided technique is learned properly and loads progress gradually.",
    keyFindings: [
      "From biomechanical calculations and cadaver measurements, the highest compressive forces and stresses behind the kneecap are seen at 90 degrees of knee flexion.",
      "With deeper flexion, contact between soft tissues (the wrapping effect) improves load distribution and lowers those compressive forces.",
      "Half and quarter squats, which allow comparatively heavier loads, are argued to favour degenerative changes in the knee and spinal joints in the long term.",
      "The authors conclude that deep squats do not increase the risk of injury to passive tissues.",
    ],
    limitations: [
      "A narrative literature review: the authors selected and interpreted the studies.",
      "It relies largely on biomechanical calculations and cadaver measurements; the authors note there are no realistic estimates of knee-joint forces beyond 50 degrees of flexion in the deep squat.",
      "It is not a trial tracking injuries in people who squat deep or shallow.",
      "The conclusion assumes accurate technique learned under expert supervision and progressive loading.",
    ],
    practicalImplications: [
      "For healthy lifters with sound technique, squatting deep is not something to avoid for safety reasons.",
      "Build depth and load gradually, and learn the movement properly.",
      "This review cannot tell you what is right for an existing knee or back problem. If you have pain or an injury, consult a qualified healthcare professional.",
    ],
    categories: ["biomechanics", "exercise-technique", "resistance-training"],
    tags: ["squat depth", "knee", "spine"],
    muscleCategories: ["legs"],
    exercises: ["barbell-back-squat", "goblet-squat"],
  },
  {
    slug: "training-to-failure-versus-non-failure",
    doi: "10.1016/j.jshs.2021.01.007",
    researchType: "meta_analysis",
    summary:
      "A meta-analysis of 15 studies in young adults comparing sets taken to muscular failure with sets stopped before failure. Overall there was no significant difference in strength or muscle growth.",
    keyFindings: [
      "No significant difference between failure and non-failure training for strength or for hypertrophy.",
      "Where training volume was not equated, strength gains significantly favoured non-failure training.",
      "In resistance-trained individuals, a subgroup analysis showed a significant effect favouring training to failure for hypertrophy (effect size 0.15).",
      "The authors conclude that training to failure does not seem to be required, and does not seem to be detrimental either.",
    ],
    limitations: [
      "All included studies involved young adults.",
      "The finding in trained individuals comes from a subgroup analysis and is small.",
      "The authors call for more studies in older adults and highly trained individuals.",
    ],
    practicalImplications: [
      "You do not have to take every set to failure to gain strength or size.",
      "Stopping a repetition or two short is a reasonable default, especially on heavy compound lifts where technique matters.",
      "Experienced lifters may get a small extra growth benefit from taking some sets to failure.",
    ],
    categories: ["resistance-training", "hypertrophy", "strength"],
    tags: ["training to failure", "effort", "reps in reserve"],
  },
  {
    slug: "training-load-network-meta-analysis",
    doi: "10.1249/MSS.0000000000002585",
    researchType: "meta_analysis",
    summary:
      "A systematic review and network meta-analysis of 28 studies (747 healthy adults) comparing low loads (more than 15 repetitions), moderate loads (9 to 15) and high loads (8 or fewer), all performed to volitional failure. Muscle growth did not differ by load; strength improved more with moderate and high loads.",
    keyFindings: [
      "No differences in muscle hypertrophy between low, moderate and high loads.",
      "Strength improvement was superior for both high and moderate loads compared with low loads.",
      "High load showed a larger, but statistically non-significant, strength effect compared with moderate load (P = 0.068).",
      "Untrained participants showed greater hypertrophy, and those with training experience gained more when they did more sessions.",
    ],
    limitations: [
      "Only studies in which sets were taken to volitional failure were included.",
      "Participants were healthy adults.",
      "The advantage of high over moderate load for strength was not statistically significant.",
    ],
    practicalImplications: [
      "Choose loads you can perform well and recover from; for muscle size, the repetition range matters less than effort.",
      "To maximise strength, train with moderate to heavy loads.",
    ],
    categories: ["hypertrophy", "strength", "resistance-training"],
    tags: ["load", "repetitions", "network meta-analysis"],
  },
  {
    slug: "branched-chain-amino-acids-and-muscle-protein-synthesis",
    doi: "10.1186/s12970-017-0184-9",
    researchType: "narrative_review",
    summary:
      "A brief review examining the claim that branched-chain amino acid (BCAA) supplements taken on their own stimulate muscle building in humans. The author concludes that the claim is unwarranted.",
    keyFindings: [
      "Building new muscle protein requires all the essential amino acids; when only BCAAs are supplied, the others can come only from muscle protein breakdown.",
      "A literature search found no human studies that quantified the response of muscle protein synthesis to orally ingested BCAAs alone.",
      "Two studies infusing BCAAs intravenously both found decreased muscle protein synthesis as well as breakdown.",
      "The author concludes that the claim that dietary BCAAs stimulate muscle protein synthesis or produce an anabolic response in humans is unwarranted.",
    ],
    limitations: [
      "A brief narrative review by a single author, combining a theoretical argument with the limited data available.",
      "The direct evidence consists of two intravenous infusion studies, not studies of BCAAs taken by mouth.",
      "It concerns BCAAs taken alone, not BCAAs as part of a complete protein.",
    ],
    practicalImplications: [
      "This review gives no reason to expect muscle gain from taking BCAAs on their own.",
      "Complete protein sources supply BCAAs along with the other essential amino acids.",
    ],
    categories: ["supplements", "protein", "nutrition", "exercise-physiology"],
    tags: ["BCAA", "leucine", "amino acids"],
  },
];
