export type Kit = 'guardian' | 'scout' | 'mage'
export const kits = {
  guardian: {
    name: 'Warrior', weapon: 'Sword & shield', blurb: 'Fight up close. Bash a caster or parry a frontal blow.',
    strike: 'Slash', seal: 'Shield Bash', range: 3.05, interruptRange: 3.65,
  },
  scout: {
    name: 'Hunter', weapon: 'Crossbow & bolts', blurb: 'Keep your distance. Interrupt with a seal arrow or root a pursuer with a trap.',
    strike: 'Quick Shot', seal: 'Seal Arrow', range: 14, interruptRange: 13,
  },
  mage: {
    name: 'Mage', weapon: 'Amber staff', blurb: 'Lock out spells with Rune Lock. Slow a pack at close range or spend Spirit on a charged burst.',
    strike: 'Amber Bolt', seal: 'Rune Lock', range: 15, interruptRange: 16,
  },
} as const

export function isKit(value: unknown): value is Kit {
  return value === 'guardian' || value === 'scout' || value === 'mage'
}
