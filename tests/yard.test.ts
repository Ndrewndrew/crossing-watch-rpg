import assert from 'node:assert/strict'
import { test } from 'node:test'
import { initialSave, mira, Trek, type Control } from '../src/world.ts'

for(const kit of ['guardian','scout','mage'] as const){
  test(kit+' completes the yard through real hits and retains progress after reload',()=>{
    let game=new Trek({...initialSave,kit,lesson:0})
    const first=game.enemies[0]
    const rune=game.enemies[1]
    const cast=(control:Partial<Control>,ticks=40)=>{
      game.step(.04,{x:0,z:0,...control})
      for(let i=0;i<ticks;i++)game.step(.04,{x:0,z:0})
    }
    const approach=(target:typeof first)=>{
      Object.assign(game.hero,{x:target.x,z:target.z+2,yaw:Math.PI})
    }
    assert.equal(game.unlocked('seal'),false)
    approach(rune)
    cast({skill:'strike',select:rune.id})
    assert.equal(game.lesson,0)
    approach(first)
    cast({skill:'strike',select:first.id})
    assert.equal(game.lesson,1)
    assert.equal(game.unlocked('seal'),true)
    assert.equal(game.checkpoint.lesson,1)
    approach(rune)
    rune.intent=undefined
    rune.ready=.9
    cast({skill:'seal',select:rune.id},13)
    assert.equal(game.lesson,1)
    for(let i=0;i<180&&(game.cooldowns.seal>0 || !rune.intent || rune.intent.time<1);i++)cast({},0)
    cast({skill:'seal',select:rune.id})
    assert.equal(game.lesson,2)
    assert.equal(game.unlocked('seal'),false)
    assert.equal(game.xp,0)
    game=new Trek(game.checkpoint)
    assert.equal(game.lesson,2)
    assert.equal(game.enemies.length,0)
    Object.assign(game.hero,mira)
    cast({interact:true},0)
    assert.equal(game.lesson,3)
    assert.equal(game.quest,'hunt')
    assert.equal(game.enemiesAlive.length,3)
  })
}
