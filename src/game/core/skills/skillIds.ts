/** Skill type identifiers. Add new skills here as the game grows. */
export const SKILL_ID = {
  NONE: 0,
  PROJECTILE: 1,
  RED_BOLT: 2,
  LIGHTNING: 3,
  HELLFIRE_TRAIL: 4,
  FORCE_FIELD: 5,
  SPINNING_VINYLS: 6
} as const

export type SkillId = (typeof SKILL_ID)[keyof typeof SKILL_ID]
