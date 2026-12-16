/** The five — and only five — primary muscle categories of MuscleNova. */
export const muscleCategories = [
  { slug: "arms", name: "Arms", muscles: "Biceps, brachialis, brachioradialis, triceps, forearm flexors and extensors" },
  { slug: "shoulders", name: "Shoulders", muscles: "Anterior, lateral and posterior deltoid, rotator cuff, scapular stabilizers" },
  { slug: "chest", name: "Chest", muscles: "Pectoralis major (clavicular and sternal portions), pectoralis minor" },
  { slug: "back", name: "Back", muscles: "Latissimus dorsi, trapezius, rhomboids, erector spinae, teres major" },
  { slug: "legs", name: "Legs", muscles: "Quadriceps, hamstrings, glutes, adductors, abductors, calves" },
] as const;

/** Platform modules and the development phase that delivers each one. */
export const roadmap = [
  { name: "Accounts, profiles and admin foundation", phase: 1, done: true },
  { name: "Exercise library and muscle pages", phase: 2, done: false },
  { name: "Five specialist AI coaches (demo mode)", phase: 3, done: false },
  { name: "Workout generator, tracking and nutrition", phase: 4, done: false },
  { name: "Research library and 3D anatomy", phase: 5, done: false },
  { name: "Personal trainer service", phase: 6, done: false },
  { name: "Achievements, levels and notifications", phase: 7, done: false },
] as const;
