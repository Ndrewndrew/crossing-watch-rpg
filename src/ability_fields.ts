import * as T from 'three'
import { abilities, abilityAreas } from './abilities.ts'
import { floor, type Point, type Trek } from './world.ts'

function zone(radius: number, color: number,thickness=.085) {
  const shape = new T.RingGeometry(radius-thickness,radius,50).rotateX(-Math.PI/2)
  const material = new T.MeshBasicMaterial({color,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide})
  const mesh = new T.Mesh(shape,material)
  mesh.frustumCulled = false
  return mesh
}

function placeZone(mesh: ReturnType<typeof zone>, point: Point,spread=1) {
  const vertices = mesh.geometry.getAttribute('position')
  mesh.position.set(point.x,0,point.z)
  mesh.scale.set(spread,1,spread)
  for(let i=0;i<vertices.count;i++) {
    vertices.setY(i,floor(point.x+vertices.getX(i)*spread,point.z+vertices.getZ(i)*spread)+.048)
  }
  vertices.needsUpdate = true
}

export class AbilityFields {
  private readonly trap = zone(abilityAreas.trap,0x88af57)
  private readonly banner = zone(abilityAreas.banner,0xf4c26c)
  private readonly frost = zone(abilityAreas.frost,0xadf5ff,.34)
  private readonly frostEdge = zone(abilityAreas.frost,0x79cfff,.16)
  private readonly cinder = zone(abilityAreas.burst,0xffa262)
  private readonly stakes = new T.Group()
  private readonly standard = new T.Group()
  private readonly ward = new T.Mesh(new T.SphereGeometry(1,24,16),new T.MeshBasicMaterial({
    color:0xf9bd79,transparent:true,opacity:.22,depthWrite:false,side:T.BackSide,
  }))
  private shownTrap?: Trek['trap']
  private shownBanner?: Trek['banner']

  constructor(scene: T.Scene) {
    const reed = new T.MeshStandardMaterial({color:0x735637,roughness:.89})
    const spike = new T.ConeGeometry(.087,.38,5)
    for(let i=0;i<9;i++){
      const angle=Math.PI*2*i/9
      const peg=new T.Mesh(spike,reed)
      peg.position.set(Math.sin(angle)*1.12,.15,Math.cos(angle)*1.12)
      peg.rotation.set(Math.cos(angle)*.25,angle,Math.sin(angle)*.25)
      this.stakes.add(peg)
    }
    const pole = new T.Mesh(new T.CylinderGeometry(.036,.054,2.1,7),reed)
    pole.position.y=1
    this.standard.add(pole)
    const flag = new T.Shape([
      new T.Vector2(0,0),new T.Vector2(.82,-.075),new T.Vector2(.65,-.26),
      new T.Vector2(.79,-.49),new T.Vector2(0,-.55),
    ])
    const cloth = new T.Mesh(new T.ShapeGeometry(flag),
      new T.MeshStandardMaterial({color:0xa9543a,side:T.DoubleSide,roughness:.86}))
    cloth.position.y=1.89
    this.standard.add(cloth)
    const pin = new T.Mesh(new T.OctahedronGeometry(.12),new T.MeshBasicMaterial({color:0xffd48d}))
    pin.position.y=2.06
    this.standard.add(pin)
    scene.add(this.trap,this.banner,this.frost,this.frostEdge,this.cinder,this.ward,this.stakes,this.standard)
  }

  draw(game: Trek,reduced=false) {
    const {trap,banner} = game
    this.trap.visible=this.stakes.visible=!!trap
    this.banner.visible=this.standard.visible=!!banner
    if(trap) {
      if (this.shownTrap!==trap) {
        placeZone(this.trap,trap)
        this.stakes.position.set(trap.x,floor(trap.x,trap.z),trap.z)
      }
      this.trap.material.opacity=trap.arm>0 ? .4 : .83
    }
    if(banner && this.shownBanner!==banner) {
      placeZone(this.banner,banner)
      this.standard.position.set(banner.x,floor(banner.x,banner.z),banner.z)
      this.standard.rotation.y=.23
    }
    this.ward.visible=game.ward>0 && game.wardCapacity>0
    if(this.ward.visible){
      this.ward.position.set(game.hero.x,floor(game.hero.x,game.hero.z)+1+game.jumpHeight,game.hero.z)
      this.ward.scale.set(.79,1.10,.79)
      this.ward.material.opacity=.08+.12*game.wardCapacity/28
    }
    const frost = game.effects.find(event=>event.kind==='frost')
    this.frost.visible=this.frostEdge.visible=!!frost
    if(frost){
      const age=1-frost.ttl/frost.duration
      const spread=reduced?1:.19+.81*T.MathUtils.smoothstep(age,0,.62)
      placeZone(this.frost,frost,spread)
      placeZone(this.frostEdge,frost)
      this.frost.material.opacity=.86*(1-age)
      this.frostEdge.material.opacity=.62*(1-age)
    }
    const burst = game.action?.ability==='flare' ? game.action : undefined
    const blast = game.effects.find(event=>event.kind==='cinder')
    const center=blast??burst?.ground
    this.cinder.visible=!!center
    if(center){
      placeZone(this.cinder,center)
      this.cinder.material.opacity=blast ? blast.ttl/blast.duration : .30+.62*(burst!.age/abilities.flare.impact)
    }
    this.shownTrap=trap
    this.shownBanner=banner
  }
}
