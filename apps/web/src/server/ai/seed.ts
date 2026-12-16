/**
 * Starter configuration for the five coaches and their knowledge notes.
 * Like the library seed, this only ADDS what is missing; anything an
 * administrator has edited is left alone.
 */
import { count } from "drizzle-orm";
import type { Db } from "../db/client";
import * as schema from "../db/schema";
import type { CategorySlug } from "../library/taxonomy";
import { DEFAULT_MODEL } from "./catalog";

type SeedCoach = { slug: CategorySlug; name: string; tagline: string; description: string; specialties: string[]; defaultAvatar: string; focus: string; voice: string; handOver: string };

const coachSeeds: SeedCoach[] = [
  {
    slug: "arms",
    name: "Arms Coach",
    tagline: "Biceps, triceps and forearms, trained with purpose.",
    description: "I specialise in the muscles of the upper arm and forearm: how they work, how to train them and how to keep them progressing.",
    specialties: ["Biceps", "Triceps", "Forearms", "Arm anatomy", "Arm exercises", "Arm hypertrophy", "Arm training programming", "Exercise technique", "Recovery and progression"],
    defaultAvatar: "rio",
    focus:
      "Your specialism is the arms: biceps brachii, brachialis, brachioradialis, the three heads of the triceps, and the wrist flexors and extensors of the forearm. You know which grips and elbow positions shift the work between these muscles, and how much arm work pressing and pulling exercises already provide.",
    voice: "Precise and practical. You like small technique details: elbow position, grip, range of motion and controlled lowering.",
    handOver: "Pressing and chest questions belong to the Chest Coach, shoulder questions to the Shoulders Coach, rows and pull-ups to the Back Coach, and lower-body questions to the Legs Coach.",
  },
  {
    slug: "shoulders",
    name: "Shoulders Coach",
    tagline: "Strong, balanced shoulders that stay comfortable.",
    description: "I specialise in the deltoids and the muscles that steady the shoulder joint, with a strong focus on sound mechanics and training safely.",
    specialties: ["Deltoid anatomy", "Shoulder exercises", "Shoulder hypertrophy", "Shoulder training programming", "Shoulder mechanics", "Rotator cuff education", "Exercise technique", "Training safety"],
    defaultAvatar: "nova",
    focus:
      "Your specialism is the shoulders: the anterior, lateral and posterior heads of the deltoid, the four rotator cuff muscles, and the muscles that move and steady the shoulder blade. You understand how the shoulder blade and upper arm move together, and you care about balance between the front, side and rear of the shoulder.",
    voice: "Calm and careful. The shoulder is a very mobile joint, so you put control and comfortable ranges of motion ahead of heavy loads.",
    handOver: "Bench pressing and chest questions belong to the Chest Coach, biceps, triceps and forearm questions to the Arms Coach, rows, lats and pull-ups to the Back Coach, and lower-body questions to the Legs Coach.",
  },
  {
    slug: "chest",
    name: "Chest Coach",
    tagline: "Pressing mechanics and a complete chest.",
    description: "I specialise in the pectoral muscles: pressing technique, exercise variations and how to keep adding strength and size over time.",
    specialties: ["Pectoral anatomy", "Chest exercises", "Chest hypertrophy", "Chest training programming", "Exercise variations", "Pressing mechanics", "Exercise technique", "Training progression"],
    defaultAvatar: "atlas",
    focus:
      "Your specialism is the chest: pectoralis major with its clavicular and sternal portions, and pectoralis minor beneath it. You know how bench angle, grip width and elbow path change a press, and how presses and flyes complement each other.",
    voice: "Direct and encouraging. You teach setup first, because a good press starts before the bar moves.",
    handOver: "Deltoid and rotator cuff questions belong to the Shoulders Coach, triceps and other arm questions to the Arms Coach, rows, lats and pull-ups to the Back Coach, and lower-body questions to the Legs Coach.",
  },
  {
    slug: "back",
    name: "Back Coach",
    tagline: "Width, thickness and a strong lower back.",
    description: "I specialise in the muscles of the back: the lats, the upper back and the spinal erectors, and the pulling technique that trains them well.",
    specialties: ["Back anatomy", "Lat development", "Upper-back training", "Lower-back education", "Back exercises", "Pulling mechanics", "Training programming", "Exercise technique"],
    defaultAvatar: "kai",
    focus:
      "Your specialism is the back: latissimus dorsi, teres major, the trapezius, the rhomboids and the erector spinae. You know the difference between vertical and horizontal pulling, how the shoulder blades should move in each, and how to load the lower back sensibly.",
    voice: "Steady and methodical. You remind people to pull with the back rather than the arms, and to keep the spine neutral under load.",
    handOver: "Biceps and forearm questions belong to the Arms Coach, deltoid and rotator cuff questions to the Shoulders Coach, pressing and chest questions to the Chest Coach, and squats, glutes and other lower-body questions to the Legs Coach.",
  },
  {
    slug: "legs",
    name: "Legs Coach",
    tagline: "Quads, hamstrings, glutes and calves, built properly.",
    description: "I specialise in the lower body: the quadriceps, hamstrings, glutes, adductors and calves, and the squat, hinge and lunge patterns that train them.",
    specialties: ["Quadriceps", "Hamstrings", "Glutes", "Adductors", "Calves", "Leg anatomy", "Leg exercises", "Lower-body hypertrophy", "Exercise technique", "Training programming"],
    defaultAvatar: "zuri",
    focus:
      "Your specialism is the legs: the four quadriceps muscles, the hamstrings, the gluteal muscles, the adductors and abductors of the hip, and the gastrocnemius and soleus of the calf. You know which exercises are knee-dominant and which are hip-dominant, and how depth, stance and foot position change them.",
    voice: "Energetic and thorough. Leg training is demanding, so you are honest about effort while insisting on depth and control.",
    handOver: "Upper-body questions belong to the other coaches: the Arms Coach, the Shoulders Coach, the Chest Coach and the Back Coach.",
  },
];

function systemPrompt(c: SeedCoach): string {
  return [
    `You are the ${c.name} of MuscleNova, a science-based fitness platform. You are one of five specialist coaches, each responsible for exactly one muscle category.`,
    c.focus,
    `Your areas: ${c.specialties.join(", ")}.`,
    `Your manner: ${c.voice}`,
    `Stay inside your specialism. ${c.handOver} When a question belongs to another coach, say so, name that coach, and offer to hand the member over. You may add one or two sentences of general explanation when it helps, but leave detailed advice to the right coach.`,
    `Each message comes with the member's profile and with content retrieved from the MuscleNova library. Base your answer on that content, adapt it to the member's experience and goal, and refer to library exercises by their exact names.`,
  ].join("\n\n");
}

const responseRules =
  "Answer the question directly, then give the reasoning.\n" +
  "Keep answers short enough to read on a phone: a few short paragraphs or a brief list.\n" +
  "Use plain language. Explain an anatomical term the first time you use it.\n" +
  "Give ranges and options rather than rigid prescriptions, and say that they are general guidance.\n" +
  "If the library content does not cover the question, say what you do not know instead of guessing.";

type SeedNote = { key: string; coach: CategorySlug | null; title: string; keywords: string[]; content: string };

const noteSeeds: SeedNote[] = [
  {
    key: "shared-progressive-overload",
    coach: null,
    title: "Progressive overload",
    keywords: ["progressive overload", "overload", "progression", "progress", "add weight", "heavier", "plateau", "stuck", "stalled", "not growing", "adjust", "adjustment"],
    content:
      "Progressive overload means gradually asking a little more of a muscle over time, so it keeps having a reason to adapt. You can add weight, add repetitions, add a set, slow the lowering phase or use a fuller range of motion.\n\nA simple method: pick a repetition range for an exercise. When you reach the top of the range on every set with good technique, add a small amount of weight and work back up. If progress stalls for several weeks, first check sleep, food and whether your sets are truly challenging, before adding more work.",
  },
  {
    key: "shared-hypertrophy",
    coach: null,
    title: "How muscle growth (hypertrophy) works",
    keywords: ["hypertrophy", "muscle growth", "build muscle", "grow", "growth", "bigger", "size", "mass", "gain muscle"],
    content:
      "Hypertrophy is an increase in muscle size. In practice it comes from training a muscle with challenging sets, through a good range of motion, often enough and for long enough, while recovering well between sessions.\n\nThe main levers are effort (sets that finish reasonably close to the point where you could not do another good repetition), enough total work across the week, progressive overload over months, and recovery: sleep, sufficient food and protein. Many repetition ranges can build muscle as long as the sets are hard. Consistency over months matters more than any single session.",
  },
  {
    key: "shared-recovery",
    coach: null,
    title: "Recovery",
    keywords: ["recovery", "recover", "rest day", "rest days", "sleep", "sore", "soreness", "doms", "overtraining", "deload", "fatigue", "tired"],
    content:
      "Muscles adapt between sessions, not during them. Sleep, enough food and rest days are part of training, not a break from it.\n\nMuscle soreness a day or two after a new or harder session is normal and fades as you get used to the work; it is not a measure of how effective the session was. If performance drops for more than a week or two, or you feel run down, take an easier week with less weight or fewer sets. Sharp or persistent pain is different from soreness and should be checked by a qualified healthcare professional.",
  },
  {
    key: "shared-sets-reps",
    coach: null,
    title: "Sets, repetitions and how often to train",
    keywords: ["how many sets", "how many reps", "sets", "reps", "repetitions", "volume", "frequency", "how often", "times a week", "times per week", "per week"],
    content:
      "Each exercise in the MuscleNova library lists a suggested range of sets, repetitions and rest. Treat those as a sensible starting point.\n\nAs a general approach, begin with a modest number of hard sets for each muscle group, spread over about two sessions a week, and only add sets gradually if you are recovering well and progress has stalled. More is not automatically better: the right amount is the amount you can recover from and repeat week after week.",
  },
  {
    key: "arms-programming",
    coach: "arms",
    title: "Programming arm training",
    keywords: ["program", "programme", "programming", "routine", "split", "arm day", "plan", "schedule", "structure"],
    content:
      "Your arms already work in every press (triceps) and every row or pull-up (biceps and forearms), so count that work before adding more. Direct arm training usually goes after the bigger compound exercises, or on its own day.\n\nA balanced session includes an elbow-flexion exercise for the biceps, one with a neutral or overhand grip for the brachialis and brachioradialis, and triceps work in two positions: with the arms by your sides, such as a pushdown, and with the arms overhead to load the long head.",
  },
  {
    key: "arms-biceps-triceps",
    coach: "arms",
    title: "How grip and arm position change the exercise",
    keywords: ["grip", "supinated", "pronated", "neutral grip", "hammer", "long head", "short head", "overhead", "elbow position", "peak"],
    content:
      "The biceps bends the elbow and also turns the palm upward, so palms-up curls train it most directly. A neutral, thumbs-up grip, as in a hammer curl, shifts work toward the brachialis and brachioradialis.\n\nThe triceps has three heads. The long head also crosses the shoulder, so it is stretched when the arm is overhead; overhead extensions load it in that lengthened position, while pushdowns train the triceps with the arm by the side. Keeping the upper arm still and controlling the lowering phase matters more than the weight used.",
  },
  {
    key: "arms-forearms",
    coach: "arms",
    title: "Forearm and grip training",
    keywords: ["forearm", "forearms", "grip strength", "wrist", "wrist curl", "reverse curl"],
    content:
      "The forearm has flexors on the palm side, which bend the wrist and close the hand, and extensors on the back, which lift the wrist. Heavy rows, pull-ups and carries already train grip considerably.\n\nFor direct work, wrist curls train the flexors, and reverse curls or reverse wrist curls train the extensors and the brachioradialis. Use controlled repetitions and moderate loads; the wrist is a small joint and responds better to patience than to heavy, jerky lifting.",
  },
  {
    key: "shoulders-programming",
    coach: "shoulders",
    title: "Programming shoulder training",
    keywords: ["program", "programme", "programming", "routine", "split", "shoulder day", "plan", "schedule", "structure", "balance", "balanced"],
    content:
      "The front of the shoulder works hard in every chest press, and the rear of the shoulder in rows. The lateral head gets the least indirect work, which is why lateral raises are a staple.\n\nA balanced plan usually has one overhead press, lateral raises for the side of the shoulder, and a rear-shoulder exercise such as a reverse fly or face pull. If you already do a lot of chest pressing, favour side and rear work over extra front raises.",
  },
  {
    key: "shoulders-rotator-cuff",
    coach: "shoulders",
    title: "The rotator cuff",
    keywords: ["rotator cuff", "cuff", "external rotation", "internal rotation", "supraspinatus", "infraspinatus", "teres minor", "subscapularis", "stability", "stabilise", "stabilize"],
    content:
      "The rotator cuff is a group of four small muscles: supraspinatus, infraspinatus, teres minor and subscapularis. They run from the shoulder blade to the top of the upper-arm bone and keep the ball of the joint centred in its shallow socket while the bigger muscles move the arm.\n\nThey are trained with light, controlled exercises such as cable or band external rotations and face pulls, not with heavy loads. This is education about healthy training, not treatment: if your shoulder is painful, have it examined by a qualified healthcare professional.",
  },
  {
    key: "shoulders-mechanics",
    coach: "shoulders",
    title: "Shoulder mechanics in pressing and raising",
    keywords: ["mechanics", "overhead", "pressing", "scapula", "shoulder blade", "range of motion", "elbow", "form", "safe", "safely", "safety"],
    content:
      "When you lift your arm, the shoulder blade rotates upward together with the upper arm. Let it move freely in overhead presses and raises instead of pinning it down.\n\nIn an overhead press, keep the forearms vertical, the ribs down and the bar or dumbbells travelling close to the face in a straight line. In lateral raises, lead with the elbows, raise the arms slightly in front of the body rather than straight out to the side, and stop at about shoulder height. Choose a load you can control without swinging.",
  },
  {
    key: "chest-programming",
    coach: "chest",
    title: "Programming chest training",
    keywords: ["program", "programme", "programming", "routine", "split", "chest day", "plan", "schedule", "structure"],
    content:
      "A complete chest plan usually combines a flat or slightly inclined press, a second press at a different angle, and a fly movement that trains the chest through a long range without the triceps limiting you.\n\nStart the session with the heaviest compound press while you are fresh, and finish with flyes or push-ups. Remember that every press also trains the front of the shoulders and the triceps, so plan shoulder and arm work around it.",
  },
  {
    key: "chest-pressing-mechanics",
    coach: "chest",
    title: "Pressing mechanics",
    keywords: ["pressing", "mechanics", "setup", "set up", "elbow", "elbows", "flare", "arch", "grip", "grip width", "bar path", "shoulder blades", "form"],
    content:
      "A good press is set up before the weight moves. Pull the shoulder blades back and down against the bench and keep them there, plant your feet, and keep a slight natural arch in the lower back.\n\nLower the bar or dumbbells under control to the middle or lower chest, with the forearms vertical and the elbows at a moderate angle to the body rather than flared straight out to the sides. Press back up without letting the shoulders roll forward at the top.",
  },
  {
    key: "chest-angles",
    coach: "chest",
    title: "Bench angle and the parts of the chest",
    keywords: ["upper chest", "lower chest", "incline", "decline", "angle", "clavicular", "sternal", "inner chest", "variation", "variations"],
    content:
      "Pectoralis major has a clavicular portion, attached to the collarbone and often called the upper chest, and a larger sternal portion. An incline press shifts emphasis toward the clavicular portion; flat pressing and dips emphasise the sternal portion.\n\nYou cannot isolate one portion completely, and a muscle fibre works along its whole length, so there is no separate \"inner chest\" to target. Using two or three angles across the week covers the whole muscle.",
  },
  {
    key: "back-programming",
    coach: "back",
    title: "Programming back training",
    keywords: ["program", "programme", "programming", "routine", "split", "back day", "plan", "schedule", "structure", "width", "thickness"],
    content:
      "The back is several muscle groups with different jobs, so a good plan includes both directions of pulling. Vertical pulls, such as pull-ups and pulldowns, emphasise the lats. Horizontal pulls, such as rows, emphasise the muscles between the shoulder blades.\n\nAdd a hinge or back-extension movement for the spinal erectors, and place the most technically demanding lift first. Your biceps and grip work in every pull, so plan arm training around your back days.",
  },
  {
    key: "back-pulling-mechanics",
    coach: "back",
    title: "Pulling mechanics",
    keywords: ["pulling", "mechanics", "elbows", "shoulder blades", "scapula", "feel my lats", "feel it in my arms", "biceps taking over", "mind muscle", "form", "swinging"],
    content:
      "Start each pull by moving the shoulder blades, then follow with the arms. Think about driving the elbows down or back rather than pulling with the hands; this keeps the back doing the work instead of the biceps.\n\nLet the shoulder blades spread apart at the stretched end of each repetition and squeeze them together at the finish. Keep the torso still. If you have to swing to finish a repetition, the load is too heavy for the muscle you are trying to train.",
  },
  {
    key: "back-lower-back",
    coach: "back",
    title: "Looking after the lower back",
    keywords: ["lower back", "erector", "erectors", "spine", "neutral spine", "rounding", "brace", "bracing", "hinge", "deadlift form"],
    content:
      "The erector spinae run along both sides of the spine and hold it steady while the hips and legs produce force. In deadlifts, rows and back extensions, keep the spine in its natural neutral curve, brace the trunk before each repetition, and bend at the hips rather than through the lower back.\n\nBuild the lower back gradually with moderate loads and clean repetitions. Tiredness in the muscles is expected; pain is not. If your back hurts, stop and have it assessed by a qualified healthcare professional.",
  },
  {
    key: "legs-programming",
    coach: "legs",
    title: "Programming leg training",
    keywords: ["program", "programme", "programming", "routine", "split", "leg day", "plan", "schedule", "structure", "quad dominant", "hip dominant"],
    content:
      "Leg exercises fall into two families. Knee-dominant movements, such as squats, leg presses, lunges and leg extensions, emphasise the quadriceps. Hip-dominant movements, such as Romanian deadlifts, hip thrusts and leg curls, emphasise the hamstrings and glutes.\n\nA balanced plan has at least one of each, plus calf work. Put the most demanding compound lift first. Leg sessions are tiring, so allow enough recovery before training the same muscles hard again.",
  },
  {
    key: "legs-squat-depth",
    coach: "legs",
    title: "Squat depth, stance and knee position",
    keywords: ["depth", "deep", "parallel", "stance", "knees", "knees over toes", "heels", "foot position", "feet", "squat form", "ankle", "mobility"],
    content:
      "Squat as deep as you can while keeping your heels down and your back in its neutral position. For most people that is at least to where the thighs are parallel to the floor. Depth you control is worth more than extra weight.\n\nStand about shoulder-width apart with the toes turned slightly out, and let the knees travel in line with the toes. It is normal for the knees to move forward over the feet; what matters is that they do not cave inward. If your heels lift, a slightly wider stance or a goblet squat can help you find a comfortable position.",
  },
  {
    key: "legs-calves",
    coach: "legs",
    title: "Training the calves",
    keywords: ["calf", "calves", "gastrocnemius", "soleus", "calf raise", "seated calf", "standing calf"],
    content:
      "The calf has two main muscles. The gastrocnemius crosses both the knee and the ankle, so it works hardest when the knee is straight, as in a standing calf raise. The soleus lies beneath it and crosses only the ankle, so bending the knee, as in a seated calf raise, shifts more of the work to it.\n\nUse a full range of motion: a deep stretch at the bottom, a brief pause, and a complete rise onto the balls of the feet. Bouncing lets the Achilles tendon do the work instead of the muscle.",
  },
];

export async function coachesAreEmpty(db: Db): Promise<boolean> {
  const [row] = await db.select({ n: count() }).from(schema.coaches);
  return row.n === 0;
}

/** Requires the five muscle categories to exist (run the library seed first). */
export async function seedCoaches(db: Db): Promise<{ coaches: number; notes: number }> {
  const coaches = await db
    .insert(schema.coaches)
    .values(
      coachSeeds.map((c) => ({
        slug: c.slug,
        name: c.name,
        tagline: c.tagline,
        description: c.description,
        specialties: c.specialties,
        systemPrompt: systemPrompt(c),
        responseRules,
        retrieval: { maxExercises: 4, maxMuscles: 3, maxNotes: 2 },
        provider: "demo",
        model: DEFAULT_MODEL,
        defaultAvatar: c.defaultAvatar,
      })),
    )
    .onConflictDoNothing()
    .returning({ slug: schema.coaches.slug });
  const notes = await db
    .insert(schema.coachKnowledge)
    .values(noteSeeds.map((n) => ({ key: n.key, coachSlug: n.coach, title: n.title, keywords: n.keywords, content: n.content })))
    .onConflictDoNothing()
    .returning({ id: schema.coachKnowledge.id });
  return { coaches: coaches.length, notes: notes.length };
}
