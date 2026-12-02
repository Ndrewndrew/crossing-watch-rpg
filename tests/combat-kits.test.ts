import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Kit } from '../src/combat_kits.ts'
import { floor, initialSave, mira, Trek, type Enemy, type Skill } from '../src/world.ts'
import type { CameraObstacle } from '../src/camera_clearance.ts'

function fighter(kit: Kit, obstacles: CameraObstacle[] = []) {
  const trek = new Trek({...initialSave,kit,quest:'warden',lit:[true,true,true]},obstacles)
  Object.assign(trek.hero,{x:0,z:13,yaw:0,spirit:60})
  return trek
}

function spawn(trek: Trek, range: number, kind: Enemy['kind'] = 'sentry') {
  const enemy: Enemy = {id:'foe',kind,x:0,z:trek.hero.z+range,hp:100,hpMax:100,yaw:Math.PI,
    stagger:0,ready:12,casts:0,reaction:0,release:0}
  trek.enemies = [enemy]
  trek.selected = enemy.id
  return enemy
}

function step(trek: Trek, ticks = 1, skill?: Skill) {
  for(let i=0;i<ticks;i++) trek.step(.04,{x:0,z:0,skill:i===0 ? skill : undefined})
}

test('seal arrow interrupts on impact and preserves a cast before impact',()=>{
  const trek = fighter('scout')
  const enemy = spawn(trek,9)
  enemy.intent = {kind:'mend',yaw:0,time:1.5}
  step(trek,4,'seal')
  assert.equal(trek.arrows.length,0)
  assert.equal(enemy.intent.kind,'mend')
  step(trek,1)
  assert.equal(trek.arrows.length,1)
  assert.equal(enemy.intent.kind,'mend')
  assert.equal(enemy.hp,100)
  step(trek,10)
  assert.equal(enemy.intent,undefined)
  assert.equal(enemy.hp,66)
  assert.equal(trek.arrows.length,0)
})

test('a blocked seal arrow spends neither Spirit nor cooldown',()=>{
  const z = 17
  const y = floor(0,z)
  const trek = fighter('scout',[{x:0,z,base:y,top:y+3,radius:.8}])
  spawn(trek,8)
  step(trek,1,'seal')
  assert(trek.hero.spirit >= 60)
  assert.equal(trek.cooldowns.seal,0)
  assert.equal(trek.gcd,0)
  assert.equal(trek.arrows.length,0)
})

test('the bow can land attacks beyond sword reach and restores Spirit on impact',()=>{
  const trek = fighter('scout')
  const enemy = spawn(trek,10)
  step(trek,6,'strike')
  assert.equal(enemy.hp,100)
  assert.equal(trek.arrows.length,1)
  step(trek,11)
  assert.equal(enemy.hp,82)
  assert(trek.hero.spirit > 64)
})

test('Iron Guard parries frontal damage in the campaign and leaves rear damage intact',()=>{
  for(const [yaw,expected] of [[0,100],[Math.PI,86]]) {
    const trek = fighter('guardian')
    trek.hero.yaw = yaw
    const enemy = spawn(trek,2,'hound')
    enemy.intent = {kind:'jab',yaw:Math.PI,time:.25}
    step(trek,7,'tactic')
    assert.equal(trek.hero.hp,expected)
    assert.equal(trek.riposte > 0,yaw===0)
  }
})

test('Reed Trap arms and roots a hound in the campaign while bosses stay mobile',()=>{
  for (const kind of ['hound','warden'] as const) {
    const trek = fighter('scout')
    const enemy = spawn(trek,6,kind)
    enemy.stagger = 3
    step(trek,8,'tactic')
    assert(trek.trap && trek.trap.arm>0)
    assert.equal(enemy.rooted,undefined)
    step(trek,18)
    assert.equal(!!enemy.rooted,kind==='hound')
    assert.equal(!!trek.trap,kind==='warden')
  }
})

test('Reed Trap catches an approaching hound before it reaches the Hunter',()=>{
  const trek=fighter('scout')
  const hound=spawn(trek,6,'hound')
  step(trek,25,'tactic')
  assert(hound.rooted)
  assert(hound.z-trek.hero.z>2.65)
  assert(!hound.intent)
})

test('a legal equipment change saves the kit and preserves progress',()=>{
  const trek = new Trek({...initialSave,quest:'hunt',huntKills:1})
  assert(trek.equip('scout'))
  const saved = new Trek(trek.checkpoint)
  assert.equal(saved.kit,'scout')
  assert.equal(saved.huntKills,1)
  Object.assign(trek.hero,{x:mira.x+10,z:mira.z})
  assert.equal(trek.equip('guardian'),false)
})

test('campaign Shield Bash waits for contact and checks cover at impact',()=>{
  const wall={x:.75,z:14.3,base:-1,top:4,radius:.35}
  const trek=fighter('guardian',[wall])
  const caster=spawn(trek,2.4)
  caster.intent={kind:'mend',yaw:0,time:1.5}
  assert.equal(trek.interruptStatus(caster),'ready')
  step(trek,2,'seal')
  assert.equal(caster.hp,100)
  assert.equal(caster.intent?.kind,'mend')
  Object.assign(trek.hero,{x:1.55})
  step(trek,3)
  assert.equal(caster.hp,100)
  assert.equal(caster.intent?.kind,'mend')
})

test('the interrupt prompt accounts for preparation and bolt travel',()=>{
  const guard=fighter('guardian')
  const near=spawn(guard,2.4)
  near.intent={kind:'mend',yaw:0,time:.14}
  assert.equal(guard.interruptStatus(near),'late')
  near.intent.time=.5
  assert.equal(guard.interruptStatus(near),'ready')
  const scout=fighter('scout')
  const far=spawn(scout,12)
  far.intent={kind:'mend',yaw:0,time:.5}
  assert.equal(scout.interruptStatus(far),'late')
  far.intent.time=.8
  assert.equal(scout.interruptStatus(far),'ready')
})
