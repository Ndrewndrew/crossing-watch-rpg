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
  step(trek,1,'seal')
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

test('Brace mitigates front damage while leaving rear damage intact',()=>{
  for(const [yaw,expected] of [[0,94],[Math.PI,86]]) {
    const trek = fighter('guardian')
    trek.hero.yaw = yaw
    const enemy = spawn(trek,2,'hound')
    enemy.intent = {kind:'jab',yaw:Math.PI,time:.11}
    step(trek,3,'tactic')
    assert.equal(trek.hero.hp,expected)
  }
})

test('Snare lowers movement speed without affecting bosses',()=>{
  const snared = fighter('scout')
  const normal = fighter('scout')
  const enemy = spawn(snared,6,'hound')
  const other = spawn(normal,6,'hound')
  step(snared,14,'tactic')
  step(normal,14)
  assert(enemy.z > other.z+.5)
  const boss = fighter('scout')
  spawn(boss,6,'warden')
  step(boss,1,'tactic')
  assert.equal(boss.cooldowns.tactic,0)
  assert(boss.hero.spirit >= 60)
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
