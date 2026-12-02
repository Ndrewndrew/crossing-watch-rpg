import * as T from 'three'
import { abilities } from './abilities.ts'
import type { Kit } from './combat_kits.ts'
import { actionLength, strikeContact, type Action } from './world.ts'

type XYZ = readonly [number,number,number]
type Pose = {left:XYZ; right:XYZ; blade:XYZ; shield:XYZ; drop:number; push:number; step:number}
const guardRest: Pose = {
  left:[.29,.87,.27],right:[-.38,.79,.07],blade:[-.35,-.73,.46],shield:[.96,.02,.28],drop:0,push:0,step:0,
}
const guardReady: Pose = {
  left:[.095,1.08,.43],right:[-.43,.91,.22],blade:[-.14,.78,.62],shield:[.10,.01,1],drop:.075,push:.015,step:.20,
}
const guardBack: Pose = {
  left:[.17,1.01,.36],right:[-.40,.93,-.16],blade:[-.84,.48,-.50],shield:[.31,.04,1],drop:.09,push:-.07,step:.20,
}
const guardCut: Pose = {
  left:[.21,1,.34],right:[-.16,.98,.50],blade:[.76,.08,.72],shield:[.19,.04,1],drop:.08,push:.08,step:.24,
}
const bashBack: Pose = {
  left:[.19,1.02,.37],right:[-.39,.76,.06],blade:[-.35,-.69,.55],shield:[.06,.01,1],drop:.10,push:-.09,step:.18,
}
const bashHit: Pose = {
  left:[.10,1.10,.66],right:[-.39,.75,.07],blade:[-.40,-.68,.54],shield:[.03,-.01,1],drop:.13,push:.17,step:.37,
}
const blockHit: Pose = {
  left:[.075,1.24,.42],right:[-.38,.88,.13],blade:[-.35,.25,.75],shield:[.04,.04,1],drop:.12,push:-.045,step:.23,
}
const scoutRest: Pose = {
  left:[.38,.73,.11],right:[-.39,.72,.08],blade:[.10,-.58,1],shield:[0,0,1],drop:0,push:0,step:0,
}
const scoutReady: Pose = {
  left:[.39,.94,.33],right:[-.23,.88,.29],blade:[.24,-.31,1],shield:[0,0,1],drop:.055,push:.015,step:.17,
}
const scoutNock: Pose = {
  left:[.32,1.27,.55],right:[.19,1.24,.35],blade:[-.11,.07,1],shield:[0,0,1],drop:.072,push:.01,step:.20,
}
const scoutDraw: Pose = {
  left:[.28,1.28,.61],right:[.07,1.33,.06],blade:[-.18,.07,1],shield:[0,0,1],drop:.084,push:.025,step:.23,
}
const scoutRelease: Pose = {
  left:[.29,1.24,.60],right:[-.08,1.34,-.03],blade:[-.15,.04,1],shield:[0,0,1],drop:.08,push:.025,step:.23,
}

type Chain = {upper:T.Object3D; lower:T.Object3D; end:T.Object3D; tip:T.Object3D; a:number; b:number}
const interpolate = T.MathUtils.lerp
const ease = (n:number) => T.MathUtils.smoothstep(n,0,1)

export function rigMotion(kit:Kit|undefined, action:Action|undefined) {
  if(!kit || kit==='mage' || !action) return
  const {ability,skill}=action
  if(kit==='scout') return skill==='strike'||skill==='seal'||ability==='draw'?'shot':undefined
  if(ability==='bash'||!ability&&skill==='seal') return 'bash'
  if(ability==='parry'||!ability&&skill==='tactic') return 'block'
  if(skill==='strike'||ability==='counter'||ability==='sweep') return 'sword'
}

export class HeroRig {
  readonly left: T.Object3D
  readonly right: T.Object3D
  readonly leftElbow: T.Object3D
  readonly torso: T.Object3D
  private readonly body: T.Object3D
  private readonly armL: Chain
  private readonly armR: Chain
  private readonly legL: Chain
  private readonly legR: Chain
  private readonly originals: {bone:T.Object3D; q:T.Quaternion; p:T.Vector3}[]
  private readonly inverseRoot = new T.Matrix4()
  private readonly rootRotation = new T.Quaternion()
  private readonly from = new T.Vector3()
  private readonly to = new T.Vector3()
  private readonly parentRotation = new T.Quaternion()
  private readonly worldRotation = new T.Quaternion()
  private readonly localRotation = new T.Quaternion()
  private readonly axes = new T.Matrix4()
  private readonly elbow = new T.Vector3()
  private readonly shoulder = new T.Vector3()
  private readonly current = new T.Vector3()
  private readonly direction = new T.Vector3()
  private readonly bend = new T.Vector3()
  private readonly goal = new T.Vector3()
  private readonly temporary = new T.Vector3()
  private readonly shieldNormal = new T.Vector3()
  private readonly bladeDirection = new T.Vector3()
  private readonly lTarget = new T.Vector3()
  private readonly rTarget = new T.Vector3()
  private readonly armPole = new T.Vector3()
  private applied = false
  private readyMix = 0

  constructor(private readonly root:T.Object3D, model:T.Object3D) {
    const bone = (name:string) => {
      const result = model.getObjectByName(name)
      if(!result) throw new Error('KnightCharacter has no '+name+' rig joint')
      return result
    }
    const chain = (top:string,next:string,end:string,tip=end):Chain => {
      const upper=bone(top), lower=bone(next)
      const position=lower.getWorldPosition(new T.Vector3())
      return {upper,lower,end:bone(end),tip:bone(tip),a:upper.getWorldPosition(new T.Vector3()).distanceTo(position),
        b:bone(tip).getWorldPosition(new T.Vector3()).distanceTo(position)}
    }
    this.body=bone('Body')
    this.torso=bone('Torso')
    this.armL=chain('UpperArmL','LowerArmL','PalmL')
    this.armR=chain('UpperArmR','LowerArmR','PalmR')
    this.legL=chain('UpperLegL','LowerLegL','FootL','LowerLegL_end')
    this.legR=chain('UpperLegR','LowerLegR','FootR','LowerLegR_end')
    this.left=this.armL.end
    this.right=this.armR.end
    this.leftElbow=this.armL.lower
    const joints=[this.body,this.torso,
      ...[this.armL,this.armR,this.legL,this.legR].flatMap(({upper,lower,end})=>[upper,lower,end])]
    this.originals=joints.map(bone=>({bone,q:bone.quaternion.clone(),p:bone.position.clone()}))
  }

  restore() {
    if(!this.applied) return
    for(const {bone,q,p} of this.originals) {
      bone.quaternion.copy(q)
      bone.position.copy(p)
    }
    this.applied=false
  }

  reset() { this.readyMix=0 }

  localPosition(bone:T.Object3D,out:T.Vector3) {
    return bone.getWorldPosition(out).applyMatrix4(this.inverseRoot)
  }

  private aim(bone:T.Object3D,child:T.Object3D,target:T.Vector3) {
    this.localPosition(bone,this.from)
    this.localPosition(child,this.current).sub(this.from).normalize()
    this.to.subVectors(target,this.from).normalize()
    this.localRotation.setFromUnitVectors(this.current,this.to)
    bone.getWorldQuaternion(this.worldRotation)
    this.worldRotation.premultiply(this.localRotation
      .premultiply(this.rootRotation).multiply(this.parentRotation.copy(this.rootRotation).invert()))
    bone.parent!.getWorldQuaternion(this.parentRotation).invert()
    bone.quaternion.copy(this.parentRotation.multiply(this.worldRotation))
  }

  private solve(chain:Chain,target:T.Vector3,pole:T.Vector3) {
    const {upper,lower,end,tip,a,b}=chain
    this.localPosition(upper,this.shoulder)
    this.direction.subVectors(target,this.shoulder)
    const length=T.MathUtils.clamp(this.direction.length(),Math.abs(a-b)+.004,a+b-.004)
    this.direction.normalize()
    this.bend.subVectors(pole,this.shoulder).addScaledVector(this.direction,-this.bend.dot(this.direction)).normalize()
    const offset=(length*length+a*a-b*b)/(2*length)
    this.elbow.copy(this.shoulder).addScaledVector(this.direction,offset).addScaledVector(this.bend,Math.sqrt(Math.max(0,a*a-offset*offset)))
    this.goal.copy(this.shoulder).addScaledVector(this.direction,length)
    this.aim(upper,lower,this.elbow)
    this.aim(lower,tip,this.goal)
    if(tip!==end) this.setLocalPosition(end,this.goal)
  }

  private setLocalPosition(bone:T.Object3D,position:T.Vector3) {
    this.temporary.copy(position).applyMatrix4(this.root.matrixWorld)
    bone.parent!.worldToLocal(this.temporary)
    bone.position.copy(this.temporary)
  }

  orientHand(hand:T.Object3D,y:T.Vector3,normal:T.Vector3) {
    // The exported hands use +Y along the fingers.
    this.from.copy(y).normalize()
    this.to.copy(normal).addScaledVector(this.from,-normal.dot(this.from)).normalize()
    this.current.crossVectors(this.from,this.to).normalize()
    this.axes.makeBasis(this.current,this.from,this.to)
    this.worldRotation.setFromRotationMatrix(this.axes).premultiply(this.rootRotation)
    hand.parent!.getWorldQuaternion(this.parentRotation).invert()
    hand.quaternion.copy(this.parentRotation.multiply(this.worldRotation))
  }

  draw(kit:Kit, action:Action|undefined, ready:boolean, stride:number, dt:number, braced=false) {
    this.root.updateWorldMatrix(true,false)
    this.inverseRoot.copy(this.root.matrixWorld).invert()
    this.root.getWorldQuaternion(this.rootRotation)
    for(const {bone,q,p} of this.originals){q.copy(bone.quaternion);p.copy(bone.position)}
    this.applied=true
    const guard=kit==='guardian'
    const factor=dt===0?1:1-Math.exp(-dt*17)
    this.readyMix=interpolate(this.readyMix,ready?1:0,factor)
    const rest=guard?guardRest:scoutRest
    const stance=guard?braced?blockHit:guardReady:scoutReady
    let a=rest,b=stance,t=this.readyMix
    const id=action?.ability
    const motion=rigMotion(kit,action)
    const bash=motion==='bash', block=motion==='block', sword=motion==='sword', shot=motion==='shot'
    let string=0
    if(action&&motion){
      const hit=id?abilities[id].impact:action.skill==='strike'?strikeContact:actionLength[action.skill]*.52
      const end=id?abilities[id].duration:actionLength[action.skill]
      const age=action.age
      const wind=shot?scoutNock:bash?bashBack:block?guardReady:guardBack
      const contact=shot?scoutDraw:bash?bashHit:block?blockHit:guardCut
      if(age<hit*.52){a=stance;b=wind;t=ease(age/(hit*.52))}
      else if(age<hit){a=wind;b=contact;t=ease((age-hit*.52)/(hit*.48))}
      else if(shot&&age<hit+.08){a=contact;b=scoutRelease;t=ease((age-hit)/.08)}
      else {a=shot?scoutRelease:contact;b=stance;const recover=shot?Math.min(end-.01,hit+.08):hit;t=ease((age-recover)/(end-recover))}
      if(shot&&age<hit)string=ease(age/hit)
    }
    const step=interpolate(a.step,b.step,t)
    if(action && !motion){
      this.shieldNormal.set(.68,0,.65)
      this.bladeDirection.set(-.28,-.43,.88)
      return {shieldNormal:this.shieldNormal,weaponDirection:this.bladeDirection,string}
    }
    if(stride<.09||bash||sword||block){
      this.localPosition(this.body,this.goal)
      this.goal.y-=interpolate(a.drop,b.drop,t)
      this.goal.z+=interpolate(a.push,b.push,t)
      this.setLocalPosition(this.body,this.goal)
      this.lTarget.set(.19+step*.12,.01,step)
      this.rTarget.set(-.19-step*.18,.01,-step*.62)
      this.solve(this.legL,this.lTarget,this.armPole.set(.25,.33,.62))
      this.solve(this.legR,this.rTarget,this.armPole.set(-.32,.34,.59))
    }
    const turn=(pose:Pose)=>pose===guardBack?.34:pose===guardCut?-.28:pose===bashHit?-.21:pose===scoutDraw||pose===scoutRelease?.23:pose.step*.36
    this.torso.rotateY(interpolate(turn(a),turn(b),t))
    this.lTarget.fromArray(a.left).lerp(this.goal.fromArray(b.left),t)
    this.rTarget.fromArray(a.right).lerp(this.goal.fromArray(b.right),t)
    this.solve(this.armL,this.lTarget,this.armPole.set(.66,.83,.07))
    this.solve(this.armR,this.rTarget,this.armPole.set(-.64,.85,.04))
    this.shieldNormal.fromArray(a.shield).lerp(this.goal.fromArray(b.shield),t)
    this.bladeDirection.fromArray(a.blade).lerp(this.goal.fromArray(b.blade),t)
    return {shieldNormal:this.shieldNormal,weaponDirection:this.bladeDirection,string}
  }
}
