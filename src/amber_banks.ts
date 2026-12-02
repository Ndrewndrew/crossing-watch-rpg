import * as T from 'three'
import type { CameraObstacle } from './camera_clearance.ts'
import { bridge, bridgeX, floor, mira, river, roadX } from './world.ts'

type Instance = {
  position: [number, number, number]
  scale: [number, number, number]
  yaw: number
  color: number
}

function batch(scene: T.Scene, geometry: T.BufferGeometry, instances: Instance[], shadows: boolean) {
  const mesh = new T.InstancedMesh(geometry,new T.MeshStandardMaterial({roughness:.89,flatShading:true}),instances.length)
  const pose = new T.Object3D()
  const color = new T.Color()
  instances.forEach((instance,index)=>{
    pose.position.set(...instance.position)
    pose.scale.set(...instance.scale)
    pose.rotation.y = instance.yaw
    pose.updateMatrix()
    mesh.setMatrixAt(index,pose.matrix)
    mesh.setColorAt(index,color.setHex(instance.color))
  })
  mesh.castShadow = shadows
  mesh.receiveShadow = true
  mesh.computeBoundingSphere()
  scene.add(mesh)
}

export function amberBanks(scene: T.Scene, obstacles: CameraObstacle[]) {
  const trunks: Instance[] = []
  const leaves: Instance[] = []
  const boulders: Instance[] = []
  const reeds: Instance[] = []
  const barkMarks: Instance[] = []
  const gravel: Instance[] = []
  const birches = [
    [-12.2,bridge.max+3.4,6.1],[-10.8,bridge.max+1.6,4.4],
    [8.6,bridge.max+.7,5.7],[10.9,bridge.max+2.1,4.8],
    [-13.7,bridge.min-4.1,5.8],[5.3,bridge.min-2.6,5.5],[7.2,bridge.min-3.1,4.2],
    [-7.3,13.2,5.1],[6.4,16.3,5.4],[8.6,19.5,5.7],[-12.6,24,5.9],[5.3,7.8,4.4],[-14.5,3.8,5.8],
  ]
  const autumn = [0xaa8432,0xc39a33,0xddb64b,0x89752c]
  for(const [index,[x,z,h]] of birches.entries()) {
    const y = floor(x,z)
    obstacles.push({x,z,base:y,top:y+h*.79,radius:.26})
    for(let mark=0;mark<13;mark++) {
      const angle = index*.7+mark*2.39
      const u=(mark+1)/15
      const radius=.19*(1-u*.44)
      barkMarks.push({
        position:[x+Math.sin(angle)*radius,y+h*.78*u,z+Math.cos(angle)*radius],
        scale:[.15+Math.sin(mark*4.4)*.03,.026+u*.026,.022],
        yaw:angle,color:mark%3===0 ? 0x7d6953 : 0x4e4b40,
      })
    }
    trunks.push({position:[x,y+h*.38,z],scale:[.19,h*.81,.18],yaw:index*.73,color:0xdfd5b9})
    for(let cluster=0;cluster<6;cluster++) {
      const angle = cluster*2.39+index
      const spread = cluster===5 ? 0 : h*.17
      const radius = h*(cluster===5 ? .27 : .22)
      leaves.push({
        position:[x+Math.cos(angle)*spread,y+h*(.68+cluster*.048),z+Math.sin(angle)*spread],
        scale:[radius,radius*.73,radius*.86],yaw:angle,color:autumn[(index+cluster)%autumn.length],
      })
    }
  }

  for(const side of [-1,1]) {
    for(let index=0;index<26;index++) {
      const x = bridgeX+(index-12.5)*1.44+Math.sin(index*2.23)*.38
      if(Math.abs(x-bridgeX)<2.9) continue
      const z = river(x)+side*(3.25+Math.cos(index*2.71)*.81)
      const span = .28+(1+Math.sin(index*2.15+side))*.27
      const y=floor(x,z)
      if(span>.61 && Math.abs(z-river(x))>3.38) obstacles.push({x,z,base:y,top:y+span*.43,radius:span*.59})
      boulders.push({position:[x,y+span*.1,z],scale:[span*1.52,span*.7,span],yaw:index*1.77,color:index%4===0 ? 0xa39b88 : 0xc2b498})
      for(let blade=0;blade<5;blade++) {
        const stemX=x+.65+Math.cos(blade*2.23)*.22
        const stemZ=z+side*.48+Math.sin(blade*1.72)*.32
        const height=.15+(1+Math.sin(blade*3.4+index))*.16
        reeds.push({position:[stemX,floor(stemX,stemZ)+height*.44,stemZ],scale:[.027,height,.025],yaw:blade,color:blade%2===0 ? 0x9a8b37 : 0x787830})
      }
    }
  }

  // Two loose edges follow the road from Mira to the landing.
  for(let index=0;index<235;index++) {
    const z=bridge.max+1.6+index*.17
    const side=index%2===0 ? -1 : 1
    const verge=side*(2.44+Math.sin(index*1.98)*.8+Math.cos(index*2.4)*.58)
    const x=roadX(z)+verge
    const height=.15+(1+Math.cos(index*2.81))*.16
    if(Math.hypot(x-mira.x,z-mira.z)<3) continue
    for(let blade=0;blade<4;blade++) {
      const stemX=x+Math.sin(blade*2.07)*.25
      const stemZ=z+Math.cos(blade*1.65)*.22
      reeds.push({position:[stemX,floor(stemX,stemZ)+height*.43,stemZ],
        scale:[.037,height*.91,.026],yaw:blade,color:blade%2===0 ? 0xa19a4d : 0x758139})
    }
    if(index%3===0) gravel.push({position:[x-side*.79,floor(x-side*.79,z)+.019,z],
      scale:[height*.64,height*.18,height*.32],yaw:index*1.77,color:index%4===0 ? 0xa99c82 : 0xbfb28d})
  }

  batch(scene,new T.CylinderGeometry(.56,1,1,7),trunks,true)
  batch(scene,new T.BoxGeometry(1,1,1),barkMarks,false)
  batch(scene,new T.IcosahedronGeometry(1,0),leaves,true)
  const rock = new T.DodecahedronGeometry(1,0)
  batch(scene,rock,boulders,true)
  batch(scene,rock,gravel,false)
  batch(scene,new T.ConeGeometry(1,1,3),reeds,false)
}
