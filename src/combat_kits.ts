export type Kit = 'guardian' | 'scout' | 'mage'
export const kits = {
  guardian: {
    name: 'Warrior', weapon: 'Sword & shield', blurb: 'Fight up close. Bash a caster or brace against a frontal blow.',
    strike: 'Slash', seal: 'Shield Bash', tactic: 'Brace', range: 3.05, interruptRange: 3.65, tacticCost: 18, tacticCooldown: 8,
  },
  scout: {
    name: 'Hunter', weapon: 'Crossbow & bolts', blurb: 'Keep your distance. Interrupt with a seal arrow or slow the next pursuer.',
    strike: 'Quick Shot', seal: 'Seal Arrow', tactic: 'Snare', range: 14, interruptRange: 13, tacticCost: 20, tacticCooldown: 8,
  },
  mage: {
    name: 'Mage', weapon: 'Amber staff', blurb: 'Lock out spells with Rune Lock. Slow a pack at close range or spend Spirit on a charged burst.',
    strike: 'Amber Bolt', seal: 'Rune Lock', tactic: 'Frost Ring', range: 15, interruptRange: 16, tacticCost: 18, tacticCooldown: 8,
  },
} as const

export function isKit(value: unknown): value is Kit {
  return value === 'guardian' || value === 'scout' || value === 'mage'
}
