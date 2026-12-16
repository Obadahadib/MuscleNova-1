/**
 * MuscleNova's original stylised anatomy figure, described as data.
 *
 * Every muscle region is one or more ellipsoids placed on a simple mannequin.
 * It is a teaching diagram for finding and selecting muscles: the shapes and
 * positions are approximate and it is NOT an anatomically exact model.
 * It was drawn for this project, so there is no third-party asset or licence involved.
 *
 * Replacing it with a licensed 3D model later: load the model in
 * components/anatomy/anatomy-canvas.tsx and name each muscle's node after the
 * muscle's library slug (for example "biceps-brachii"). Selection, highlighting
 * and the information panel work from those slugs and need no other change.
 *
 * Units are metres. The figure stands on y = 0, is about 1.76 tall and faces +z.
 * A part marked `mirror` is drawn on both sides (x and the tilt are flipped).
 * A part with `frame: "arm"` is positioned relative to the shoulder joint, with
 * y pointing down the arm, so the arms can hang slightly away from the body.
 */

export type Vec3 = [number, number, number];
/** An ellipsoid: centre, radii, and an optional tilt about the z axis in radians. */
export type Ellipsoid = { at: Vec3; radii: Vec3; tilt?: number };
export type Part = { shapes: Ellipsoid[]; mirror?: boolean; frame?: "arm" };
export type MusclePart = Part & { slug: string };

export const FIGURE_HEIGHT = 1.76;
export const SHOULDER: Vec3 = [0.215, 1.4, 0];
/** How far the arms hang away from the body, in radians. */
export const ARM_ANGLE = 0.2;

/** The neutral mannequin underneath the muscles. Not selectable. */
export const BODY: Part[] = [
  { shapes: [{ at: [0, 1.655, 0.005], radii: [0.088, 0.112, 0.098] }] }, // head
  { shapes: [{ at: [0, 1.52, -0.005], radii: [0.05, 0.07, 0.05] }] }, // neck
  { shapes: [{ at: [0, 1.28, 0], radii: [0.172, 0.2, 0.105] }] }, // rib cage
  { shapes: [{ at: [0, 1.1, 0.002], radii: [0.136, 0.15, 0.088] }] }, // abdomen
  { shapes: [{ at: [0, 0.965, 0], radii: [0.168, 0.105, 0.105] }] }, // pelvis
  { mirror: true, shapes: [{ at: [0.094, 0.9, 0], radii: [0.086, 0.09, 0.094] }] }, // hip
  { mirror: true, shapes: [{ at: [0.097, 0.72, 0], radii: [0.084, 0.24, 0.09] }] }, // thigh
  { mirror: true, shapes: [{ at: [0.1, 0.505, 0.004], radii: [0.052, 0.06, 0.055] }] }, // knee
  { mirror: true, shapes: [{ at: [0.1, 0.3, -0.004], radii: [0.05, 0.21, 0.054] }] }, // lower leg
  { mirror: true, shapes: [{ at: [0.102, 0.04, 0.05], radii: [0.046, 0.04, 0.115] }] }, // foot
  { mirror: true, frame: "arm", shapes: [{ at: [0, -0.02, 0], radii: [0.05, 0.05, 0.05] }] }, // shoulder joint
  { mirror: true, frame: "arm", shapes: [{ at: [0, -0.165, 0], radii: [0.045, 0.165, 0.048] }] }, // upper arm
  { mirror: true, frame: "arm", shapes: [{ at: [0, -0.315, 0], radii: [0.037, 0.04, 0.038] }] }, // elbow
  { mirror: true, frame: "arm", shapes: [{ at: [0, -0.45, 0], radii: [0.036, 0.145, 0.037] }] }, // forearm
  { mirror: true, frame: "arm", shapes: [{ at: [0, -0.645, 0.006], radii: [0.02, 0.062, 0.038] }] }, // hand
];

/**
 * Muscles that can be seen on the surface. Each `slug` is a muscle in the library.
 * Deep muscles (see HIDDEN_MUSCLES) are not drawn.
 */
export const MUSCLES: MusclePart[] = [
  // Shoulders
  { slug: "anterior-deltoid", mirror: true, frame: "arm", shapes: [{ at: [-0.004, -0.04, 0.036], radii: [0.04, 0.078, 0.034] }] },
  { slug: "lateral-deltoid", mirror: true, frame: "arm", shapes: [{ at: [0.03, -0.042, 0], radii: [0.034, 0.084, 0.04] }] },
  { slug: "posterior-deltoid", mirror: true, frame: "arm", shapes: [{ at: [-0.004, -0.04, -0.036], radii: [0.04, 0.078, 0.034] }] },
  { slug: "infraspinatus", mirror: true, shapes: [{ at: [0.118, 1.352, -0.09], radii: [0.052, 0.034, 0.022], tilt: 0.25 }] },
  { slug: "serratus-anterior", mirror: true, shapes: [{ at: [0.153, 1.2, 0.045], radii: [0.027, 0.062, 0.046], tilt: -0.15 }] },
  // Arms
  { slug: "biceps-brachii", mirror: true, frame: "arm", shapes: [{ at: [-0.003, -0.175, 0.03], radii: [0.033, 0.105, 0.03] }] },
  { slug: "triceps-brachii", mirror: true, frame: "arm", shapes: [{ at: [0, -0.175, -0.031], radii: [0.037, 0.122, 0.03] }] },
  { slug: "brachialis", mirror: true, frame: "arm", shapes: [{ at: [0.035, -0.24, 0.006], radii: [0.017, 0.056, 0.024] }] },
  { slug: "brachioradialis", mirror: true, frame: "arm", shapes: [{ at: [0.024, -0.4, 0.02], radii: [0.02, 0.1, 0.022] }] },
  { slug: "forearm-flexors", mirror: true, frame: "arm", shapes: [{ at: [-0.014, -0.44, 0.019], radii: [0.026, 0.12, 0.024] }] },
  { slug: "forearm-extensors", mirror: true, frame: "arm", shapes: [{ at: [0.006, -0.44, -0.023], radii: [0.03, 0.12, 0.022] }] },
  // Chest
  { slug: "pectoralis-major-clavicular", mirror: true, shapes: [{ at: [0.085, 1.362, 0.076], radii: [0.078, 0.03, 0.03], tilt: -0.22 }] },
  { slug: "pectoralis-major-sternal", mirror: true, shapes: [{ at: [0.078, 1.288, 0.084], radii: [0.08, 0.058, 0.035] }] },
  // Back
  {
    slug: "trapezius",
    shapes: [
      { at: [0.085, 1.458, -0.03], radii: [0.092, 0.034, 0.045], tilt: -0.36 },
      { at: [-0.085, 1.458, -0.03], radii: [0.092, 0.034, 0.045], tilt: 0.36 },
      { at: [0, 1.345, -0.096], radii: [0.082, 0.15, 0.024] },
    ],
  },
  { slug: "latissimus-dorsi", mirror: true, shapes: [{ at: [0.112, 1.165, -0.072], radii: [0.07, 0.15, 0.04], tilt: 0.2 }] },
  { slug: "teres-major", mirror: true, shapes: [{ at: [0.15, 1.3, -0.082], radii: [0.04, 0.02, 0.022], tilt: 0.5 }] },
  { slug: "erector-spinae", mirror: true, shapes: [{ at: [0.034, 1.04, -0.084], radii: [0.028, 0.125, 0.025] }] },
  // Legs
  { slug: "gluteus-maximus", mirror: true, shapes: [{ at: [0.085, 0.93, -0.076], radii: [0.08, 0.082, 0.055] }] },
  { slug: "gluteus-medius", mirror: true, shapes: [{ at: [0.13, 1.012, -0.032], radii: [0.045, 0.045, 0.06] }] },
  { slug: "abductors", mirror: true, shapes: [{ at: [0.156, 0.945, 0.03], radii: [0.027, 0.062, 0.036] }] },
  { slug: "rectus-femoris", mirror: true, shapes: [{ at: [0.096, 0.73, 0.067], radii: [0.034, 0.19, 0.03] }] },
  { slug: "vastus-lateralis", mirror: true, shapes: [{ at: [0.149, 0.7, 0.028], radii: [0.032, 0.18, 0.046] }] },
  { slug: "vastus-medialis", mirror: true, shapes: [{ at: [0.06, 0.6, 0.055], radii: [0.03, 0.085, 0.036] }] },
  { slug: "adductors", mirror: true, shapes: [{ at: [0.044, 0.8, 0], radii: [0.035, 0.13, 0.056] }] },
  { slug: "biceps-femoris", mirror: true, shapes: [{ at: [0.126, 0.7, -0.062], radii: [0.035, 0.18, 0.035] }] },
  { slug: "semitendinosus", mirror: true, shapes: [{ at: [0.074, 0.7, -0.066], radii: [0.033, 0.18, 0.033] }] },
  { slug: "gastrocnemius", mirror: true, shapes: [{ at: [0.1, 0.365, -0.044], radii: [0.048, 0.11, 0.035] }] },
  { slug: "soleus", mirror: true, shapes: [{ at: [0.1, 0.23, -0.034], radii: [0.042, 0.1, 0.028] }] },
  { slug: "tibialis-anterior", mirror: true, shapes: [{ at: [0.118, 0.32, 0.034], radii: [0.02, 0.14, 0.022] }] },
];

/** Muscles in the library that lie beneath others, with the reason shown when one is selected. */
export const HIDDEN_MUSCLES: Record<string, string> = {
  supraspinatus: "It lies beneath the trapezius, on top of the shoulder blade, so it is not drawn on this surface model.",
  "teres-minor": "It is a small muscle beneath the rear deltoid, so it is not drawn on this surface model.",
  subscapularis: "It lies on the front of the shoulder blade, against the rib cage, so it cannot be seen from outside.",
  "pectoralis-minor": "It lies beneath the pectoralis major, so it is not drawn on this surface model.",
  rhomboids: "They lie beneath the trapezius, between the shoulder blades, so they are not drawn on this surface model.",
  "vastus-intermedius": "It lies beneath the rectus femoris, so it is not drawn on this surface model.",
  semimembranosus: "It lies mostly beneath the semitendinosus, so it is not drawn on this surface model.",
  "gluteus-minimus": "It lies beneath the gluteus medius, so it is not drawn on this surface model.",
};

export const DRAWN_SLUGS = new Set(MUSCLES.map((m) => m.slug));
