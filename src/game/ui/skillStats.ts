export interface SkillStat {
  label: string
  value: string
  /** Value before the upgrade, only when it changes */
  before?: string
}

// ponytail: the detail of a skill is text: a sentence, one "Label: value" line
// per stat, and after an empty line the raw patch, which says nothing to a player
const parse = (detail: string): [label: string, value: string][] =>
  detail
    .split('\n\n')[0]
    .split('\n')
    .slice(1)
    .map((line) => {
      const [label, ...value] = line.split(': ')
      return [label, value.join(': ')]
    })

/** The stats of a skill after a choice, compared with the ones it has now. */
export function compareStats(detail: string, current?: string): SkillStat[] {
  const now = new Map(current === undefined ? [] : parse(current))
  return parse(detail).map(([label, value]) => {
    const before = now.get(label)
    return before === undefined || before === value
      ? { label, value }
      : { label, value, before }
  })
}
