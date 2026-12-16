/** The original MuscleNova coach avatars. Drawn in code — see components/coaches/avatar.tsx. */
export const COACH_AVATARS = [
  { id: "atlas", label: "Atlas", build: "male" },
  { id: "rio", label: "Rio", build: "male" },
  { id: "kai", label: "Kai", build: "male" },
  { id: "nova", label: "Nova", build: "female" },
  { id: "maya", label: "Maya", build: "female" },
  { id: "zuri", label: "Zuri", build: "female" },
] as const;

export type CoachAvatarId = (typeof COACH_AVATARS)[number]["id"];
export const COACH_AVATAR_IDS = COACH_AVATARS.map((a) => a.id) as CoachAvatarId[];

export function isAvatarId(value: string): value is CoachAvatarId {
  return (COACH_AVATAR_IDS as string[]).includes(value);
}
