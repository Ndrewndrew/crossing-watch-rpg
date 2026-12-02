import { classAbilities, type AbilityId } from './abilities.ts'
import type { Kit } from './combat_kits.ts'
import type { Skill } from './world.ts'

const icons = import.meta.glob<string>('./art/skills/*.webp',{eager:true,query:'?url',import:'default'})
const strikes:Record<Kit,string>={guardian:'slash',scout:'quickShot',mage:'amberBolt'}

function icon(name:string){
  return icons['./art/skills/'+name+'.webp']
}

export function abilityIcon(id:AbilityId){return icon(id)}

export function skillIcon(kit:Kit|undefined,skill:Skill,id?:AbilityId){
  if(id)return abilityIcon(id)
  if(skill==='strike')return icon(kit?strikes[kit]:'slash')
  if(skill==='seal')return kit?abilityIcon(classAbilities[kit].seal):icon('seal')
  if(skill==='tactic')return icon(kit==='scout'?'snare':'brace')
  return icon(skill)
}
