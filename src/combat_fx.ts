import * as T from 'three'
import { abilities, abilityAreas, type AbilityId } from './abilities.ts'
import { floor, strikeContact, type Action, type Arrow, type Feedback, type Point } from './world.ts'
import { meleeContactPoint, type MeleeImpactProfile } from './vendor/melee_contact.ts'

const particle = new T.OctahedronGeometry(1, 0)
const shaft = new T.CylinderGeometry(1, 1, 1, 6, 1, true)
const halo = new T.RingGeometry(.91, 1, 48)
const sweepArc = new T.RingGeometry(3.55,abilityAreas.sweep,38,1,-abilityAreas.sweepHalfAngle,abilityAreas.sweepHalfAngle*2)
  .rotateX(-Math.PI/2)
const angles = [0.23, 1.13, 2.18, 3.21, 4.23, 5.26]
const up = new T.Vector3(0, 1, 0)
const origin = new T.Vector3()
const end = new T.Vector3()
const next = new T.Vector3()
const delta = new T.Vector3()
const contact = { x: 0, y: 0, z: 0 }
const slash: MeleeImpactProfile = {
  height: .56, style: 'edge', angle: -.58, span: 1.32, width: .06, force: 1, contacts: 1, bleeding: false,
}

function material() {
  return new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })
}

type Glint = T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>

function point(mesh: Glint, x: number, y: number, z: number, size: number, stretch = 1) {
  mesh.position.set(x, y, z)
  mesh.scale.set(size, size * stretch, size * .76)
  mesh.visible = true
}

function segment(mesh: Glint, from: T.Vector3, to: T.Vector3, width: number) {
  delta.subVectors(to, from)
  const length = delta.length()
  if (length < .001) { mesh.visible = false; return }
  mesh.position.copy(from).addScaledVector(delta, .5)
  mesh.quaternion.setFromUnitVectors(up, delta.multiplyScalar(1 / length))
  mesh.scale.set(width, length, width)
  mesh.visible = true
}

class Effect {
  readonly group = new T.Group()
  private tint = material()
  private accent = material()
  private ring = new T.Mesh(halo, this.tint)
  private arc = new T.Mesh(sweepArc,this.tint)
  private lights = angles.map((_, i) => new T.Mesh(particle, i % 3 ? this.tint : this.accent))
  private beams = angles.map((_, i) => new T.Mesh(shaft, i % 3 ? this.tint : this.accent))

  constructor() {
    this.ring.rotation.x = -Math.PI / 2
    this.group.add(this.ring,this.arc, ...this.lights, ...this.beams)
    this.group.renderOrder = 3
  }

  draw(event: Feedback, hero: Point, anchor: T.Vector3, reduced: boolean) {
    this.group.visible = true
    const t = 1 - event.ttl / event.duration
    const fade = 1 - t
    const motion = reduced ? .24 : t
    const { yaw } = event
    const { x, z } = event.kind === 'heal' ? hero : event
    const y = floor(x, z)
    this.ring.visible = this.arc.visible = false
    for (const mesh of this.lights) mesh.visible = false
    for (const mesh of this.beams) mesh.visible = false
    this.tint.opacity = Math.min(.92, fade * 1.4)
    this.accent.opacity = Math.min(1, fade * 1.8)

    switch (event.kind) {
      case 'strike':
      case 'hurt': {
        const struck = event.kind === 'strike'
        this.tint.color.setHex(struck ? 0xffc674 : 0xe67459)
        this.accent.color.setHex(0xffecd4)
        this.tint.opacity *= 1 - t * .47
        const cos = Math.cos(yaw)
        const sin = Math.sin(yaw)
        const span = .66 + motion * .35
        for (let i = 0; i <= 4; i++) {
          meleeContactPoint(slash, i / 4, 0, 0, contact)
          next.set(x + (contact.x * cos + contact.z * sin) * span,
            y + event.height + contact.y * span,
            z + (-contact.x * sin + contact.z * cos) * span)
          if (i) segment(this.beams[i - 1], end, next, .038 * fade + .008)
          end.copy(next)
        }
        for (const [i, mesh] of this.lights.entries()) {
          const a = angles[i] + yaw
          const radius = .18 + motion * (i % 2 ? .91 : 1.25)
          point(mesh, x + Math.cos(a) * radius, y + event.height + Math.sin(a) * radius * .69 + motion * .2,
            z + Math.sin(a) * radius, .067 * fade + .014, 1.9)
          mesh.rotation.z = -a
        }
        break
      }
      case 'sweep': {
        this.tint.color.setHex(0xf7cd84)
        this.tint.opacity *= .72
        this.arc.visible = true
        this.arc.position.set(x,y+.34,z)
        this.arc.rotation.y = yaw-Math.PI/2
        this.arc.scale.setScalar(reduced ? 1 : .79+Math.min(1,t*3)*.21)
        break
      }
      case 'counter':
      case 'heavy':
      case 'mark':
      case 'trap':
      case 'banner':
      case 'retreat': {
        const hues = {counter:0xff984d,heavy:0xd9a2ff,mark:0xba84f7,trap:0x9bd06f,banner:0xfdd680,retreat:0xbcebf2}
        this.tint.color.setHex(hues[event.kind])
        this.accent.color.setHex(0xffedc4)
        const vertical = event.kind==='mark'||event.kind==='counter'||event.kind==='heavy'
        const height = vertical ? event.height : .07
        const base = event.kind==='banner' ? 1.21 : event.kind==='mark' ? .61 : .48
        this.ring.position.set(x,y+height,z)
        this.ring.rotation.set(vertical ? 0 : -Math.PI/2,vertical?yaw:0,0,'YXZ')
        this.ring.scale.setScalar(base+motion*.8)
        this.ring.visible = true
        for(const [i,mesh] of this.lights.entries()) {
          const angle=angles[i]+yaw
          const radius=base*(.55+motion*.75)
          point(mesh,x+Math.cos(angle)*radius,y+height+Math.sin(angle)*radius*.72+motion*.2,
            z+Math.sin(angle)*radius,.049*fade+.018,event.kind==='trap'?3.4:1.75)
          mesh.rotation.set(.16,yaw,angle)
        }
        break
      }
      case 'frost':
      case 'cinder': {
        const frost=event.kind==='frost'
        this.tint.color.setHex(frost?0x8be4fc:0xff9358)
        this.accent.color.setHex(frost?0xd4faff:0xffdd9d)
        for(const [i,mesh] of this.lights.entries()) {
          const angle=angles[i]+yaw
          const radius=(.18+motion*.78)*(frost?4.5:3)
          const px=x+Math.cos(angle)*radius, pz=z+Math.sin(angle)*radius
          point(mesh,px,floor(px,pz)+.16+motion*(frost?.65:2.1),pz,.14*fade+.03,frost?1.9:3.1)
          mesh.rotation.z=angle
        }
        break
      }
      case 'siphon': {
        this.tint.color.setHex(0x61ffd7)
        this.accent.color.setHex(0xf6fff4)
        const from=event.from!
        origin.set(x,y+event.height,z)
        end.set(from.x,floor(from.x,from.z)+1.2,from.z)
        for(let i=0;i<angles.length;i++){
          const phase=Math.min(1,motion*1.35+i*.10)
          next.copy(origin).lerp(end,phase)
          next.y+=Math.sin(Math.PI*phase)*.72
          point(this.lights[i],next.x,next.y,next.z,.15-.009*i,1.65)
          if(i)segment(this.beams[i-1],this.lights[i-1].position,next,.024*fade)
        }
        break
      }
      case 'shot': {
        this.tint.color.setHex(event.kit==='mage'?0xffa35c:0x54d7ef)
        this.accent.color.setHex(0xddfeff)
        for(const [i,mesh] of this.lights.entries()) {
          const angle=angles[i]+yaw
          const radius=.07+motion*.78
          point(mesh,x+Math.cos(angle)*radius,y+event.height+Math.sin(angle)*radius*.56,z+Math.sin(angle)*radius,.038*fade+.012,1.9)
          mesh.rotation.z = angle
        }
        break
      }
      case 'brace':
      case 'snare': {
        const brace = event.kind === 'brace'
        this.tint.color.setHex(brace ? 0xf6ba67 : 0x89b961)
        this.accent.color.setHex(brace ? 0xffe6a8 : 0xd7e9ad)
        this.ring.visible = true
        this.ring.position.set(x,y+(brace ? 1.07 : .06),z)
        this.ring.rotation.set(brace ? 0 : -Math.PI/2,brace ? yaw : 0,0,'YXZ')
        if(brace) this.ring.position.addScaledVector(next.set(Math.sin(yaw),0,Math.cos(yaw)),.5)
        this.ring.scale.setScalar((brace ? .49 : .65)+motion*.52)
        for(const [i,mesh] of this.lights.entries()) {
          const angle=angles[i]+motion*.7
          const radius = .43+motion*.23
          point(mesh,x+Math.cos(angle)*radius,y+(brace ? .74 : .08)+motion*.42,z+Math.sin(angle)*radius,.048*fade+.014,brace ? 2 : 3.5)
          mesh.rotation.set(.22,yaw,angle*.45)
        }
        break
      }
      case 'seal':
      case 'break': {
        const interrupted = event.kind === 'break'
        const guard = event.kit === 'guardian'
        const scout = event.kit === 'scout'
        this.tint.color.setHex(guard ? 0xf6ae6e : scout ? 0xc696ff : interrupted ? 0x8ff3e5 : 0x68d1ef)
        this.accent.color.setHex(interrupted || guard ? 0xffdfaa : 0xc6fff8)
        const from = event.from
        const target = next.set(x, y + event.height, z)
        if (from && (!event.kit || event.kit==='mage') && t < .42) {
          origin.set(from.x,floor(from.x,from.z)+1.45,from.z)
          if (anchor.distanceToSquared(origin)<8) origin.copy(anchor)
          const distance = origin.distanceTo(target)
          const wiggle = Math.min(.28, distance * .075)
          const blast = 1 - t / .42
          end.copy(origin)
          for (const [i, mesh] of this.beams.entries()) {
            const u = (i + 1) / this.beams.length
            const slip = Math.sin(u * 21) * Math.sin(Math.PI * u) * wiggle
            const tip = this.lights[0].position.copy(origin).lerp(target, u)
            tip.x += Math.cos(yaw) * slip
            tip.y += slip * .63
            tip.z -= Math.sin(yaw) * slip
            segment(mesh, end, tip, (interrupted ? .064 : .045) * blast + .015)
            end.copy(tip)
          }
        }
        for (const [i, mesh] of this.lights.entries()) {
          const angle = angles[i] + yaw + motion * .95
          const radius = .23 + motion * (interrupted ? 1.75 : 1.18)
          point(mesh, x + Math.cos(angle) * radius, y + event.height + Math.sin(angle) * radius * .74,
            z + Math.sin(angle) * radius, (interrupted ? .13 : .09) * fade + .02, 2.1)
          mesh.rotation.set(.45, yaw, angle)
        }
        if (interrupted || guard || event.kit==='mage') {
          this.ring.visible = true
          this.ring.position.set(x, y + event.height, z)
          this.ring.rotation.set(0, yaw, motion * .45)
          this.ring.scale.setScalar(event.kit==='mage' ? 1.25-motion*.63 : .54 + motion * .82)
        }
        break
      }
      case 'mend': {
        const caster = event.from!
        origin.set(caster.x,floor(caster.x,caster.z)+1.15,caster.z)
        end.set(x,y+event.height,z)
        this.tint.color.setHex(0xe293ff)
        this.accent.color.setHex(0xffedbb)
        segment(this.beams[0],origin,end,.022 + fade*.026)
        for (const [i,mesh] of this.lights.entries()) {
          next.copy(origin).lerp(end,(motion+i/this.lights.length)%1)
          point(mesh,next.x,next.y,next.z,.065*fade+.02)
        }
        break
      }
      case 'heal':
      case 'light': {
        const heal = event.kind === 'heal'
        this.tint.color.setHex(heal ? 0x79ddb0 : 0xffb96e)
        this.accent.color.setHex(heal ? 0xd8ffbf : 0xffe9b5)
        this.ring.visible = true
        this.ring.position.set(x, y + .07, z)
        this.ring.rotation.set(-Math.PI / 2, 0, 0)
        this.ring.scale.setScalar(.56 + motion * .55)
        for (const [i, mesh] of this.lights.entries()) {
          const age = Math.min(1, motion * 1.24 + (i % 3) * .105)
          const a = angles[i] + age
          const radius = .71 - age * .39
          point(mesh, x + Math.cos(a) * radius, y + (heal ? .25 : 1.6) + age * 1.65,
            z + Math.sin(a) * radius, .07 * fade + .035, 2.3)
          mesh.rotation.set(0, a, .25)
        }
        break
      }
      case 'roll': {
        this.tint.color.setHex(0xb39b7c)
        this.accent.color.setHex(0xe2c89a)
        this.accent.opacity *= .68
        this.tint.opacity *= .65
        const sin = Math.sin(yaw), cos = Math.cos(yaw)
        for (const [i, mesh] of this.lights.entries()) {
          const side = (i % 2 ? 1 : -1) * (.16 + motion * .52)
          const forward = .21 * i - motion * .45
          const px = x + sin * forward + cos * side
          const pz = z + cos * forward - sin * side
          point(mesh, px, floor(px, pz) + .06 + motion * .42, pz, .086 * fade + .023, .6)
          mesh.rotation.z = i + motion
        }
        break
      }
      case 'miss': break
    }
  }
}

export class CombatEffects {
  private readonly effects: Effect[] = []
  constructor(private readonly scene: T.Scene) {}

  draw(effects: Feedback[], hero: Point, anchor: T.Vector3, reduced: boolean) {
    let count = 0
    for (const event of effects) {
      if (event.kind === 'miss') continue
      let fx = this.effects[count]
      if (!fx) {
        fx = new Effect()
        this.scene.add(fx.group)
        this.effects.push(fx)
      }
      fx.draw(event, hero, anchor, reduced)
      count++
    }
    for (; count < this.effects.length; count++) this.effects[count].group.visible = false
  }
}

const castShapes: Partial<Record<AbilityId,readonly [number,number]>> = {
  runeLock:[0xcfacff,3],frost:[0x99ecff,6],flare:[0xff9a52,5],ward:[0xffdb94,4],siphon:[0xa0ffe2,3],
  sealArrow:[0xb6a5ff,3],draw:[0xffdf83,2],mark:[0xb3ee82,4],
}

export class CastSignal {
  private readonly group=new T.Group()
  private readonly glow=material()
  private readonly motes=angles.map(()=>new T.Mesh(particle,this.glow))
  private readonly loops=[new T.Mesh(halo,this.glow),new T.Mesh(halo,this.glow)]

  constructor(scene:T.Scene){
    this.group.add(...this.motes,...this.loops)
    this.group.visible=false
    scene.add(this.group)
  }

  draw(action:Action|undefined,anchor:T.Vector3,reduced:boolean){
    const id=action?.ability
    const style=id&&castShapes[id]
    this.group.visible=!!(action&&id&&style && action.age<abilities[id].impact)
    if(!action||!id||!style||!this.group.visible)return
    const [color,count]=style
    const fraction=T.MathUtils.clamp(action.age/abilities[id].impact,0,1)
    this.group.position.copy(anchor)
    this.glow.color.setHex(color)
    this.glow.opacity=.28+.64*fraction
    for(const [i,mote] of this.motes.entries()){
      mote.visible=i<count
      const angle=Math.PI*2*i/count+(reduced?0:fraction*1.4)
      const radius=id==='flare'?.24+fraction*.28:.30-fraction*.13
      mote.position.set(radius*Math.cos(angle),radius*Math.sin(angle),0)
      const size=.055+.052*fraction
      mote.scale.set(size,size*(id==='frost'?2.4:1.55),size)
    }
    const showLoops=id==='runeLock'||id==='ward'||id==='frost'
    for(const [i,loop] of this.loops.entries()){
      loop.visible=showLoops
      loop.rotation.set(i*Math.PI/2, i?0:Math.PI*.21,0)
      loop.scale.setScalar((i?.34:.27)*(reduced?1:.75+fraction*.65))
    }
  }
}

export class ArrowEffects {
  private readonly shafts: Glint[] = []
  private readonly shaftGeometry = new T.CylinderGeometry(.026,.013,1,6)
  constructor(private readonly scene: T.Scene) {}

  draw(arrows: readonly Arrow[], reduced: boolean) {
    for(const [i,arrow] of arrows.entries()) {
      let shaft = this.shafts[i]
      if (!shaft) {
        shaft = new T.Mesh(this.shaftGeometry,material())
        shaft.material.opacity = .94
        this.shafts.push(shaft)
        this.scene.add(shaft)
      }
      const {x,y,z} = arrow.position
      const {target} = arrow
      shaft.material.color.setHex(arrow.magic ? 0xffb76b : arrow.skill === 'draw' ? 0xe7b9ff : arrow.skill === 'seal' ? 0xd2a1ff : 0xa2f4ff)
      end.set(x,y,z)
      origin.set(target.x-x,floor(target.x,target.z)+.8-y,target.z-z)
      origin.normalize().multiplyScalar(reduced ? -.25 : arrow.skill==='draw' ? -1.32 : -.7).add(end)
      segment(shaft,origin,end,arrow.magic ? 2.7 : arrow.skill==='draw' ? 1.55 : 1)
    }
    for(let i=arrows.length;i<this.shafts.length;i++) this.shafts[i].visible=false
  }
}

const trailSize = 12
type TrailPoint = { tip: T.Vector3; grip: T.Vector3; time: number }

export class StaffTrail {
  private points: TrailPoint[] = []
  private action?: Action
  private readonly position = new T.BufferAttribute(new Float32Array(trailSize * 2 * 3), 3)
  private readonly alpha = new T.BufferAttribute(new Float32Array(trailSize * 2), 1)
  private readonly geometry = new T.BufferGeometry()
  readonly mesh = new T.Mesh(this.geometry, new T.ShaderMaterial({
    vertexShader: `
      attribute float glow; varying float vGlow;
      void main() { vGlow = glow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: `
      varying float vGlow;
      void main() {
        gl_FragColor = vec4(mix(vec3(1., .33, .08), vec3(1., .92, .64), vGlow), vGlow * .86);
        #include <colorspace_fragment>
      }
    `,
    side: T.DoubleSide, depthWrite: false, transparent: true, toneMapped: false,
  }))

  constructor() {
    const indices = []
    for (let i = 0; i < (trailSize - 1) * 2; i += 2) indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    this.geometry.setIndex(indices)
    this.geometry.setAttribute('position', this.position.setUsage(T.DynamicDrawUsage))
    this.geometry.setAttribute('glow', this.alpha.setUsage(T.DynamicDrawUsage))
    this.mesh.frustumCulled = false
  }

  update(action: Action | undefined, clock: number, rod: T.Object3D, tip: T.Vector3, reduced: boolean) {
    if (action !== this.action) {
      if (action) this.points.length = 0
      this.action = action
    }
    const duration = reduced ? .075 : .18
    while (this.points.length && clock - this.points[0].time > duration) this.points.shift()
    if (action?.skill === 'strike' && action.age > strikeContact * .63 && action.age < .31) {
      const last = this.points.at(-1)
      if (!last || clock - last.time > .015 && last.tip.distanceToSquared(tip) > .0016) {
        const grip = rod.localToWorld(new T.Vector3(0, .11, .034))
        this.points.push({ tip: tip.clone(), grip, time: clock })
        if (this.points.length > trailSize) this.points.shift()
      }
    }
    for (const [i, point] of this.points.entries()) {
      const hot = 1 - (clock - point.time) / duration
      this.position.setXYZ(i * 2, point.tip.x, point.tip.y, point.tip.z)
      end.copy(point.tip).lerp(point.grip, .29 + hot * .43)
      this.position.setXYZ(i * 2 + 1, end.x, end.y, end.z)
      this.alpha.setX(i * 2, hot * (reduced ? .58 : 1))
      this.alpha.setX(i * 2 + 1, hot * .12)
    }
    this.position.needsUpdate = this.alpha.needsUpdate = true
    this.geometry.setDrawRange(0, Math.max(0, this.points.length - 1) * 6)
    this.mesh.visible = this.points.length >= 2
  }

  clear() {
    this.points.length = 0
    this.action = undefined
    this.mesh.visible = false
  }
}
