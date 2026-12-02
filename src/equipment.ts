import * as T from 'three'
import type { Actor } from './artwork.ts'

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

export function mountEquipment(actor: Actor, grip: T.Group) {
  const sword = new T.Group()
  const blade = shape([[-.05,.11],[.05,.11],[.045,.64],[0,.78],[-.045,.64]],.028,.009)
  part(sword,blade,metal,0,0,-.014)
  part(sword,box,darkSteel,0,.39,.021,.022,.52,.008)
  part(sword,box,brass,0,.08,0,.265,.053,.064)
  part(sword,new T.CylinderGeometry(.032,.032,.17,7),leather,0,-.012,0)
  part(sword,stud,brass,0,-.118,0,.046,.039,.037)
  sword.position.copy(grip.position)
  sword.quaternion.copy(grip.quaternion)
  sword.scale.copy(grip.scale)
  grip.parent!.add(sword)

  const attach = (bone: string, root: T.Group, x: number,y: number,z: number) => {
    root.position.set(x,y,z)
    actor.root.add(root)
    actor.root.updateMatrixWorld(true)
    actor.model.getObjectByName(bone)!.attach(root)
  }

  const shield = new T.Group()
  const profile: [number,number][] = [[-.25,.25],[.25,.25],[.22,-.061],[.13,-.24],[0,-.31],[-.13,-.24],[-.22,-.061]]
  part(shield,shape(profile,.036,.015),brass,0,0,0)
  const face: [number,number][] = profile.map(([x,y])=>[x*.89,y*.9])
  part(shield,shape(face,.016,.005),darkSteel,0,0,.038)
  part(shield,stud,metal,0,.015,.083,.086,.092,.044)
  for(const [x,y] of [[-.17,.177],[.17,.177],[-.13,-.12],[.13,-.12]]) {
    part(shield,stud,brass,x,y,.067,.028,.028,.014)
  }
  shield.rotation.y = Math.PI*.32
  const palm = actor.model.getObjectByName('PalmL')!.getWorldPosition(new T.Vector3())
  attach('LowerArmL',shield,palm.x-.20,palm.y+.14,palm.z+.025)

  const helmet = new T.Group()
  const cap = new T.SphereGeometry(.5,11,7,0,Math.PI*2,0,Math.PI*.57)
  part(helmet,cap,darkSteel,0,.03,0,.62,.56,.58)
  part(helmet,new T.CylinderGeometry(.294,.306,.05,12,1,true),brass,0,.015,0,1,1,.91)
  part(helmet,box,metal,0,.14,.245,.052,.23,.053).rotation.x=.38
  for(const side of [-1,1]) {
    const cheek = part(helmet,box,darkSteel,side*.26,-.063,.033,.095,.23,.21)
    cheek.rotation.z=side*.16
  }
  attach('Head',helmet,0,1.71,0)

  const bow = new T.Group()
  const stave: [number,number,number][] = [[0,-.55,0],[.087,-.45,0],[.04,-.29,0],[-.06,-.12,0],[-.095,0,0],[-.07,.15,0],[.018,.33,0],[.091,.50,0],[0,.57,0]]
  for(let index=1;index<stave.length;index++) {
    const nearGrip = index===4 || index===5
    bowRod(bow,stave[index-1],stave[index],nearGrip?.031:.024,nearGrip?leather:walnut)
    if(index<stave.length-1) part(bow,stud,nearGrip?leather:walnut,...stave[index],.025,.027,.025)
  }
  bowRod(bow,stave[0],stave.at(-1)!, .005, linen)
  bow.rotation.y = -.24
  attach('PalmL',bow,palm.x-.025,palm.y,palm.z+.05)

  const quiver = new T.Group()
  part(quiver,new T.CylinderGeometry(.12,.078,.58,8),reed,0,0,0)
  for(const offset of [-.25,.22]) part(quiver,new T.CylinderGeometry(.12,.115,.045,8),leather,0,offset,0)
  for(const [x,z,height] of [[-.05,.017,.19],[.04,.023,.24],[.005,-.033,.3]]) {
    part(quiver,new T.CylinderGeometry(.008,.008,.42,5),walnut,x,.14+height*.56,z)
    part(quiver,box,linen,x,.34+height*.56,z,.055,.101,.015).rotation.z = -.13
  }
  quiver.rotation.z = .38
  attach('Torso',quiver,.17,1.31,-.27)

  return { sword, shield, helmet, bow, quiver }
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
