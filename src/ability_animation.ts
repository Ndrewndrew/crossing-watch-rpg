import * as T from 'three'
import { abilities, type AbilityId } from './abilities.ts'

const anchors = ['Torso','UpperArmL','UpperArmR','LowerArmL','LowerArmR'] as const
type Bone = typeof anchors[number]
type Turn = readonly [Bone,number,number,number]

const poses: Record<AbilityId, { ready: readonly Turn[]; contact: readonly Turn[] }> = {
  bash: {
    ready:[['Torso',-.18,-.46,.11],['UpperArmL',-.42,-.33,.17],['LowerArmL',-.58,0,.37]],
    contact:[['Torso',.43,.58,-.16],['UpperArmL',-1.42,.51,-.47],['LowerArmL',-.24,.28,.05]],
  },
  sealArrow: {
    ready:[['Torso',.03,-.20,0],['UpperArmL',-.98,.42,.49],['LowerArmL',-.34,.17,.1],['UpperArmR',-.79,.34,-.48],['LowerArmR',-.68,.18,-.16]],
    contact:[['Torso',-.08,.21,.08],['UpperArmL',-1.24,.30,.51],['LowerArmL',-.19,-.17,.23],['UpperArmR',-.52,.67,-.79],['LowerArmR',-.19,.28,-.38]],
  },
  parry: {
    ready:[['Torso',.1,.24,0],['UpperArmL',-.62,.28,-.35],['LowerArmL',-.37,0,.18]],
    contact:[['Torso',.22,.13,-.08],['UpperArmL',-1.02,.37,-.44],['LowerArmL',-.69,.28,.1]],
  },
  counter: {
    ready:[['Torso',-.13,-.38,-.16],['UpperArmR',.44,.42,-.75],['LowerArmR',-.56,.1,0]],
    contact:[['Torso',.27,.63,.18],['UpperArmR',-1.12,-.57,.82],['LowerArmR',.18,-.34,.08]],
  },
  sweep: {
    ready:[['Torso',.15,-.65,-.18],['UpperArmR',-.43,.78,-1.03],['LowerArmR',-.72,0,.18],['UpperArmL',-.38,.23,.1]],
    contact:[['Torso',.28,.88,.18],['UpperArmR',-.9,-.64,1.08],['LowerArmR',.13,0,-.32],['UpperArmL',.21,-.26,.25]],
  },
  banner: {
    ready:[['Torso',-.23,.16,0],['UpperArmR',-1.38,0,-.38],['LowerArmR',-.57,0,-.18],['UpperArmL',-.29,0,.1]],
    contact:[['Torso',.43,-.14,0],['UpperArmR',-.43,-.13,-.28],['LowerArmR',-.18,-.13,0]],
  },
  trap: {
    ready:[['Torso',.31,-.34,0],['UpperArmR',.42,.51,-.22],['LowerArmR',-.41,0,.3]],
    contact:[['Torso',.46,.32,-.13],['UpperArmR',-.72,-.3,-.12],['LowerArmR',.32,0,-.2]],
  },
  mark: {
    ready:[['Torso',.05,.15,0],['UpperArmR',-.79,.27,-.11],['LowerArmR',-.66,.27,.15]],
    contact:[['Torso',.09,.28,0],['UpperArmR',-1.24,.25,-.16],['LowerArmR',-.21,-.18,0]],
  },
  draw: {
    ready:[['Torso',-.07,-.38,0],['UpperArmL',-1.12,.34,.62],['LowerArmL',-.31,-.21,0],['UpperArmR',-.85,.67,-.64],['LowerArmR',-.96,.13,-.32]],
    contact:[['Torso',.13,-.24,.06],['UpperArmL',-1.18,.34,.54],['LowerArmL',-.17,-.18,0],['UpperArmR',-.42,.8,-.81],['LowerArmR',-.37,.21,-.48]],
  },
  retreat: {
    ready:[['Torso',.33,.06,0],['UpperArmL',-.34,.06,.36],['UpperArmR',.3,.09,-.43]],
    contact:[['Torso',-.4,.13,-.14],['UpperArmL',.28,.22,.71],['UpperArmR',-.22,-.31,-.68]],
  },
  runeLock: {
    ready:[['Torso',-.15,-.34,0],['UpperArmL',-.55,.1,.24],['UpperArmR',-.42,.15,-.35],['LowerArmR',-.68,0,.15]],
    contact:[['Torso',.15,.42,0],['UpperArmL',-1.42,.09,.16],['LowerArmL',-.35,0,0],['UpperArmR',-.95,-.22,.21]],
  },
  frost: {
    ready:[['Torso',-.2,0,0],['UpperArmL',-1.1,.12,.65],['UpperArmR',-1.12,-.14,-.65]],
    contact:[['Torso',.4,0,0],['UpperArmL',-.37,.35,.72],['UpperArmR',-.35,-.3,-.56]],
  },
  flare: {
    ready:[['Torso',-.21,-.35,0],['UpperArmR',-1.75,0,-.8],['LowerArmR',-.54,0,0],['UpperArmL',-1.05,0,.38]],
    contact:[['Torso',.36,.41,0],['UpperArmR',-1.25,0,.48],['UpperArmL',-.72,0,-.24]],
  },
  ward: {
    ready:[['UpperArmL',-.95,.5,-.05],['LowerArmL',-1.12,0,.33],['UpperArmR',-.34,0,-.66]],
    contact:[['Torso',-.2,0,0],['UpperArmL',-1.54,.21,.56],['UpperArmR',-1.33,-.18,-.56]],
  },
  siphon: {
    ready:[['UpperArmL',-1.32,.19,.28],['LowerArmL',-.71,0,.08]],
    contact:[['Torso',-.2,-.25,0],['UpperArmL',-.74,.41,.13],['LowerArmL',-1.26,0,.31]],
  },
}

export class AbilityAnimation {
  private readonly bones: {name:Bone; bone:T.Object3D; base:T.Quaternion}[] = []
  private posed = false
  private readonly ready = new T.Quaternion()
  private readonly impact = new T.Quaternion()
  private readonly rotation = new T.Euler()

  constructor(model: T.Object3D) {
    for(const name of anchors) {
      const bone = model.getObjectByName(name)
      if (bone) this.bones.push({name,bone,base:new T.Quaternion()})
    }
  }

  restore() {
    if (!this.posed) return
    for(const {bone,base} of this.bones) bone.quaternion.copy(base)
    this.posed = false
  }

  draw(id: AbilityId, age: number) {
    const {impact,duration} = abilities[id]
    const profile = poses[id]
    const contactStart = impact*.66
    this.posed = true
    for(const {name,bone,base} of this.bones) {
      base.copy(bone.quaternion)
      const ready = profile.ready.find(turn=>turn[0]===name)
      const strike = profile.contact.find(turn=>turn[0]===name)
      this.ready.setFromEuler(ready ? this.rotation.set(ready[1],ready[2],ready[3]) : this.rotation.set(0,0,0))
      this.impact.setFromEuler(strike ? this.rotation.set(strike[1],strike[2],strike[3]) : this.rotation.set(0,0,0))
      if (age < contactStart) {
        this.impact.identity().slerp(this.ready,T.MathUtils.smoothstep(age,0,contactStart))
      } else if (age < impact) {
        this.impact.copy(this.ready.slerp(this.impact,T.MathUtils.smoothstep(age,contactStart,impact)))
      } else {
        this.ready.identity()
        this.impact.slerp(this.ready,T.MathUtils.smoothstep(age,impact,duration))
      }
      bone.quaternion.multiply(this.impact)
    }
  }
}
