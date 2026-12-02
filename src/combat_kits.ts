export type Kit = 'guardian' | 'scout'
export const kits = {
  guardian: {
    name: 'Ferry Guard', weapon: 'Sword & shield', blurb: 'Fight up close. Bash a caster or brace against a frontal blow.',
    strike: 'Slash', seal: 'Shield Bash', tactic: 'Brace', range: 3.05, interruptRange: 3.65, tacticCost: 18, tacticCooldown: 8,
  },
  scout: {
    name: 'Reed Scout', weapon: 'Bow & arrows', blurb: 'Keep your distance. Interrupt with a seal arrow or slow the next pursuer.',
    strike: 'Quick Shot', seal: 'Seal Arrow', tactic: 'Snare', range: 14, interruptRange: 13, tacticCost: 20, tacticCooldown: 8,
  },
} as const

export function isKit(value: unknown): value is Kit {
  return value === 'guardian' || value === 'scout'
}
