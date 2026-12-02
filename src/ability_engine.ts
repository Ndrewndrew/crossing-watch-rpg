import { abilities, type AbilityId } from './abilities.ts'

type Target = {x:number; z:number}
export type AbilityCast<T extends Target> = {ability:AbilityId; age:number; target?:T; ground?:Target}

export function prepareAbility<T extends Target>(id: AbilityId, state: {
  spirit:number
  riposte:boolean
  aim:(range:number)=>T|undefined
  lineClear:(target:T)=>boolean
}): {cast:AbilityCast<T>; cost:number; cooldown:number} | {reason:string} {
  const spec = abilities[id]
  if (state.spirit<spec.cost) return {reason:'Not enough Spirit · requires '+spec.cost}
  if ('requiresRiposte' in spec && !state.riposte) return {reason:'Parry a frontal blow first'}
  let target: T|undefined
  if (spec.target==='enemy' || spec.target==='ground') {
    target = state.aim(spec.range)
    if (!target) return {reason:'No target in range for '+spec.name}
    if (!state.lineClear(target)) return {reason:id==='bash'?'Target behind cover':'Shot blocked'}
  }
  const ground = spec.target==='ground' && target ? {x:target.x,z:target.z} : undefined
  return {cast:{ability:id,age:0,target,ground},cost:spec.cost,cooldown:spec.cooldown}
}

export function advanceAbility(id: AbilityId, age: number, dt: number) {
  const {impact,duration} = abilities[id]
  const elapsed = age+dt
  return {elapsed,resolve:age<impact && elapsed>=impact,finished:elapsed>=duration}
}

export function cancelsOnMovement(id: AbilityId, age: number) {
  const spec=abilities[id]
  return 'stationary' in spec && age<spec.impact
}
