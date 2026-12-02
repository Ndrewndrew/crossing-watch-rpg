import type { Kit } from './combat_kits.ts'

export const classSlots = ['tactic','technique','power','utility'] as const
export type ClassSlot = 'seal' | typeof classSlots[number]

export const abilityAreas = {sweep:4.2,sweepHalfAngle:Math.acos(.35),trap:1.65,banner:3.2,frost:4.5,burst:3} as const

export const frostTiming={slow:4,root:1.35} as const

export const abilities = {
  bash: {
    name:'Shield Bash', hint:'Strike at close range. A bash that lands during a vulnerable cast interrupts it.',
    target:'enemy', cost:26, cooldown:3.2, impact:.16, duration:.39, range:3.65,
  },
  sealArrow: {
    name:'Seal Arrow', hint:'Fire an arrow that interrupts a vulnerable cast when it lands.',
    target:'enemy', cost:26, cooldown:3.2, impact:.20, duration:.45, range:13,
  },
  parry: {
    name:'Iron Guard', hint:'Catch a frontal blow to open Countercut for 5 s.',
    target:'self', cost:14, cooldown:5.5, impact:.12, duration:.42, range:0,
  },
  counter: {
    name:'Countercut', hint:'After a parry, strike and expose your target for 4 s.',
    target:'enemy', requiresRiposte:true, cost:0, cooldown:2, impact:.22, duration:.52, range:3.85,
  },
  sweep: {
    name:'River Cleave', hint:'Sweep a frontal arc. Hits on exposed foes return Spirit.',
    target:'arc', cost:28, cooldown:6, impact:.38, duration:.76, range:abilityAreas.sweep,
  },
  banner: {
    name:'Stand Fast', hint:'Plant a banner. Stay inside its ring to recover health.',
    target:'self', cost:31, cooldown:18, impact:.44, duration:.78, range:0,
  },
  trap: {
    name:'Reed Trap', hint:'Set a trap just in front of your target. It arms after 0.55 s and roots the first regular foe to cross it.',
    target:'ground', cost:16, cooldown:7, impact:.27, duration:.51, range:11,
  },
  mark: {
    name:'Sighting Mark', hint:'Mark a foe for 7 s. Long Draw consumes the mark on impact for extra damage.',
    target:'enemy', cost:8, cooldown:5, impact:.16, duration:.35, range:16,
  },
  draw: {
    name:'Long Draw', hint:'Hold still to draw a heavy arrow. Moving or rolling before release cancels the draw.',
    target:'enemy', stationary:true, cost:24, cooldown:6.5, impact:.82, duration:1.04, range:18,
  },
  retreat: {
    name:'Reedstep', hint:'Step back from your target and evade damage during the step.',
    target:'self', cost:14, cooldown:9, impact:.08, duration:.46, range:0,
  },
  runeLock: {
    name:'Rune Lock', hint:'Interrupt a vulnerable spell and damage the caster. A blocked spell costs nothing before casting.',
    target:'enemy', cost:26, cooldown:3.2, impact:.22, duration:.51, range:16,
  },
  frost: {
    name:'Frost Ring', hint:`Slow nearby enemies for ${frostTiming.slow} s. Root ordinary enemies for ${frostTiming.root} s. Bosses are only slowed.`,
    target:'self', cost:18, cooldown:8, impact:.25, duration:.55, range:0,
  },
  flare: {
    name:'Cinder Burst', hint:'Charge an explosion at your target’s position. Moving or jumping cancels the cast.',
    target:'ground', stationary:true, cost:29, cooldown:7, impact:.70, duration:.96, range:17,
  },
  ward: {
    name:'Amber Ward', hint:'Absorb up to 28 damage for 5 s.',
    target:'self', cost:20, cooldown:12, impact:.24, duration:.53, range:0,
  },
  siphon: {
    name:'Siphon Spark', hint:'Take Spirit from an enemy after a successful hit.',
    target:'enemy', cost:0, cooldown:9, impact:.34, duration:.63, range:14,
  },
} as const

export type AbilityId = keyof typeof abilities
export const classAbilities: Record<Kit,Record<ClassSlot,AbilityId>> = {
  guardian:{seal:'bash',tactic:'parry',technique:'counter',power:'sweep',utility:'banner'},
  mage:{seal:'runeLock',tactic:'frost',technique:'siphon',power:'flare',utility:'ward'},
  scout:{seal:'sealArrow',tactic:'trap',technique:'mark',power:'draw',utility:'retreat'},
}

export function isClassSlot(slot: string): slot is ClassSlot {
  return slot==='seal' || classSlots.some(item=>item===slot)
}
