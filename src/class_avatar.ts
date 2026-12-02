import * as T from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { Actor } from './artwork.ts'
import { abilities, type AbilityId } from './abilities.ts'
import type { Kit } from './combat_kits.ts'
import { actionLength, jumpDuration, strikeContact, type Trek } from './world.ts'
import guard from './art/roster/guard.glb?url'
import hunter from './art/roster/hunter.glb?url'
import mage from './art/roster/mage.glb?url'

const urls:Record<Kit,string>={guardian:guard,scout:hunter,mage}
const cache=new Map<Kit,Promise<GLTF>>()
const hidden:Record<Kit,readonly string[]>={
  guardian:['1H_Sword_Offhand','Badge_Shield','Rectangle_Shield','Spike_Shield','2H_Sword'],
  scout:['Knife_Offhand','1H_Crossbow','Knife','Throwable'],
  mage:['Spellbook_open','1H_Wand'],
}
const attacks:Record<Kit,Motion>={guardian:['1H_Melee_Attack_Slice_Horizontal',.45],scout:['2H_Ranged_Shooting',.30],mage:['Spellcast_Shoot',.41]}
type Motion = readonly [clip:string,contact:number,accent?:readonly [joint:string,pitch:number,yaw:number,roll:number]]
const poses:Record<AbilityId,Motion>={
  bash:['Block_Attack',.42,['chest',.23,-.27,.1]],
  parry:['Block',.37],
  counter:['1H_Melee_Attack_Stab',.48],
  sweep:['2H_Melee_Attack_Spin',.43,['chest',.17,.23,-.08]],
  banner:['Interact',.51,['chest',.28,-.11,0]],
  sealArrow:['1H_Ranged_Shoot',.46,['chest',.13,-.25,0]],
  trap:['Interact',.53,['chest',.37,-.18,.08]],
  mark:['1H_Ranged_Aiming',.40,['upperarm.l',-.3,0,.24]],
  draw:['2H_Ranged_Shoot',.72,['chest',-.17,.13,0]],
  retreat:['Dodge_Backward',.31],
  runeLock:['Unarmed_Melee_Attack_Punch_B',.48,['chest',.14,.19,0]],
  frost:['2H_Melee_Attack_Chop',.58,['chest',.32,0,-.12]],
  flare:['Spellcast_Long',.68,['chest',-.24,.16,-.16]],
  ward:['Spellcast_Raise',.62,['chest',-.22,-.25,.04]],
  siphon:['Use_Item',.41,['upperarm.l',-.34,.18,.38]],
}
const utility = {
  roll:['Dodge_Forward',.52],
  heal:['Use_Item',.49],
  mend:['Spellcasting',.50],
  idle:['Idle',.5],
} satisfies Record<string,Motion>
const weapons:Record<Kit,string>={guardian:'1H_Sword',scout:'2H_Crossbow',mage:'2H_Staff'}

export function loadClassAvatar(kit:Kit) {
  let asset=cache.get(kit)
  if(!asset){
    asset=new GLTFLoader().loadAsync(urls[kit]).catch(error=>{cache.delete(kit);throw error})
    cache.set(kit,asset)
  }
  return asset
}

export class ClassAvatar extends Actor {
  readonly weapon:T.Object3D
  private readonly weaponTip:T.Vector3
  private accentBone?:T.Object3D
  private readonly accentBase=new T.Quaternion()
  private readonly accentRotation=new T.Quaternion()
  private readonly accentEuler=new T.Euler()
  constructor(asset:GLTF,readonly kit:Kit){
    super(asset,1.94,0)
    for(const name of hidden[kit]){
      const part=this.model.getObjectByName(name)
      if(part)part.visible=false
    }
    this.weapon=this.model.getObjectByName(weapons[kit])!
    // Measure the tip in the weapon's own coordinates so actor scale and rotation cannot change it.
    const tip=new T.Vector3()
    const vertices=(this.weapon as T.Mesh).geometry?.getAttribute('position')
    if(vertices){
      for(let index=0;index<vertices.count;index++){
        const at=new T.Vector3().fromBufferAttribute(vertices,index)
        if(at.lengthSq()>tip.lengthSq())tip.copy(at)
      }
    }
    this.weaponTip=tip
  }

  tip(out:T.Vector3){return this.weapon.localToWorld(out.copy(this.weaponTip))}

  draw(game:Trek,dt:number,stride:number,ready:boolean,snap=false){
    if(this.accentBone){
      this.accentBone.quaternion.copy(this.accentBase)
      this.accentBone=undefined
    }
    const action=game.action
    if(game.jump){this.animate('Jump_Full_Short',dt,1,1-game.jump/jumpDuration,false,snap);return}
    if(action){
      const id=action.ability
      const length=id?abilities[id].duration:actionLength[action.skill]
      const contact=id?abilities[id].impact:action.skill==='strike'?strikeContact:length*.5
      const age=action.age
      const motion=id?poses[id]:action.skill==='strike'?attacks[this.kit]:
        action.skill==='seal'?poses[this.kit==='guardian'?'bash':this.kit==='scout'?'sealArrow':'runeLock']:
        action.skill==='tactic'?(this.kit==='scout'?attacks.scout:poses[this.kit==='guardian'?'parry':'frost']):
        action.skill==='heal'&&this.kit==='mage'?utility.mend:utility[action.skill as keyof typeof utility]??utility.idle
      const [clip,impact,accent]=motion
      const progress=age<contact?age/contact*impact:impact+(age-contact)/(length-contact)*(1-impact)
      if(id==='draw'&&age<contact*.80){
        this.animate('2H_Ranged_Aiming',dt,1,T.MathUtils.smoothstep(age,0,contact*.8)*.70,false,snap)
      }else{
        this.animate(clip,dt,1,progress,false,snap)
      }
      if(accent){
        const [joint,x,y,z]=accent
        const part=this.model.getObjectByName(joint)
        if(part){
          this.accentBone=part
          this.accentBase.copy(part.quaternion)
          const strength=age<contact?T.MathUtils.smoothstep(age,0,contact):1-T.MathUtils.smoothstep(age,contact,length)
          this.accentEuler.set(x*strength,y*strength,z*strength)
          part.quaternion.multiply(this.accentRotation.setFromEuler(this.accentEuler))
        }
      }
      return
    }
    const waiting= this.kit==='guardian' ? game.brace?'Blocking':'Idle' : this.kit==='scout'?'2H_Ranged_Aiming':'Spellcasting'
    const clip=stride>.06?'Running_A':ready?waiting:'Idle'
    this.animate(clip,dt,1,snap?0:undefined,false,snap)
  }
}
