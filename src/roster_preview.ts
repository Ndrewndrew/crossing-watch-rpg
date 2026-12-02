import * as T from 'three'
import { ClassAvatar, loadClassAvatar } from './class_avatar.ts'
import type { Kit } from './combat_kits.ts'

export function createRosterPreview(canvas:HTMLCanvasElement) {
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true})
  renderer.setSize(canvas.width,canvas.height,false)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.setClearColor(0x263e43)
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(33,canvas.width/canvas.height,.1,15)
  const key=new T.DirectionalLight(0xffdfaa,3.8)
  key.position.set(1,4,3)
  const edge=new T.DirectionalLight(0x9eddeb,2.1)
  edge.position.set(-2,2,-3)
  const podium=new T.Mesh(new T.CylinderGeometry(.8,1,.28,32),new T.MeshStandardMaterial({color:0x5d6160,roughness:.86}))
  podium.position.y=-.14
  scene.add(key,edge,new T.HemisphereLight(0xe5f1ff,0x59644b,2.1),podium)
  let current:ClassAvatar|undefined
  let revision=0
  let angle=.32
  function render(){
    camera.position.set(Math.sin(angle)*4.45,1.66,Math.cos(angle)*4.45)
    camera.lookAt(0,1.03,0)
    renderer.render(scene,camera)
  }
  render()
  return {
    async select(kit:Kit){
      const token=++revision
      const asset=await loadClassAvatar(kit)
      if(token!==revision)return
      if(current){scene.remove(current.root);current.dispose()}
      current=new ClassAvatar(asset,kit)
      scene.add(current.root)
      render()
      canvas.dataset.model=kit
    },
    turn(direction:number){angle+=direction*Math.PI/4;render()},
    dispose(){revision++;current?.dispose();podium.geometry.dispose();podium.material.dispose();renderer.dispose();renderer.forceContextLoss()},
  }
}
