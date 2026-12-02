import * as T from 'three'
import { frostTiming } from './abilities.ts'
import { isBoss, type Enemy } from './world.ts'

const ring=new T.RingGeometry(.87,1,36).rotateX(-Math.PI/2)
const shard=new T.ConeGeometry(.5,1,5)
const ice=new T.MeshStandardMaterial({color:0x79dfff,emissive:0x195d9a,emissiveIntensity:.75,roughness:.27,metalness:.18})
const tips=new T.MeshBasicMaterial({color:0xccfaff,toneMapped:false})
const rim=new T.MeshBasicMaterial({color:0x7ad8ff,transparent:true,opacity:.87,depthWrite:false,toneMapped:false,side:T.DoubleSide})

export class IceBinding {
  readonly root=new T.Group()
  private readonly footprint=new T.Mesh(ring,rim)
  private readonly crystals=new T.Group()

  constructor(){
    this.root.add(this.footprint,this.crystals)
    this.footprint.position.y=.065
    for(let i=0;i<8;i++){
      const angle=Math.PI*i/4
      const size=i%2?.63:.94
      const base=new T.Mesh(shard,i%3?ice:tips)
      base.position.set(Math.cos(angle)*.58,.44*size,Math.sin(angle)*.56)
      base.scale.set(.36*size,.84*size,.38*size)
      base.rotation.set(Math.sin(angle)*.32,-angle,-Math.cos(angle)*.32)
      this.crystals.add(base)
    }
  }

  update(enemy:Enemy,reduced:boolean){
    const visible=enemy.hp>0 && !!enemy.frosted
    this.root.visible=visible
    if(!visible)return
    const radius=isBoss(enemy.kind)?1.35:enemy.kind==='hound'?.88:.81
    this.footprint.scale.set(radius,1,radius)
    const remaining=enemy.frozen??0
    this.crystals.visible=remaining>0
    if(remaining>0){
      const growth=reduced?1:.18+.82*(1-(1-T.MathUtils.smoothstep(frostTiming.root-remaining,0,.14))**2)
      const thaw=reduced?1:.34+.66*T.MathUtils.smoothstep(remaining,0,.18)
      this.crystals.scale.set(radius,Math.min(growth,thaw),radius)
    }
  }
}
