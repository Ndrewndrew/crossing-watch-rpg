import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Kit } from '../src/combat_kits.ts'
import { talentPresentation, talentRows, talentStats } from '../src/talents.ts'
import { initialSave, Trek } from '../src/world.ts'

test('all 27 talent cards report the same bonus that each loadout receives',()=>{
  const loadouts: (Kit | undefined)[] = [undefined,'guardian','scout']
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
  for(const kit of ['guardian','scout'] as const) {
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
