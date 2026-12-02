import * as T from 'three'
import type { Actor } from './artwork.ts'
import type { HeroRig } from './hero_rig.ts'

const woodBack = new T.MeshStandardMaterial({color:0x624938,roughness:.89})
const bluePaint = new T.MeshStandardMaterial({color:0x293d53,roughness:.74,metalness:.1})
const stitched = new T.MeshStandardMaterial({color:0x9d7751,roughness:.85})
const metal = new T.MeshStandardMaterial({color:0xbac7cd,roughness:.43,metalness:.48})
const darkSteel = new T.MeshStandardMaterial({color:0x426078,roughness:.56,metalness:.28})
const brass = new T.MeshStandardMaterial({color:0xce9350,roughness:.48,metalness:.4})
const walnut = new T.MeshStandardMaterial({color:0x785038,roughness:.78})
const leather = new T.MeshStandardMaterial({color:0x43332a,roughness:.89})
const linen = new T.MeshStandardMaterial({color:0xddd2ae,roughness:.88})
const reed = new T.MeshStandardMaterial({color:0x52705a,roughness:.87})
const box = new T.BoxGeometry(1,1,1)
const stud = new T.IcosahedronGeometry(1,0)

function part(root: T.Group, geometry: T.BufferGeometry, material: T.Material, x: number,y: number,z: number, sx=1,sy=1,sz=1) {
  const mesh = new T.Mesh(geometry,material)
  mesh.position.set(x,y,z)
  mesh.scale.set(sx,sy,sz)
  mesh.castShadow = true
  mesh.receiveShadow = true
  root.add(mesh)
  return mesh
}

function shape(points: [number,number][], depth: number, bevel: number) {
  return new T.ExtrudeGeometry(new T.Shape(points.map(([x,y])=>new T.Vector2(x,y))),
    {depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:1})
}

function bowRod(root: T.Group, a: [number,number,number], b: [number,number,number], radius: number, material: T.Material) {
  const start = new T.Vector3(...a), end = new T.Vector3(...b)
  const direction = end.clone().sub(start)
  const mesh = part(root,new T.CylinderGeometry(radius*.89,radius,direction.length(),6),material,
    (a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize())
}

export function mountEquipment(actor: Actor, rig: HeroRig) {
  const sword = new T.Group()
  const blade = shape([[-.05,.11],[.05,.11],[.045,.64],[0,.78],[-.045,.64]],.028,.009)
  part(sword,blade,metal,0,0,-.014)
  part(sword,box,darkSteel,0,.39,.021,.022,.52,.008)
  part(sword,box,brass,0,.08,0,.265,.053,.064)
  part(sword,new T.CylinderGeometry(.032,.032,.17,7),leather,0,-.012,0)
  part(sword,stud,brass,0,-.118,0,.046,.039,.037)
  actor.root.add(sword)
  sword.name='GuardSword'

  const attach = (bone: string, root: T.Group, x: number,y: number,z: number) => {
    root.position.set(x,y,z)
    actor.root.add(root)
    actor.root.updateMatrixWorld(true)
    actor.model.getObjectByName(bone)!.attach(root)
  }

  const shield = new T.Group()
  shield.name='GuardShield'
  const profile: [number,number][] = [[-.285,.26],[-.245,.32],[.245,.32],[.285,.26],[.262,-.04],[.177,-.24],[0,-.416],[-.177,-.24],[-.262,-.04]]
  part(shield,shape(profile,.033,.014),metal,0,0,0)
  const inset: [number,number][] = profile.map(([x,y])=>[x*.9,y*.91])
  part(shield,shape(inset,.009,.006),bluePaint,0,0,.034)
  part(shield,shape(inset,.014,.005),woodBack,0,0,-.019)
  for(const [x,length] of [[-.115,.48],[.065,.61],[.182,.36]]){
    part(shield,box,leather,x,.038,-.023,.008,length,.01)
  }
  part(shield,stud,darkSteel,.005,.012,.066,.094,.103,.034)
  part(shield,box,stitched,0,-.18,.052,.025,.115,.008)
  for(const [x,y] of [[-.24,.21],[.24,.21],[-.20,-.11],[.20,-.11],[0,-.356]]){
    part(shield,stud,brass,x,y,.048,.024,.024,.018)
  }

  // The strap and the handle lie along the same axis as the forearm.
  const shieldGrip = new T.Vector3(-.155,-.035,-.086)
  for(const y of [-.103,.033]){
    part(shield,box,leather,-.155,y,-.042,.040,.029,.086)
    part(shield,stud,brass,-.155,y,-.025,.024,.024,.016)
  }
  bowRod(shield,[-.155,-.107,-.086],[-.155,.038,-.086],.022,stitched)
  const loop = new T.TorusGeometry(.068,.014,5,14)
  for(const x of [.118,.149,.18]){
    part(shield,loop,leather,x,-.035,-.077).rotation.y=Math.PI/2
  }
  for(const y of [-.107,.036])part(shield,box,stitched,.15,y,-.044,.076,.031,.083)
  actor.root.add(shield)

  const helmet = new T.Group()
  const cap = new T.SphereGeometry(.5,11,7,0,Math.PI*2,0,Math.PI*.57)
  part(helmet,cap,darkSteel,0,.03,0,.62,.56,.58)
  part(helmet,new T.CylinderGeometry(.294,.306,.05,12,1,true),brass,0,.015,0,1,1,.91)
  part(helmet,box,metal,0,.14,.245,.052,.23,.053).rotation.x=.38
  for(const side of [-1,1]) {
    const cheek = part(helmet,box,darkSteel,side*.265,-.067,.06,.062,.166,.167)
    cheek.rotation.z=side*.16
  }
  attach('Head',helmet,0,1.71,0)

  const bow = new T.Group()
  bow.name='ScoutBow'
  const stave: [number,number,number][] = [[0,-.56,-.11],[0,-.47,.025],[0,-.32,.065],[0,-.14,.033],[0,0,0],[0,.15,.035],[0,.34,.075],[0,.50,.017],[0,.58,-.11]]
  for(let index=1;index<stave.length;index++){
    const gripBand=index===4||index===5
    bowRod(bow,stave[index-1],stave[index],gripBand?.033:.022,gripBand?leather:walnut)
    if(index<stave.length-1)part(bow,stud,gripBand?leather:walnut,...stave[index],.025,.027,.025)
  }
  const stringPoint=new T.BufferAttribute(new Float32Array([0,-.56,-.11,0,.02,-.11,0,.58,-.11]),3)
  const string=new T.Line(new T.BufferGeometry().setAttribute('position',stringPoint),new T.LineBasicMaterial({color:0xf4ddaf}))
  string.frustumCulled=false
  bow.add(string)
  const arrow=new T.Group()
  bowRod(arrow,[0,0,0],[0,0,.68],.008,walnut)
  part(arrow,stud,metal,0,0,.7,.027,.019,.058)
  part(arrow,box,linen,0,0,.065,.028,.008,.075)
  bow.add(arrow)
  actor.root.add(bow)

  const quiver = new T.Group()
  part(quiver,new T.CylinderGeometry(.12,.078,.58,8),reed,0,0,0)
  for(const offset of [-.25,.22]) part(quiver,new T.CylinderGeometry(.12,.115,.045,8),leather,0,offset,0)
  for(const [x,z,height] of [[-.05,.017,.19],[.04,.023,.24],[.005,-.033,.3]]) {
    part(quiver,new T.CylinderGeometry(.008,.008,.42,5),walnut,x,.14+height*.56,z)
    part(quiver,box,linen,x,.34+height*.56,z,.055,.101,.015).rotation.z = -.13
  }
  quiver.rotation.z = -.45
  quiver.name='ScoutHarness'
  const harness = new T.Group()
  for (const [x,y,z,rotation,length] of [[-.15,1.21,.244,-.53,.39],[.016,.944,.215,-.53,.27],[-.226,1.366,.05,0,.17],[-.18,1.28,-.22,.47,.29],[.005,1.045,-.265,.47,.30]]) {
    const belt = part(harness,box,leather,x,y,z,.077,length,.038)
    belt.rotation.z = rotation
  }
  part(harness,box,brass,-.11,1.205,.269,.092,.081,.017).rotation.z=-.53
  attach('Torso',harness,0,0,0)
  attach('Torso',quiver,.14,1.29,-.29)

  const palm=new T.Vector3()
  const elbow=new T.Vector3()
  const right=new T.Vector3()
  const axis=new T.Vector3()
  const normal=new T.Vector3()
  const localUp=new T.Vector3()
  const handAxis=new T.Vector3()
  const offset=new T.Vector3()
  const pose=new T.Matrix4()
  const up=new T.Vector3(0,1,0)
  const forward=new T.Vector3(0,0,1)
  function draw(guard:boolean, state: ReturnType<HeroRig['draw']>) {
    harness.visible=!guard
    rig.localPosition(rig.left,palm)
    rig.localPosition(rig.leftElbow,elbow)
    rig.localPosition(rig.right,right)
    if(guard){
      axis.subVectors(elbow,palm).normalize()
      normal.copy(state.shieldNormal).addScaledVector(axis,-state.shieldNormal.dot(axis))
      if(normal.lengthSq()<.01) normal.set(0,0,1).addScaledVector(axis,-axis.z)
      normal.normalize()
      localUp.crossVectors(normal,axis).normalize()
      pose.makeBasis(axis,localUp,normal)
      shield.quaternion.setFromRotationMatrix(pose)
      // Center the grip slightly past the wrist, while the strap tracks the forearm.
      handAxis.copy(axis).negate().addScaledVector(localUp,-.34).normalize()
      palm.addScaledVector(handAxis,.062)
      rig.orientHand(rig.left,handAxis,normal)
      shield.position.copy(palm).sub(offset.copy(shieldGrip).applyQuaternion(shield.quaternion))

      handAxis.set(-.55,-.16,.65).normalize()
      normal.crossVectors(handAxis,state.weaponDirection).normalize()
      rig.orientHand(rig.right,handAxis,normal)
      sword.position.copy(right).addScaledVector(handAxis,.067)
      sword.quaternion.setFromUnitVectors(up,axis.copy(state.weaponDirection).normalize())
    }else{
      normal.copy(state.weaponDirection).normalize()
      axis.crossVectors(up,normal).normalize()
      localUp.crossVectors(normal,axis)
      pose.makeBasis(axis,localUp,normal)
      bow.quaternion.setFromRotationMatrix(pose)
      handAxis.copy(normal).addScaledVector(localUp,-.19)
      rig.orientHand(rig.left,handAxis,axis)
      bow.position.copy(palm).addScaledVector(handAxis,.065)
      rig.orientHand(rig.right,normal,axis.negate())
      right.addScaledVector(normal,.065)
      bow.worldToLocal(actor.root.localToWorld(right))
      const pull=state.string
      const x=right.x*pull
      const y=T.MathUtils.lerp(.02,right.y,pull)
      const z=T.MathUtils.lerp(-.11,Math.min(-.11,right.z),pull)
      stringPoint.setXYZ(1,x,y,z)
      stringPoint.needsUpdate=true
      arrow.position.set(x,y,z)
      arrow.quaternion.setFromUnitVectors(forward,offset.set(.015-x,.062-y,-z).normalize())
      arrow.visible=pull>.06
    }
  }

  return { sword, shield, helmet, bow, quiver, harness, draw }
}

const ashwood = new T.MeshStandardMaterial({color:0x5b463e,roughness:.89})
const ashGem = new T.MeshStandardMaterial({color:0xe392f7,emissive:0xa52ac0,emissiveIntensity:.65,roughness:.53})
const staffRod = new T.CylinderGeometry(.031,.039,1.16,7)
const gemSeat = new T.CylinderGeometry(.068,.038,.15,6)

export function mountCasterStaff(actor: Actor) {
  const staff = new T.Group()
  part(staff,staffRod,ashwood,0,.14,0)
  part(staff,gemSeat,brass,0,.73,0)
  part(staff,stud,ashGem,0,.86,0,.109,.147,.101)
  const palm = actor.model.getObjectByName('PalmR')!
  actor.root.updateMatrixWorld(true)
  staff.position.copy(palm.getWorldPosition(new T.Vector3()))
  staff.position.z += .06
  actor.root.add(staff)
  palm.attach(staff)
}
