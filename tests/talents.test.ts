import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Kit } from '../src/combat_kits.ts'
import { talentPresentation, talentRows, talentStats } from '../src/talents.ts'
import { initialSave, Trek } from '../src/world.ts'

test('all 27 talent cards report the same bonus that each loadout receives',()=>{
  const loadouts: (Kit | undefined)[] = [undefined,'guardian','scout','mage']
  for(const kit of loadouts) {
    for(const [index,row] of talentRows.entries()) {
      const earlier = talentRows.slice(0,index).map(cards=>cards[0].id)
      const before = talentStats(earlier,kit)
      for(const talent of row) {
        const card = talentPresentation(talent,kit)
        const after = talentStats([...earlier,talent.id],kit)
        assert(Math.abs(after[talent.stat]-before[talent.stat]-card.amount)<1e-8, `${kit ?? 'staff'} / ${card.id}`)
      }
    }
  }
})

test('old talent IDs keep their effect and weapon bonuses recalculate when swapping kits',()=>{
  const talents = ['iron','reach','rhythm','thrift','oak','cleave','liniment','binding','brand']
  const legacy = new Trek({...initialSave,quest:'hunt',huntKills:1,talents})
  assert.equal(legacy.attackDamage,33)
  assert.equal(legacy.interruptRange,14.8)
  assert(legacy.equip('scout'))
  assert.equal(legacy.attackDamage,31)
  assert.equal(legacy.interruptRange,17.5)
  assert(new Trek(legacy.checkpoint).equip('guardian'))
  assert(legacy.equip('guardian'))
  assert.equal(legacy.attackDamage,33)
  assert(Math.abs(legacy.interruptRange-4.775)<1e-8)
  assert.deepEqual(new Trek(legacy.checkpoint).talents,talents)
})

test('level 2 offers current weapon upgrades and accepts one card',()=>{
  for(const kit of ['guardian','scout','mage'] as const) {
    const trek = new Trek({...initialSave,kit,quest:'hunt',huntKills:2})
    assert.equal(trek.level,2)
    assert.equal(trek.upgrade?.length,3)
    const damage = trek.attackDamage
    assert(trek.chooseTalent('iron'))
    assert.equal(trek.attackDamage,damage+5)
    assert.equal(trek.upgrade,undefined)
    assert.equal(trek.chooseTalent('rune'),false)
  }
})


test('Mage talent cards describe and apply Amber Bolt and Rune Lock separately',()=>{
  const makeMage=()=>new Trek({...initialSave,kit:'mage',quest:'hunt',huntKills:2})
  const mage=makeMage()
  const bolt=talentPresentation(mage.upgrade![0],'mage')
  const rune=talentPresentation(mage.upgrade![1],'mage')
  assert.match(bolt.name,/^Amber Bolt/)
  assert.equal(bolt.text,'Amber Bolt deals 5 more damage.')
  assert.match(rune.name,/^Rune Lock/)
  assert.equal(rune.text,'Rune Lock deals 8 more damage.')

  for(const [id,skill,expected] of [
    ['iron','strike',25],['iron','seal',34],['rune','strike',20],['rune','seal',42],
  ] as const){
    const trek=makeMage()
    assert(trek.chooseTalent(id))
    const target=trek.enemies[0]
    Object.assign(trek.hero,{x:0,z:13,yaw:0})
    Object.assign(target,{x:0,z:18,hp:100,hpMax:100,ready:12})
    if(skill==='seal')target.intent={kind:'mend',time:1.55,yaw:0}
    trek.step(.04,{x:0,z:0,skill,select:target.id})
    for(let i=0;i<20;i++)trek.step(.04,{x:0,z:0})
    assert.equal(target.hp,100-expected,id+' / '+skill)
    if(skill==='seal')assert.equal(target.intent,undefined)
  }
})
