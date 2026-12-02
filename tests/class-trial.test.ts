import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Kit } from '../src/combat_kits.ts'
import { initialSave, Trek, type Enemy, type Skill } from '../src/world.ts'

function trial(kit: Kit) {
  const trek = new Trek({...initialSave,kit,quest:'warden',huntKills:3,lit:[true,true,true]})
  trek.startClassTrial()
  Object.assign(trek.hero,{x:0,z:13,yaw:0,spirit:100})
  return trek
}

function foe(trek: Trek, range:number, kind:Enemy['kind']='hound') {
  const target: Enemy = {id:'foe',kind,x:0,z:trek.hero.z+range,hp:100,hpMax:100,yaw:Math.PI,
    stagger:0,ready:12,casts:0,reaction:0,release:0}
  trek.enemies = [target]
  trek.selected = target.id
  return target
}

function step(trek:Trek,ticks:number,skill?:Skill) {
  for(let i=0;i<ticks;i++) trek.step(.04,{x:0,z:0,skill:i===0?skill:undefined})
}

test('Countercut requires a successful frontal parry and exposes its target',()=>{
  const trek = trial('guardian')
  const target = foe(trek,2)
  step(trek,1,'technique')
  assert.equal(trek.cooldowns.technique,0)
  target.intent={kind:'jab',time:.32,yaw:Math.PI}
  step(trek,23,'tactic')
  assert.equal(trek.hero.hp,100)
  assert(trek.riposte>0)
  step(trek,6,'technique')
  assert.equal(target.hp,54)
  assert(target.exposed)
  assert.equal(trek.riposte,0)
})

test('Sighting Mark stays until Long Draw lands and raises its damage',()=>{
  const trek=trial('scout')
  const target=foe(trek,8,'sentry')
  target.stagger=4
  step(trek,23,'technique')
  assert(target.marked)
  step(trek,21,'power')
  assert.equal(target.hp,100)
  assert(target.marked)
  assert.equal(trek.arrows.length,1)
  step(trek,10)
  assert.equal(target.hp,25)
  assert.equal(target.marked,0)
})

test('walking cancels Long Draw before release without consuming Sighting Mark',()=>{
  const trek=trial('scout')
  const target=foe(trek,8,'sentry')
  target.marked=5
  step(trek,7,'power')
  assert.equal(trek.action?.ability,'draw')
  trek.step(.04,{x:.9,z:0})
  assert.equal(trek.action,undefined)
  step(trek,24)
  assert.equal(target.hp,100)
  assert(target.marked)
  assert.equal(trek.arrows.length,0)
})

test('a set trap arms before rooting and does not root a boss',()=>{
  const trek=trial('scout')
  const target=foe(trek,4)
  target.stagger=3
  step(trek,8,'tactic')
  assert(trek.trap && trek.trap.arm>0)
  assert.equal(target.rooted,undefined)
  step(trek,15)
  assert(target.rooted)
  assert.equal(trek.trap,undefined)
  const bossTrial=trial('scout')
  const boss=foe(bossTrial,4,'warden')
  boss.stagger=3
  step(bossTrial,23,'tactic')
  assert.equal(boss.rooted,undefined)
  assert(bossTrial.trap)
})

test('the trial advances to the real Warden after both defenders fall',()=>{
  const trek=trial('guardian')
  const target=foe(trek,2)
  target.hp=9
  step(trek,6,'strike')
  assert.equal(trek.trialStage,2)
  const boss=trek.warden
  assert(boss)
  assert.equal(boss.id,'trial-warden')
  assert.equal(boss.hp,245)
})

test('the campaign uses the same class tactics as the trial and preserves level gates',()=>{
  for (const kit of ['guardian','scout','mage'] as const) {
    const campaign=new Trek({...initialSave,kit})
    const practice=trial(kit)
    assert.equal(campaign.skillName('tactic'),practice.skillName('tactic'))
    assert.equal(campaign.unlocked('tactic'),true)
    assert.equal(campaign.unlocked('technique'),false)
    assert.equal(campaign.unlocked('seal'),false)
  }
})

test('the trial shield bash interrupts only when the shield connects',()=>{
  const trek=trial('guardian')
  const target=foe(trek,2,'sentry')
  target.intent={kind:'mend',yaw:0,time:1.5}
  step(trek,2,'seal')
  assert.equal(target.hp,100)
  assert.equal(target.intent?.kind,'mend')
  step(trek,3)
  assert.equal(target.hp,66)
  assert.equal(target.intent,undefined)
})

test('the class seal arrow starts with a wind-up before flying',()=>{
  const trek=trial('scout')
  const target=foe(trek,8,'sentry')
  target.intent={kind:'mend',yaw:0,time:1.5}
  step(trek,4,'seal')
  assert.equal(trek.arrows.length,0)
  step(trek,2)
  assert.equal(trek.arrows.length,1)
  assert.equal(target.hp,100)
  step(trek,10)
  assert.equal(target.hp,66)
  assert.equal(target.intent,undefined)
})

test('Stand Fast heals in the displayed zone and Reedstep moves backwards',()=>{
  const guard=trial('guardian')
  foe(guard,20)
  guard.hero.hp=60
  step(guard,12,'utility')
  assert.equal(guard.hero.hp,65)
  assert(guard.banner)
  guard.hero.x=5
  step(guard,30)
  assert.equal(guard.hero.hp,65)
  const scout=trial('scout')
  foe(scout,20)
  step(scout,7,'utility')
  assert(scout.hero.z<12)
  assert(scout.hero.invulnerable>0)
})

test('Mage interrupts Ash Mend at spell impact and fires a ranged Amber Bolt',()=>{
  const trek=trial('mage')
  const target=foe(trek,9,'sentry')
  target.stagger=2
  target.intent={kind:'mend',time:1.5,yaw:Math.PI}
  step(trek,5,'seal')
  assert.equal(target.hp,100)
  assert(target.intent)
  step(trek,1)
  assert.equal(target.hp,66)
  assert.equal(target.intent,undefined)
  step(trek,21)
  step(trek,6,'strike')
  assert.equal(trek.arrows[0]?.magic,true)
  step(trek,12)
  assert.equal(target.hp,46)
})

test('jump cancels the Mage wind-up, has a height curve and gives no roll immunity',()=>{
  const trek=trial('mage')
  const target=foe(trek,7,'sentry')
  target.stagger=4
  step(trek,6,'power')
  assert.equal(trek.action?.ability,'flare')
  trek.step(.04,{x:1,z:0,jump:true})
  assert.equal(trek.action,undefined)
  assert.equal(trek.hero.invulnerable,0)
  const position=trek.hero.x
  for(let i=0;i<7;i++) trek.step(.04,{x:1,z:0})
  assert(trek.jumpHeight>.8)
  assert(trek.hero.x>position)
  step(trek,18)
  assert.equal(trek.jumpHeight,0)
  assert.equal(target.hp,100)
})

test('Frost Ring roots ordinary creatures, while Amber Ward absorbs frontal spell damage',()=>{
  const trek=trial('mage')
  const target=foe(trek,3,'sentry')
  target.stagger=5
  step(trek,24,'tactic')
  assert(target.rooted)
  assert(target.snared)
  step(trek,8,'utility')
  assert.equal(trek.wardCapacity,28)
  target.stagger=0
  target.intent={kind:'jab',time:.08,yaw:Math.PI}
  step(trek,3)
  assert.equal(trek.hero.hp,100)
  assert.equal(trek.wardCapacity,14)
})

test('a hound that senses the player moves around a rock before casting',()=>{
  const trek=new Trek({...initialSave,kit:'guardian'},[{x:0,z:16,radius:1.45,base:-1,top:4}])
  Object.assign(trek.hero,{x:0,z:19})
  const target=foe(trek,-6)
  target.ready=0
  step(trek,10)
  assert.equal(target.intent,undefined)
  assert(Math.abs(target.x)>.4)
  for(let i=0;i<100&&!target.intent;i++) step(trek,1)
  assert.equal(target.intent?.kind,'fang')
  assert(Math.abs(target.x)>1.45 || target.z>16)
})

test('Frost Ring keeps its root, slow and boss immunity distinct',()=>{
  const trek=trial('mage')
  const ordinary=foe(trek,2,'hound')
  const boss:Enemy={...ordinary,id:'boss',kind:'warden',x:2}
  const out:Enemy={...ordinary,id:'outside',z:trek.hero.z+5}
  for(const enemy of [ordinary,boss,out])enemy.stagger=10
  trek.enemies=[ordinary,boss,out]
  step(trek,6,'tactic')
  assert.equal(ordinary.frozen,undefined,'no root before impact')
  step(trek,2)
  assert(ordinary.frozen && ordinary.rooted)
  assert(ordinary.frosted && ordinary.snared)
  assert(boss.frosted && boss.snared)
  assert.equal(boss.frozen,undefined)
  assert.equal(boss.rooted,undefined)
  assert.equal(out.frosted,undefined)
  step(trek,35)
  assert.equal(ordinary.frozen,0)
  assert.equal(ordinary.rooted,0)
  assert(ordinary.frosted && ordinary.snared)
  step(trek,70)
  assert.equal(ordinary.frosted,0)
  assert.equal(ordinary.snared,0)
})
