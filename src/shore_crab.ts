import * as T from 'three'

const shellShape = new T.SphereGeometry(.5, 16, 10, 0, Math.PI*2, 0, Math.PI*.68)
const oval = new T.SphereGeometry(.5, 12, 8)
const limb = new T.CylinderGeometry(.28,.5,1,7)
const blade = new T.ConeGeometry(.5,1,7)
const gem = new T.IcosahedronGeometry(.5,0)
const material = (color:number,roughness=.66) => new T.MeshStandardMaterial({color,roughness})
const reedShell = material(0x885341)
const amberShell = material(0x355d59)
const ridge = material(0xc2864d)
const joint = material(0x362b25)
const pale = material(0xffcb82,.52)
const eye = new T.MeshStandardMaterial({color:0x161b1b,roughness:.27})

function mesh(parent:T.Group,geometry:T.BufferGeometry,mat:T.Material,scale:number[],position:number[]){
  const part=new T.Mesh(geometry,mat)
  part.scale.set(scale[0],scale[1],scale[2])
  part.position.set(position[0],position[1],position[2])
  part.castShadow=part.receiveShadow=true
  parent.add(part)
  return part
}

function segment(parent:T.Group,mat:T.Material,from:T.Vector3,to:T.Vector3,width:number){
  const axis=to.clone().sub(from)
  const part=mesh(parent,limb,mat,[width,axis.length(),width],from.clone().lerp(to,.5).toArray())
  part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
}

export class ShoreCrab {
  readonly root=new T.Group()
  readonly body=new T.Group()
  private readonly legs:{pivot:T.Group; side:number; index:number}[]=[]
  private readonly claws:{pivot:T.Group; finger:T.Group; side:number}[]=[]
  private clock=0
  private down=0

  constructor(heavy:boolean){
    this.root.add(this.body)
    this.body.scale.setScalar(heavy?1.52:1)
    const carapace=heavy?amberShell:reedShell
    mesh(this.body,oval,joint,[1.44,.37,1.08],[0,.32,0])
    mesh(this.body,oval,ridge,[1.56,.31,1.18],[0,.43,.01])
    mesh(this.body,shellShape,carapace,[1.48,.78,1.17],[0,.45,0])
    for(const side of [-1,1]){
      for(let i=0;i<4;i++){
        const pivot=new T.Group()
        pivot.position.set(side*.61,.35,.34-i*.22)
        this.body.add(pivot)
        const knee=new T.Vector3(side*(.33+(i%2)*.08),.09,.12-i*.105)
        const foot=new T.Vector3(side*(.6+(i%2)*.07),-.33,.04-i*.145)
        segment(pivot,carapace,new T.Vector3(),knee,.16)
        segment(pivot,joint,knee,foot,.12)
        this.legs.push({pivot,side,index:i})

        const plate=mesh(this.body,gem,heavy?ridge:carapace,[.25,.25,.51],[side*(.31+i*.082),.72-i*.05,-.03-i*.11])
        plate.rotation.z=-side*.33
      }
      segment(this.body,ridge,new T.Vector3(side*.28,.51,.47),new T.Vector3(side*.39,.69,.59),.095)
      mesh(this.body,oval,pale,[.149,.157,.128],[side*.39,.69,.59])
      mesh(this.body,oval,eye,[.086,.096,.054],[side*.39,.70,.645])
      const pivot=new T.Group()
      pivot.position.set(side*.67,.38,.35)
      this.body.add(pivot)
      segment(pivot,ridge,new T.Vector3(),new T.Vector3(side*.18,.13,.31),.19)
      mesh(pivot,oval,carapace,[.47,.38,.52],[side*.17,.14,.44])
      const fixed=mesh(pivot,blade,carapace,[.27,.39,.27],[side*.29,.14,.72])
      fixed.rotation.set(Math.PI/2,0,side*.4)
      const finger=new T.Group()
      finger.position.set(side*.02,.09,.55)
      pivot.add(finger)
      mesh(finger,blade,ridge,[.25,.44,.24],[-side*.03,.02,.15]).rotation.x=Math.PI/2
      this.claws.push({pivot,finger,side})
    }
    if(heavy){
      for(const x of [-.35,0,.35]){
        const spike=mesh(this.body,gem,pale,[.18,.43,.29],[x,.79,-.14])
        spike.rotation.x=-.28
      }
    }
  }

  animate(name:string,dt:number,speed=1,progress=0){
    this.clock+=dt*(name==='Gallop'?speed*7:2.2)
    this.down=name==='Death'?Math.min(1,this.down+dt*3):0
    const walking=name==='Gallop'
    const wind=name==='Idle_2_HeadLow'
    const snap=name==='Attack'?Math.sin(progress*Math.PI):0
    this.body.position.y=walking?.036*Math.sin(this.clock*2):.014*Math.sin(this.clock)
    this.body.rotation.z=this.down*.83
    for(const {pivot,side,index} of this.legs){
      const phase=this.clock+index*Math.PI+side*Math.PI*.5
      pivot.rotation.y=walking?Math.sin(phase)*.31:0
      pivot.rotation.z=walking?side*Math.max(0,Math.cos(phase))*.18:0
    }
    for(const {pivot,finger,side} of this.claws){
      pivot.rotation.x=wind?.3:-snap*.7
      pivot.rotation.y=side*(wind?.29:-snap*.2)
      finger.rotation.y=side*(wind?-.46:.18+snap*.26)
    }
  }

  dispose() {
    // All crab instances share their geometry and materials.
  }
}
