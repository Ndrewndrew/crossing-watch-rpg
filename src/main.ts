import './style.css'
import { version } from '../package.json'
import type { SceneView } from './scene.ts'
import { abilityIcon, skillIcon } from './skill_icons.ts'
import { abilities, abilityAreas, classAbilities, classSlots } from './abilities.ts'
import { isKit, kits, type Kit } from './combat_kits.ts'
import { talentPresentation, talentRows } from './talents.ts'
import { orders, runeNames } from './orders.ts'
import { Minimap } from './minimap.ts'
import { telegraphFillOf } from './vendor/telegraph_look_core.ts'
import { castContains, casts, distance, enemyName, floor, globalRecharge, initialSave, bridge, bridgeX, interruptible, isBoss, mira, strikeSpirit, validLog, yardCastTime, Trek, type Enemy, type Intent, type Quest, type Skill, type TrekSave } from './world.ts'

function el<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id)! as T
}

const canvas = el<HTMLCanvasElement>('view')
const start = el<HTMLButtonElement>('play')
const sound = el<HTMLButtonElement>('sound')
const pause = el<HTMLButtonElement>('pause')
const title = el('title-screen')
const hud = el('hud')
const dialog = el<HTMLDialogElement>('dialog')
const dialogContent = el('dialog-content')
const storageKey = 'dozor-u-perepravy.v1'
const progression: Quest[] = ['meet', 'hunt', 'light', 'warden', 'report', 'pass', 'watch', 'anchors', 'sentinel', 'clear', 'orders', 'dawn']

function loadSave(): TrekSave {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Partial<TrekSave> | null
    if (value?.quest && progression.includes(value.quest) && (value.kit === undefined || isKit(value.kit)) && Array.isArray(value.lit) && value.lit.length === 3 &&
      (value.lesson===undefined || [0,1,2,3].includes(value.lesson)) &&
      (value.field === undefined || validLog(value.field)) &&
      (value.hounds === undefined || Array.isArray(value.hounds) && value.hounds.every(id => typeof id === 'string')) &&
      (value.watchKills === undefined || Number.isInteger(value.watchKills) && value.watchKills >= 0 && value.watchKills <= 2) &&
      (value.anchors === undefined || Array.isArray(value.anchors) && value.anchors.length === 3 &&
        value.anchors.every(item=>typeof item==='boolean')) &&
      (value.talents === undefined || Array.isArray(value.talents) && value.talents.length <= talentRows.length &&
        value.talents.every((id,i)=>talentRows[i].some(item=>item.id===id))) &&
      Number.isInteger(value.huntKills) && value.huntKills! >= 0 && value.huntKills! <= 3 &&
      typeof value.seconds === 'number' && value.seconds >= 0 && Number.isFinite(value.seconds)) return value as TrekSave
  } catch { /* The game can also run without browser storage. */ }
  return initialSave
}

function store(save: TrekSave) {
  try { localStorage.setItem(storageKey, JSON.stringify(save)) } catch { /* Storage may be disabled. */ }
}

el('game-version').textContent = 'v'+version
const initialEntry=loadSave()
if(initialEntry.kit&&initialEntry.quest!=='dawn')start.textContent='Resume watch'
const entryButtons = [start,el<HTMLButtonElement>('practice'),el<HTMLButtonElement>('class-trial'),el<HTMLButtonElement>('shore-practice')]
const loading = el('world-loading')
const progress = el<HTMLProgressElement>('load-progress')
const loadStatus = el('load-status')
function initialHelp() {
  dialogContent.innerHTML=`
    <h2 id="dialog-title">Controls</h2>
    <dl class="keylist">
      <dt><kbd>WASD</kbd></dt><dd>Move</dd>
      <dt><kbd>Space</kbd></dt><dd>Jump</dd>
      <dt><kbd>Tab</kbd></dt><dd>Select a target</dd>
      <dt><kbd>1</kbd> <kbd>F</kbd></dt><dd>Toggle auto-attack or attack once</dd>
      <dt><kbd>4</kbd></dt><dd>Roll</dd>
    </dl>
    <p>Hover a skill or long-press it on touch to see its range and cost.</p>`
  dialog.showModal()
}
el('title-help').addEventListener('click',initialHelp)
type Entry = 'play'|'practice'|'class-trial'|'shore-practice'
type EntryHandler = (entry:Entry,kit?:Kit)=>void
let gameLoad:Promise<SceneView>|undefined
let launchIntent=0
let startupStatus=''
function setStartupStatus(message:string){
  startupStatus=message
  loadStatus.textContent=message
  const label=document.getElementById('roster-loading')
  if(label)label.textContent=message
}

function prepareWorld(){
  if(!gameLoad){
    loading.hidden=false
    setStartupStatus('Preparing Amber Ford…')
    gameLoad=Promise.all([import('./scene.ts'),import('./artwork.ts')]).then(async ([{SceneView},{loadArtwork}])=>{
      const art=await loadArtwork((loaded,total,stage)=>{
        progress.max=total
        progress.value=loaded
        setStartupStatus(stage+' · '+loaded+' / '+total)
      },true)
      const view=new SceneView(canvas,art,{amberFord:true})
      loading.hidden=true
      setStartupStatus('World ready')
      return view
    }).catch(error=>{
      gameLoad=undefined
      setStartupStatus('Could not load Amber Ford. Try again.')
      throw error
    })
  }
  return gameLoad
}

function needsClass(entry:Entry){
  const save=loadSave()
  return entry!=='play' || save.quest==='meet'&&!save.kit || save.quest==='dawn'
}

let closeRoster:(()=>void)|undefined
function openRoster(current:Kit|undefined,trial:boolean,onChoose:(kit:Kit)=>void,preparing=false){
  closeRoster?.()
  const signals=new AbortController()
  const {signal}=signals
  dialog.removeAttribute('data-upgrade')
  dialogContent.innerHTML=`
    <header class="upgrade-heading"><h2 id="dialog-title">Choose a class</h2>
      ${trial?'<p>Interrupt Ash Mend, then cross the bridge to face the Warden.</p>':''}</header>
    <div class="class-roster">
      <div class="class-portrait">
        <canvas width="410" height="420" aria-label="Live character preview"></canvas>
        <div class="class-orbit">
          <button type="button" class="quiet" data-turn="-1" aria-label="Rotate left">↶</button>
          <button type="button" class="quiet" data-turn="1" aria-label="Rotate right">↷</button>
        </div>
      </div>
      <div class="class-options">
        <div class="class-tabs" role="group" aria-label="Class">
          ${Object.entries(kits).map(([kit, info])=>`<button type="button" class="quiet" data-preview-kit="${kit}">${info.name}</button>`).join('')}
        </div>
        <div class="class-copy" aria-live="polite">
          <h3 id="class-name"></h3><span id="class-weapon"></span>
          <p id="class-blurb"></p><ul id="class-moves"></ul>
          <small id="roster-loading" role="status">${preparing?startupStatus:''}</small>
        </div>
        <div class="dialog-actions"><button type="button" class="primary" id="confirm-class"></button><button type="button" class="quiet" data-roster-back>Back</button></div>
      </div>
    </div>`
  const portrait=dialogContent.querySelector('canvas')!
  const confirm=el<HTMLButtonElement>('confirm-class')
  let selected=current??'guardian'
  let preview:ReturnType<typeof import('./roster_preview.ts')['createRosterPreview']>|undefined
  function select(kit:Kit){
    selected=kit
    const info=kits[kit],moves=classAbilities[kit]
    dialogContent.querySelectorAll<HTMLButtonElement>('[data-preview-kit]').forEach(button=>
      button.setAttribute('aria-pressed',String(button.dataset.previewKit===kit)))
    el('class-name').textContent=info.name
    el('class-weapon').textContent=info.weapon+' · '+info.range+' m basic attack'
    el('class-blurb').textContent=info.blurb
    el('class-moves').innerHTML=[moves.seal,moves.tactic,moves.power].map(id=>
      '<li><img class="ability-icon" width="36" height="36" alt="" src="'+abilityIcon(id)+'"><strong>'+abilities[id].name+'</strong><span>'+abilities[id].hint+'</span></li>').join('')
    confirm.dataset.kit=kit
    confirm.textContent='Play '+info.name
    void preview?.select(kit).catch(()=>{if(!signal.aborted)portrait.setAttribute('aria-label','Character preview unavailable')})
  }
  function cleanup(){
    signals.abort()
    preview?.dispose()
    closeRoster=undefined
  }
  closeRoster=cleanup
  dialog.addEventListener('close',()=>{if(!dialog.open)cleanup()},{signal})
  dialogContent.addEventListener('click',event=>{
    if(!(event.target instanceof Element))return
    const kit=event.target.closest<HTMLButtonElement>('[data-preview-kit]')?.dataset.previewKit
    if(isKit(kit)){select(kit);return}
    const turn=event.target.closest<HTMLButtonElement>('[data-turn]')?.dataset.turn
    if(turn){preview?.turn(Number(turn));return}
    if(event.target.closest('[data-roster-back]')){dialog.close();return}
    if(event.target.closest('#confirm-class'))onChoose(selected)
  },{signal})
  select(selected)
  if(!dialog.open)dialog.showModal()
  dialogContent.querySelector<HTMLButtonElement>('[data-preview-kit]')?.focus()
  void import('./roster_preview.ts').then(({createRosterPreview})=>{
    if(signal.aborted)return
    preview=createRosterPreview(portrait)
    select(selected)
  }).catch(()=>{if(!signal.aborted)portrait.setAttribute('aria-label','Character preview unavailable')})
  return {signal,confirm,cleanup}
}

function enter(event: MouseEvent) {
  const entry=(event.currentTarget as HTMLButtonElement).id as Entry
  const token=++launchIntent
  async function finish(kit?:Kit,signal?:AbortSignal,confirm?:HTMLButtonElement){
    if(confirm)confirm.disabled=true
    else entryButtons.forEach(button=>button.disabled=true)
    try{
      const view=await prepareWorld()
      if(token!==launchIntent||signal?.aborted||signal&&!dialog.open)return
      const avatarKit=kit??(entry==='play'?loadSave().kit:undefined)
      if(avatarKit){
        setStartupStatus('Preparing '+kits[avatarKit].name+'…')
        await view.prepareClass(avatarKit)
      }
      if(token!==launchIntent||signal?.aborted||signal&&!dialog.open)return
      closeRoster?.()
      entryButtons.forEach(button=>button.removeEventListener('click',enter))
      el('game').dataset.loaded='true'
      el('title-help').removeEventListener('click',initialHelp)
      boot(view)(entry,kit)
    }catch(error){
      if(token===launchIntent&&!signal?.aborted){
        loading.hidden=false
        setStartupStatus('Could not prepare the scene. Try again.')
      }
      console.error(error)
    }finally{
      if(confirm)confirm.disabled=false
      else entryButtons.forEach(button=>button.disabled=false)
    }
  }
  if(needsClass(entry)){
    const roster=openRoster(undefined,entry==='class-trial',kit=>{void finish(kit,roster.signal,roster.confirm)},true)
    void prepareWorld().catch(()=>{})
  }else void finish()
}
entryButtons.forEach(item=>item.addEventListener('click',enter))

function boot(view: SceneView):EntryHandler {
  const touch = matchMedia('(pointer: coarse)')
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const tags = el('tags')
  const miraTag = el('mira-tag')
  const joystick = el('joystick')
  const prompt = el('prompt')
  const notice = el('message')
  const heroHp = el('hp')
  const hpBar = el('hp-bar')
  const spiritBar = el('spirit-bar')
  const count = el('quest-count')
  const description = el('quest-hint')
  const questTitle = el('quest-title')
  const xp = el('xp-label')
  const bossHud = el('boss-hud')
  const minimap = new Minimap(el<HTMLCanvasElement>('minimap'))
  const playerCast = el('player-cast')
  const abilityState = el('ability-state')
  const castRows = ['cast','support'].map(prefix=>({
    panel:el(prefix+'-warning'),
    name:el(prefix+'-name'),
    time:el(prefix+'-time'),
    progress:el(prefix+'-progress'),
    response:el(prefix+'-response'),
  }))
  const controls = document.querySelectorAll<HTMLButtonElement>('[data-skill]')
  const slots = Array.from(controls).map(button => ({
    button,
    skill: button.dataset.skill as Skill,
    label: button.querySelector<HTMLElement>('.skill-name')!,
    timer: button.querySelector<HTMLElement>('.timer')!,
  }))
  const pressed = new Set<string>()
  const touchMove = { x: 0, z: 0 }
  const keys = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'])
  const buttons: Record<string, Skill> = {
    KeyF: 'strike', Digit2: 'seal', Digit3: 'heal', Digit4: 'roll', Digit5: 'tactic', Digit6:'technique', Digit7:'power', Digit8:'utility',
  }
  const formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
  let stickId: number | null = null
  let orbitId: number | null = null
  let orbitAt = { x: 0, y: 0 }
  let campaign = new Trek(initialSave,view.obstacles)
  let inGame = false
  let training: Exclude<Entry,'play'>|undefined
  let classTrial = false
  let dialogType = ''
  let auto = false
  let selection: string | undefined
  let pointerTravel = 0
  let nextSkill: Skill | undefined
  let interact = false
  let jump = false
  let cycle = false
  let lastSave = campaign.checkpoint
  let lastQuest: string | undefined
  let nextHudAt = 0
  let silent = false
  let audio: AudioContext | undefined
  const heard = new WeakSet<object>()
  const heardCasts = new WeakSet<Intent>()

  const tooltip=el('skill-tooltip')
  let inspected: typeof slots[number]|undefined
  let holdTimer=0
  let held: HTMLButtonElement|undefined
  function updateTooltip(slot?: typeof slots[number]) {
    const old=inspected
    old?.button.removeAttribute('aria-describedby')
    inspected=slot?.button.hidden?undefined:slot
    tooltip.hidden=!inspected
    if(!inspected) return
    const {button,skill}=inspected
    const fact=campaign.ability(skill)
    const spec=fact?abilities[fact]:undefined
    const range=campaign.skillRange(skill)
    const area=fact==='frost' ? abilityAreas.frost : fact==='flare' ? abilityAreas.burst :
      fact==='trap' ? abilityAreas.trap : fact==='banner' ? abilityAreas.banner : 0
    const mode=range>0 ? (fact==='sweep' || !campaign.ranged && (skill==='strike'||skill==='seal'||fact==='counter')?'Melee':'Ranged') : 'Self'
    el('tip-name').textContent=campaign.skillName(skill)
    const image=el<HTMLImageElement>('tip-icon')
    const icon=skillIcon(campaign.kit,skill,fact)
    if(image.getAttribute('src')!==icon)image.src=icon
    el('tip-rules').textContent=[
      mode,range?range.toFixed(2).replace(/\.?0+$/,'')+' m range':'',area?area+' m radius':'',
      spec && 'stationary' in spec ? spec.impact+' s cast' : spec ? 'Impact after '+spec.impact+' s' :
        skill==='strike'?'Impact after 0.19 s':'Instant',
      campaign.spiritCost(skill)?campaign.spiritCost(skill)+' Spirit':'',
      campaign.recovery(skill)?formatter.format(campaign.recovery(skill))+' s cooldown':'',
    ].filter(Boolean).join(' · ')
    el('tip-detail').textContent=spec?.hint ?? (
      skill==='strike'?`Toggle auto-attack with 1 or use F for one attack. A hit restores ${strikeSpirit} Spirit.`:
      skill==='seal'?'Interrupt a vulnerable cast.':
      skill==='heal'?`Restore up to ${campaign.stats.heal} health.`:
      skill==='roll'?'Roll in the direction you are moving and briefly evade damage.':
      campaign.kit==='scout'?'Slow a regular enemy for 3.2 s.':
      campaign.unlocked('technique')?'Reduce frontal damage for 2.4 s. Catch an attack in the first 0.58 s to open Countercut.':'Reduce damage from frontal attacks for 2.4 s.')
    el('tip-state').textContent=button.classList.contains('out-of-range')?'Target out of range':
      button.classList.contains('low-spirit')?'Not enough Spirit':
      button.classList.contains('needs-setup')?'Parry a frontal blow first':
      campaign.cooldowns[skill]>0?'Ready in '+formatter.format(campaign.cooldowns[skill])+' s':''
    button.setAttribute('aria-describedby',tooltip.id)
    const anchor=button.getBoundingClientRect()
    const width=tooltip.offsetWidth
    tooltip.style.left=Math.max(8,Math.min(innerWidth-width-8,anchor.left+(anchor.width-width)/2))+'px'
    tooltip.style.top=Math.max(8,anchor.top-tooltip.offsetHeight-9)+'px'
  }

  function prepareSound() {
    if (silent) return
    try {
      audio ??= new AudioContext()
      if (audio.state === 'suspended') void audio.resume().catch(() => {})
    } catch { audio = undefined }
  }

  function playSound(from: number, to: number, seconds = .16, type: OscillatorType = 'triangle') {
    if (silent || !audio || audio.state !== 'running') return
    const osc = audio.createOscillator()
    const volume = audio.createGain()
    const time = audio.currentTime
    osc.type = type
    osc.frequency.setValueAtTime(from, time)
    osc.frequency.exponentialRampToValueAtTime(to, time + seconds)
    volume.gain.setValueAtTime(.001, time)
    volume.gain.exponentialRampToValueAtTime(.094, time + .024)
    volume.gain.exponentialRampToValueAtTime(.001, time + seconds)
    osc.connect(volume).connect(audio.destination)
    osc.start()
    osc.stop(time + seconds)
  }

  function release() {
    pressed.clear()
    auto = false
    selection = undefined
    pointerTravel = 0
    stickId = null
    orbitId = null
    touchMove.x = touchMove.z = 0
    joystick.querySelector('i')!.style.transform = ''
    nextSkill = undefined
    interact = jump = false
    updateTooltip()
    cycle = false
  }

  function refreshTitle() {
    const saved = loadSave()
    start.textContent = saved.quest !== 'meet' && saved.quest !== 'dawn' ? 'Resume watch' : 'Take the trail'
  }

  function goHome() {
    inGame = false
    training = undefined
    classTrial = false
    if (dialog.open) dialog.close()
    campaign = new Trek(initialSave,view.obstacles)
    view.reset()
    release()
    title.hidden = false
    hud.hidden = pause.hidden = true
    refreshTitle()
  }

  function saveCampaign(save: TrekSave) { if (!training) store(save) }

  function bringBack(saved: TrekSave) {
    if (dialog.open) dialog.close()
    inGame = true
    release()
    const resume = saved.quest === 'clear' && saved.watchKills !== undefined ? {...saved,quest:'orders' as const} : saved
    campaign = new Trek(resume.quest === 'dawn' ? initialSave : resume,view.obstacles)
    if (classTrial) campaign.startClassTrial()
    if(training==='shore-practice')campaign.startShorePractice()
    saveCampaign(campaign.checkpoint)
    lastSave = campaign.checkpoint
    lastQuest = undefined
    hud.hidden = pause.hidden = false
    title.hidden = true
    view.reset()
    if (classTrial) view.yaw = .42
    if(training==='shore-practice')view.toward(campaign.objective,campaign.hero)
    updateHud()
    prepareSound()
    canvas.focus({preventScroll:true})
  }

  function openPanel(kind: string, markup: string) {
    release()
    dialogType = kind
    dialog.toggleAttribute('data-upgrade', kind === 'upgrade' || kind === 'cipher')
    dialog.dataset.kit = campaign.kit ?? ''
    dialogContent.innerHTML = markup
    if (!dialog.open) dialog.showModal()
    dialogContent.querySelector<HTMLButtonElement>('button')?.focus()
  }

  function showKits(callback:(kit:Kit)=>void,current?:Kit,trial=false){
    release()
    dialogType='kit'
    const roster=openRoster(current,trial,kit=>{
      roster.cleanup()
      callback(kit)
    })
  }

  function startTraining(kit:Kit,mode:Exclude<Entry,'play'>) {
    training=mode
    classTrial=mode==='class-trial'
    bringBack(mode==='shore-practice'?{...initialSave,kit,quest:'light',lit:[true,false,false],huntKills:3}:
      classTrial?{...initialSave,kit,quest:'warden',lit:[true,true,true],huntKills:3}:{...initialSave,kit,lesson:0})
  }

  function restartTraining() {
    const mode=training
    if(mode)showKits(kit=>startTraining(kit,mode),campaign.kit,classTrial)
  }

  let pendingTalent = ''
  function pickUpgrade() {
    const cards = campaign.upgrade
    if (!cards) return
    pendingTalent = ''
    openPanel('upgrade', `
      <header class="upgrade-heading">
        <span>Level ${campaign.talents.length + 2}</span>
        <h2 id="dialog-title">Choose an upgrade</h2>
      </header>
      <div class="upgrade-cards">${cards.map(card=>talentPresentation(card,campaign.kit)).map((talent,i)=>`
        <button class="upgrade-card" aria-pressed="false" data-talent="${talent.id}">
          <img class="upgrade-art" width="42" height="42" alt="" src="${skillIcon(talent.stat==='spirit'?undefined:campaign.kit,talent.icon)}">
          <kbd aria-hidden="true">${i+1}</kbd>
          <strong>${talent.name}</strong><span>${talent.text}</span>
        </button>
      `).join('')}</div>
      <div class="dialog-actions"><button class="primary" type="button" data-command="accept" disabled>Accept upgrade</button></div>`)
  }

  function previewTalent(id: string) {
    pendingTalent=id
    for (const button of dialogContent.querySelectorAll<HTMLButtonElement>('[data-talent]')) {
      button.setAttribute('aria-pressed',String(button.dataset.talent===id))
    }
    dialogContent.querySelector<HTMLButtonElement>('[data-command="accept"]')!.disabled=false
  }

  function applyUpgrade(id: string) {
    if (dialogType !== 'upgrade' || !campaign.chooseTalent(id)) return
    lastSave = campaign.checkpoint
    saveCampaign(lastSave)
    updateHud()
    playSound(396,660,.23)
    if (campaign.upgrade) pickUpgrade()
    else dialog.close()
  }

  function showSpellbook(){
    const kit=campaign.kit
    if(!kit)return
    const entries:Skill[]=['strike','tactic','seal','technique','power','utility','heal','roll']
    openPanel('book',`
      <h2 id="dialog-title" tabindex="-1">Skill book</h2>
      <p class="book-class">${kits[kit].name} · Level ${campaign.level}</p>
      <ul class="spell-list">${entries.map(skill=>{
        const temporary=skill==='seal'&&campaign.inLesson&&campaign.level<2&&campaign.unlocked(skill)
        const learned=campaign.unlocked(skill)
        const level=campaign.unlockLevel(skill)
        const id=campaign.ability(skill)??(skill==='seal'?classAbilities[kit].seal:undefined)
        const spec=id&&abilities[id]
        const name=campaign.skillName(skill)
        const range=campaign.skillRange(skill)
        const radius=id==='frost'?abilityAreas.frost:id==='flare'?abilityAreas.burst:
          id==='trap'?abilityAreas.trap:id==='banner'?abilityAreas.banner:0
        const info=[range?Number(range.toFixed(2))+' m range':'',radius?radius+' m radius':'',
          campaign.spiritCost(skill)?campaign.spiritCost(skill)+' Spirit':'',
          campaign.recovery(skill)?formatter.format(campaign.recovery(skill))+' s cooldown':'',
          spec&&'stationary' in spec?spec.impact+' s cast':''].filter(Boolean).join(' · ')
        const detail=spec?spec.hint:skill==='strike'?'Strike once with F or toggle auto-attack with 1.':
          skill==='heal'?'Restore up to '+campaign.stats.heal+' health.':
          skill==='roll'?'Evade briefly while rolling.':
          kit==='scout'?'Slow a regular enemy for 3.2 s.':'Reduce damage from frontal attacks.'
        return '<li class="spell-entry" data-learned="'+learned+'"><img class="ability-icon" width="40" height="40" alt="" src="'+skillIcon(kit,skill,id)+'"><strong>'+name+'</strong><span class="spell-state">'+
          (temporary?'Yard practice · Unlocks at level 2':learned?'Learned':'Unlocks at level '+level)+
          '</span><small>'+info+'</small><p>'+detail+'</p></li>'
      }).join('')}</ul>
      <div class="dialog-actions"><button type="button" class="quiet" data-command="close">Close</button></div>`)
    el('dialog-title').focus({preventScroll:true})
    dialog.scrollTop=0
  }

  function help() {
    openPanel('help', `
      <h2 id="dialog-title">Controls</h2>
      <dl class="keylist">
        <dt><kbd>WASD</kbd> <kbd>↑↓←→</kbd></dt><dd>Move relative to the camera</dd>
        <dt><kbd>RMB</kbd> <kbd>Wheel</kbd></dt><dd>Orbit and zoom. Press R to face your objective</dd>
        <dt><kbd>E</kbd></dt><dd>Speak or light a beacon</dd>
        <dt><kbd>Tab</kbd> <kbd>LMB</kbd></dt><dd>Select a target</dd>
        <dt><kbd>1</kbd></dt><dd>Toggle auto-attack</dd>
        <dt><kbd>F</kbd></dt><dd>Attack once. Each hit restores ${strikeSpirit} Spirit, including hits from auto-attack</dd>
        ${campaign.unlocked('seal') ? '<dt><kbd>2</kbd></dt><dd>' + campaign.skillName('seal') + ' costs ' + campaign.spiritCost('seal') + ' Spirit and interrupts Mistcall or an enemy heal</dd>' : ''}
        <dt><kbd>3</kbd></dt><dd>Heal costs ${campaign.stats.healCost} Spirit</dd>
        <dt><kbd>4</kbd></dt><dd>Roll to briefly evade damage</dd>
        <dt><kbd>P</kbd></dt><dd>Open your skill book</dd>
        <dt><kbd>Space</kbd></dt><dd>Jump while moving or standing. Hold a skill on touch to read its tooltip.</dd>
        ${classSlots.map((slot,index)=>{
          if (!campaign.unlocked(slot)) return ''
          const id=campaign.ability(slot)
          const hint=id?abilities[id].hint:campaign.kit==='scout'?'Slow a regular enemy for 3.2 s.':'Reduce frontal damage for 2.4 s.'
          return '<dt><kbd>'+(index+5)+'</kbd></dt><dd><strong>'+campaign.skillName(slot)+'</strong> · '+hint+'</dd>'
        }).join('')}
      </dl>
      <p>Use the joystick to move. Tap an enemy to target it. Drag the scene to orbit.</p>
      <div class="dialog-actions"><button class="primary" data-command="close">Got it</button></div>`)
  }

  function showCipher(retry = false) {
    const length = campaign.job.runes!.length
    const marks = Array.from({length}, (_, i) => i < campaign.runeIndex ? '◆' : '◇').join(' ')
    openPanel('cipher', `
      <h2 id="dialog-title">${campaign.job.name}</h2>
      <p>The inscription reads “${campaign.inscription}”. Touch its marks in order.</p>
      <p aria-live="polite">${retry ? 'The stone went dark. Start again. ' : ''}${marks}</p>
      <div class="dialog-actions">${Object.entries(runeNames).map(([key, name]) =>
        '<button class="quiet" data-rune="'+key+'">'+name+'</button>').join('')}</div>`)
  }

  function showPause() {
    const learned = campaign.talents.map((id,i)=>talentPresentation(talentRows[i].find(card=>card.id===id)!,campaign.kit).name)
    openPanel('pause', `
      <h2 id="dialog-title">Pause</h2><p>${campaign.fieldTitle}</p>
      ${learned.length ? '<p class="learned"><strong>Upgrades</strong> · '+learned.join(', ')+'</p>' : ''}
      <div class="dialog-actions"><button class="primary" data-command="close">Resume</button>
      <button class="quiet" data-command="help">Controls</button>
      ${training || campaign.canEquip ? '<button class="quiet" data-command="equip">'+(classTrial?'Restart class trial':training==='shore-practice'?'Restart skirmish':training?'Restart training':'Change weapon')+'</button>' : ''}
      <button class="text-button" data-command="home">Main menu</button></div>`)
  }

  function end() {
    if (training) {
      inGame = false
      openPanel('end',`
        <h2 id="dialog-title">${campaign.fallen ? 'Training ended' : classTrial ? 'Trial complete' : training==='shore-practice'?'Shore cleared':'Yard cleared'}</h2>
        <div class="dialog-actions"><button class="primary" data-command="equip">Train again</button>
        <button class="text-button" data-command="home">Main menu</button></div>`)
      return
    }
    const fallen = campaign.fallen
    const interlude = !fallen && campaign.quest === 'clear'
    const seconds = Math.floor(campaign.seconds)
    const elapsed = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2,'0')
    inGame = false
    openPanel('end', `
      <h2 id="dialog-title">${fallen ? 'The ranger fell' : interlude ? 'The northern watch is restored' : 'Dawn over the crossing'}</h2>
      <p>${fallen ? 'Return to the last checkpoint. Lit beacons and earned XP carry over.' :
        interlude ? 'The watchfire burns again. At the ferry landing, Mira has nine field orders for you. The first concerns a missing ferryman.' : 'The Barrow King has fallen. At first light the ferry sets out, the grain comes ashore, and the watch can finally stand down.'}</p>
      ${fallen ? '' : '<p>Level ' + campaign.level + ' · ' + campaign.xp + ' XP · ' + elapsed + '</p>'}
      <div class="dialog-actions"><button class="primary" data-command="${fallen ? 'retry' : interlude ? 'orders' : 'home'}">${fallen ? 'Retry from checkpoint' : interlude ? 'Take the field orders' : 'Main menu'}</button>
      ${fallen ? '<button class="text-button" data-command="home">Main menu</button>' : ''}</div>`)
  }

  dialogContent.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return
    const rune = event.target.closest<HTMLButtonElement>('[data-rune]')?.dataset.rune
    if (rune && dialogType === 'cipher') {
      const matched = campaign.enterRune(rune)
      playSound(matched ? 392 : 182, matched ? 554 : 120)
      if (campaign.cipherOpen) showCipher(!matched)
      else { saveCampaign(campaign.checkpoint); dialog.close(); updateHud() }
      return
    }
    const option = event.target.closest<HTMLButtonElement>('[data-talent]')?.dataset.talent
    if (option) { previewTalent(option); return }
    const command = event.target.closest<HTMLButtonElement>('[data-command]')?.dataset.command
    if (command === 'accept' && pendingTalent) applyUpgrade(pendingTalent)
    if (command === 'close') dialog.close()
    if (command === 'help') help()
    if (command === 'equip') {
      if (training) restartTraining()
      else if (campaign.canEquip) showKits(kit=>{
        if (!campaign.equip(kit)) return
        saveCampaign(campaign.checkpoint)
        dialog.close()
        updateHud()
      },campaign.kit)
    }
    if (command === 'home') goHome()
    if (command === 'orders') bringBack(campaign.checkpoint)
    if (command === 'retry') bringBack(campaign.checkpoint)
  })
  dialog.addEventListener('cancel', event => {
    if (dialogType === 'upgrade' || dialogType === 'cipher') event.preventDefault()
  })
  dialog.addEventListener('keydown', event => {
    if (dialogType !== 'upgrade' || !['Digit1','Digit2','Digit3'].includes(event.code) || event.repeat) return
    const option = campaign.upgrade?.[Number(event.code.at(-1))-1]
    if (!option) return
    event.preventDefault()
    previewTalent(option.id)
  })
  dialog.addEventListener('close', () => {
    if (dialogType === 'end' && !inGame) goHome()
    else if (inGame && !dialog.open) canvas.focus({preventScroll:true})
  })

  el('home').addEventListener('click', goHome)
  el('title-help').addEventListener('click', help)
  el('help').addEventListener('click', help)
  el('spellbook').addEventListener('click',showSpellbook)
  pause.addEventListener('click', showPause)
  function startEntry(entry:Entry,kit?:Kit){
    if(entry!=='play'){
      if(kit)startTraining(kit,entry)
      else showKits(chosen=>startTraining(chosen,entry),undefined,entry==='class-trial')
      return
    }
    const saved=loadSave()
    if(kit)bringBack({...initialSave,kit,lesson:0})
    else if(needsClass('play'))showKits(chosen=>bringBack({...initialSave,kit:chosen,lesson:0}))
    else bringBack(saved)
  }
  entryButtons.forEach(button=>button.addEventListener('click',()=>startEntry(button.id as Entry)))
  sound.addEventListener('click', event => {
    silent = !silent
    sound.setAttribute('aria-pressed', String(!silent))
    prepareSound()
    playSound(270,420)
    if (inGame && event.detail > 0) canvas.focus({preventScroll:true})
  })
  el('touch-jump').addEventListener('click',()=>{jump=true})
  el('touch-use').addEventListener('click', () => { interact = true })
  for (const slot of slots) {
    const {button,skill}=slot
    button.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')updateTooltip(slot)})
    button.addEventListener('pointerleave',event=>{
      if(event.pointerType!=='touch' && !button.matches(':focus-visible'))updateTooltip()
    })
    button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))updateTooltip(slot)})
    button.addEventListener('blur',()=>updateTooltip())
    button.addEventListener('pointerdown',event=>{
      held=undefined
      if(event.pointerType!=='touch') return
      clearTimeout(holdTimer)
      holdTimer=window.setTimeout(()=>{held=button;updateTooltip(slot)},430)
    })
    button.addEventListener('pointerup',()=>clearTimeout(holdTimer))
    button.addEventListener('pointercancel',()=>clearTimeout(holdTimer))
    button.addEventListener('contextmenu',event=>event.preventDefault())
    button.addEventListener('click', event => {
      if(held===button){held=undefined;return}
      if(touch.matches)updateTooltip()
      if (!inGame || dialog.open) return
      if (skill === 'strike') auto = true
      else nextSkill = skill
      if (!touch.matches && event.detail > 0) canvas.focus({preventScroll:true})
    })
  }

  addEventListener('pointerdown',event=>{
    if(event.target instanceof Element && !event.target.closest('.action-bar'))updateTooltip()
  })
  addEventListener('keydown', event => {
    if (event.code==='Escape' && inspected) { updateTooltip(); return }
    if(event.code==='KeyP'&&dialog.open&&dialogType==='book'){
      event.preventDefault()
      if(!event.repeat)dialog.close()
      return
    }
    if (!inGame || dialog.open || event.ctrlKey || event.altKey || event.metaKey) return
    const {code} = event
    if(code==='KeyP'){event.preventDefault();if(!event.repeat)showSpellbook();return}
    if (code === 'Escape') { event.preventDefault(); showPause(); return }
    if (code === 'Space' && event.target instanceof HTMLButtonElement) return
    if (code === 'Space') { event.preventDefault(); if (!event.repeat) jump=true; return }
    if (!keys.has(code) && !buttons[code] && !['KeyE','KeyT','KeyR','Tab','Digit1'].includes(code)) return
    if (code === 'Tab' && (event.shiftKey || document.activeElement !== canvas)) return
    event.preventDefault()
    pressed.add(code)
    if (event.repeat) return
    if (buttons[code]) nextSkill = buttons[code]
    if (code === 'KeyE') interact = true
    if (code === 'KeyT' || code === 'Tab') cycle = true
    if (code === 'Digit1') auto = true
    if (code === 'KeyR') view.toward(campaign.objective,campaign.hero)
  })
  addEventListener('keyup', event => pressed.delete(event.code))
  function whenAway() {
    release()
    if (inGame && !dialog.open) showPause()
  }
  addEventListener('blur', whenAway)
  document.addEventListener('visibilitychange', () => { if(document.hidden) whenAway() })

  canvas.addEventListener('contextmenu', event => event.preventDefault())
  canvas.addEventListener('wheel', event => {
    if (!inGame || dialog.open) return
    event.preventDefault()
    view.scroll(event.deltaY)
  }, {passive:false})
  canvas.addEventListener('pointerdown', event => {
    if (!inGame || dialog.open) return
    if (event.pointerType === 'touch' || event.button === 2) {
      orbitId = event.pointerId
      orbitAt = {x:event.clientX,y:event.clientY}
      pointerTravel = 0
      canvas.setPointerCapture(event.pointerId)
    } else if (event.button === 0) {
      canvas.focus({preventScroll:true})
      selection = view.pick(event.clientX,event.clientY)
    }
  })
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== orbitId) return
    const dx = event.clientX-orbitAt.x, dy = event.clientY-orbitAt.y
    pointerTravel += Math.hypot(dx,dy)
    const directTouch = event.pointerType === 'touch'
    if (!directTouch || pointerTravel > 6) view.orbit(dx,directTouch ? -dy : dy)
    orbitAt = {x:event.clientX,y:event.clientY}
  })
  canvas.addEventListener('pointerup', event => {
    if (event.pointerType === 'touch' && event.pointerId === orbitId && pointerTravel <= 6) {
      selection = view.pick(event.clientX,event.clientY)
    }
  })
  canvas.addEventListener('lostpointercapture', event => { if(event.pointerId===orbitId)orbitId=null })

  function nudge(event: PointerEvent) {
    const rect = joystick.getBoundingClientRect()
    const x = event.clientX - rect.left - rect.width / 2
    const z = event.clientY - rect.top - rect.height / 2
    const d = Math.max(26, Math.hypot(x,z))
    touchMove.x = x/d
    touchMove.z = z/d
    joystick.querySelector('i')!.style.transform = 'translate(' + touchMove.x*25 + 'px,' + touchMove.z*25 + 'px)'
  }
  joystick.addEventListener('pointerdown', event => {
    if(stickId!==null)return
    stickId=event.pointerId
    joystick.setPointerCapture(event.pointerId)
    nudge(event)
  })
  joystick.addEventListener('pointermove', event => { if(event.pointerId===stickId)nudge(event) })
  joystick.addEventListener('lostpointercapture', event => {
    if (event.pointerId!==stickId) return
    stickId=null
    touchMove.x=touchMove.z=0
    joystick.querySelector('i')!.style.transform=''
  })

  function meter(element: HTMLElement, fraction: number) {
    element.style.transform = 'scaleX(' + fraction + ')'
  }

  function updateHud() {
    const h = campaign.hero
    const fieldTitle = classTrial ? campaign.trialStage===1 ? 'Break the Ash Mend' : 'Defeat the Shoal Warden' :
      training==='shore-practice'?'Shore skirmish':campaign.fieldTitle
    const nameLabel = campaign.loadout?.name ?? 'Ranger'
    el('kit-name').textContent = nameLabel
    hud.dataset.kit = campaign.kit ?? ''
    hud.toggleAttribute('data-trial',classTrial)
    if (lastQuest !== fieldTitle) {
      const name=fieldTitle
      questTitle.textContent=name
      count.textContent=campaign.inLesson ? 'Lesson '+((campaign.lesson??0)+1)+' / 3' : classTrial ? 'Trial '+campaign.trialStage+' / 2' : training ? 'Training' : campaign.quest==='orders' ? campaign.order.title+' · '+(campaign.field.job+1)+' / '+campaign.order.jobs.length : 'Chapter '+campaign.chapter+' / '+(2+orders.length)
      el('announce').textContent=name
      lastQuest=name
    }
    el('zone').textContent = campaign.inLesson?'Amber Ford Yard':campaign.zone
    el('spellbook').hidden=!campaign.kit
    const detail=classTrial ? campaign.trialStage===1 ?
      'Stop the caster and defeat both foes. Use 5–8 to chain your class abilities.' :
      'Cross the bridge. The Warden summons help when its health falls below half.' :
      training==='shore-practice'?'Approach the pack. Control the smaller crabs and step out of Shell Crush. Retreat from the beacon grounds to reset the pack.':campaign.hint
    description.textContent=touch.matches?detail.replace('press E','tap Interact')
      .replace('Press F for one attack or toggle auto-attack with 1.','Tap Attack to toggle auto-attack.')
      .replace(' (2). Hover the skill to check its range.','. Hold the skill to check its range.'):detail
    el('level').textContent=String(campaign.level)
    xp.textContent=campaign.xp+(campaign.nextXp ? ' / '+campaign.nextXp : '')+' XP'
    const defense = el('defense-progress')
    defense.hidden = !campaign.ritual
    if (campaign.ritual) meter(el('defense-fill'),campaign.ritual.wave/campaign.waveSchedule.length)
    heroHp.textContent=String(Math.round(h.hp))
    el('spirit').textContent=String(Math.floor(h.spirit))
    meter(hpBar,h.hp/campaign.stats.health)
    meter(spiritBar,h.spirit/100)
    const goal=campaign.objective
    const bearing=Math.atan2(goal.x-h.x,-(goal.z-h.z))+view.yaw
    el('bearing-arrow').style.transform='rotate('+bearing+'rad)'
    el('bearing-text').textContent=Math.round(distance(h,goal))+' m · R to face objective'
    if(touch.matches) el('bearing-text').textContent=Math.round(distance(h,goal))+' m to objective'
    const action=campaign.prompt
    prompt.hidden=!action
    prompt.querySelector('span')!.textContent=action
    el('touch-use').hidden=!action
    notice.hidden=campaign.messageTime<=0
    const message=touch.matches?campaign.message.replace('press 2','tap Seal'):campaign.message
    if(notice.textContent!==message)notice.textContent=message
    const boss = campaign.warden
    const focus = campaign.target ?? (boss && distance(h,boss) < 20 ? boss : undefined)
    bossHud.hidden = !focus
    if (focus) {
      el('target-name').textContent = focus.title ?? enemyName[focus.kind]
      el('boss-hp').textContent = focus.hp + ' / ' + focus.hpMax
      meter(el('boss-bar'),focus.hp / focus.hpMax)
      const status = el('target-status')
      status.textContent = campaign.autoStatus || Math.round(distance(h,focus)) + ' m'
      status.dataset.state = campaign.autoStatus === 'Auto-attack' ? 'ready' : campaign.autoStatus ? 'blocked' : ''
    }
    const active = campaign.enemiesAlive.filter(enemy => enemy.intent && distance(h,enemy) < 17)
    const threats = active.filter(enemy=>castContains(enemy,enemy.intent!,h))
      .sort((a,b)=>a.intent!.time-b.intent!.time)
    const threat = threats[0]
    const vulnerable = active.filter(enemy=>enemy!==threat && interruptible(enemy.intent!.kind))
    const current = campaign.target??((vulnerable.length || threat&&interruptible(threat.intent!.kind)) ? campaign.enemiesAlive.reduce<Enemy | undefined>(
      (nearest,enemy)=>!nearest||distance(h,enemy)<distance(h,nearest)?enemy:nearest,undefined) : undefined)
    const interruptTarget = vulnerable.find(enemy=>enemy===current) ??
      vulnerable.sort((a,b)=>a.intent!.time-b.intent!.time)[0]
    const primary = threat ?? interruptTarget ?? active[0]
    const secondary = threat ? interruptTarget ?? threats.find(enemy=>enemy!==threat && enemy.intent?.kind==='crush') : undefined
    updateCastWarning(castRows[0],primary,current)
    updateCastWarning(castRows[1],secondary,current)
    const playerAction = campaign.action
    const ability = playerAction?.ability && abilities[playerAction.ability]
    const preparing = !!ability && !!playerAction && playerAction.age<ability.impact
    playerCast.hidden=!preparing
    if(preparing) {
      playerCast.querySelector('span')!.textContent=ability.name
      playerCast.querySelector<HTMLElement>('i')!.style.transform='scaleX('+playerAction.age/ability.impact+')'
    }
    const targetCondition=campaign.target?.frozen?'Frozen':campaign.target?.rooted?'Rooted':
      campaign.target?.frosted?'Chilled':campaign.target?.snared?'Slowed':''
    const combatState = targetCondition ? targetCondition+' · '+(campaign.target?.title??enemyName[campaign.target!.kind]) :
      campaign.ward>0 && campaign.wardCapacity>0 ? 'Ward · '+campaign.wardCapacity+' absorption' : campaign.riposte > 0 ? 'Countercut ready · '+Math.ceil(campaign.riposte)+' s' :
      campaign.parry > 0 ? 'Parry window' : campaign.target?.marked ? 'Sighting Mark · '+Math.ceil(campaign.target.marked)+' s' :
      campaign.target?.exposed ? 'Target exposed · '+Math.ceil(campaign.target.exposed)+' s' :
      campaign.trap ? campaign.trap.arm>0 ? 'Trap arming' : 'Trap armed · '+Math.ceil(campaign.trap.ttl)+' s' :
      campaign.banner ? 'Stand Fast · '+Math.ceil(campaign.banner.ttl)+' s' : ''
    abilityState.hidden=!combatState
    if(combatState!==abilityState.textContent) abilityState.textContent=combatState
    minimap.draw(campaign, goal)
    for (const {button,skill,label,timer} of slots) {
      const learned = campaign.unlocked(skill)
      button.hidden = !learned
      if (!learned) continue
      const time = campaign.cooldowns[skill]
      const shared = campaign.usesGlobal(skill) ? campaign.gcd : 0
      const skillName = campaign.skillName(skill)
      const id = campaign.ability(skill)
      const range = campaign.skillRange(skill)
      const art='url("'+skillIcon(campaign.kit,skill,id)+'")'
      if(button.style.getPropertyValue('--skill-art')!==art)button.style.setProperty('--skill-art',art)
      const waiting = id==='counter' && campaign.riposte<=0
      button.classList.toggle('needs-setup',waiting)
      if(id) button.dataset.ability=id
      else delete button.dataset.ability
      label.textContent = skillName
      button.setAttribute('aria-label',skill === 'strike' ? 'Auto-attack · '+skillName : skillName)
      const cost = campaign.spiritCost(skill)
      const short = h.spirit < cost
      const price = button.querySelector<HTMLElement>('.cost')
      if (price) {
        price.textContent = String(cost)
        button.setAttribute('aria-description', cost + ' Spirit' + (short ? '. Not enough Spirit.' : ''))
      }
      button.classList.toggle('low-spirit',short)
      const personal = time > 0
      button.classList.toggle('recharging', personal || shared > 0)
      button.classList.toggle('global-cooldown', !personal && shared > 0)
      button.classList.toggle('out-of-range', range>0 && !!campaign.target && distance(h,campaign.target)>range)
      if (skill === 'strike') button.setAttribute('aria-pressed', String(campaign.autoAttacking))
      timer.hidden = !personal && !short && !waiting
      timer.textContent = personal ? formatter.format(Math.ceil(time * 10) / 10) : short ? 'Low Spirit' : waiting ? 'Parry' : ''
      button.style.setProperty('--remaining', (personal ? time / campaign.recovery(skill) : shared / globalRecharge) * 100 + '%')
    }
    if(inspected) updateTooltip(inspected)
  }

  function updateCastWarning(row:(typeof castRows)[number],caster:Enemy|undefined,current:Enemy|undefined) {
    const cast=caster?.intent
    row.panel.hidden=!cast
    if(!caster||!cast)return
    const spec=casts[cast.kind]
    row.panel.dataset.threat=interruptible(cast.kind)?'interrupt':'danger'
    row.name.textContent=caster.dummy===1?'Rune Charge':spec.label
    row.time.textContent=formatter.format(Math.ceil(cast.time*10)/10)+' s'
    meter(row.progress,telegraphFillOf(cast.time,caster.dummy===1?yardCastTime:spec.seconds))
    const status=campaign.interruptStatus(caster)
    if(status==='ready'){
      row.response.textContent=caster===current?'Interrupt with '+campaign.skillName('seal')+(touch.matches?'':' · 2'):'Target the caster to interrupt'
    }else if(status==='range')row.response.textContent='Move closer to interrupt'
    else if(status==='cover')row.response.textContent='Find a clear line to the caster'
    else if(status==='spirit')row.response.textContent='Not enough Spirit to interrupt'
    else if(status==='late')row.response.textContent=cast.kind==='mend'?'Too late to interrupt':'Too late to interrupt · Leave the circle'
    else if(cast.kind==='mend')row.response.textContent='Attack the caster'
    else if(cast.kind==='mist'||cast.kind==='jab')row.response.textContent='Leave the circle'
    else row.response.textContent=(cast.kind==='arc'||cast.kind==='crush')?'Step out of the arc':'Sidestep the line'
  }

  function place(tag: HTMLElement, x: number, y: number, z: number) {
    const p=view.project(x,y,z)
    if(!p.visible||p.x<8||p.x>canvas.clientWidth-8||p.y<69||p.y>canvas.clientHeight-79)return false
    tag.style.left=p.x+'px'
    tag.style.top=p.y+'px'
    return true
  }

  const enemyTags=new Map<string,HTMLDivElement>()
  const impacts: HTMLDivElement[]=[]
  function drawTags() {
    const nearMira=distance(campaign.hero,mira)<16
    miraTag.hidden=!nearMira||!place(miraTag,mira.x,floor(mira.x,mira.z)+2.15,mira.z)
    const seen=new Set<string>()
    for(const enemy of campaign.enemiesAlive){
      if(distance(campaign.hero,enemy)>(isBoss(enemy.kind)?23:17))continue
      let tag=enemyTags.get(enemy.id)
      if(!tag){
        tag=document.createElement('div')
        tag.className='tag'
        tag.innerHTML='<span></span><em><i></i></em>'
        tag.querySelector('span')!.textContent=enemyName[enemy.kind]
        tags.append(tag)
        enemyTags.set(enemy.id,tag)
      }
      seen.add(enemy.id)
      tag.querySelector('span')!.textContent = enemy.intent?.kind === 'mend' ? (enemy.dummy!==undefined?'Rune Target · Charging':'Ash caster · Mending an ally') : enemy.title ?? enemyName[enemy.kind]
      const condition=enemy.frozen?'Frozen':enemy.rooted?'Rooted':enemy.frosted?'Chilled':enemy.snared?'Slowed':enemy.shore?.state==='returning'?'Returning':''
      const status=tag.querySelector('small')??tag.appendChild(document.createElement('small'))
      status.hidden=!condition
      if(status.textContent!==condition)status.textContent=condition
      tag.dataset.condition=condition.toLowerCase()
      tag.classList.toggle('target',campaign.selected===enemy.id)
      tag.hidden=!place(tag,enemy.x,floor(enemy.x,enemy.z)+(isBoss(enemy.kind)?2.94:enemy.kind==='sentry'?2.2:enemy.kind==='shellback'?1.67:1.36),enemy.z)
      meter(tag.querySelector('i')!,enemy.hp/enemy.hpMax)
    }
    for(const [id,tag] of enemyTags){
      if(seen.has(id))continue
      tag.remove()
      enemyTags.delete(id)
    }
    const feedback=campaign.effects.filter(e=>e.message)
    for(const [i,effect] of feedback.entries()){
      let tag=impacts[i]
      if(!tag){
        tag=document.createElement('div')
        tag.className='tag damage'
        tags.append(tag)
        impacts.push(tag)
      }
      tag.textContent = effect.message!
      tag.dataset.kind = effect.kind
      tag.style.opacity = String(Math.min(1, effect.ttl / .26))
      const rise = reduceMotion.matches ? 0 : (effect.duration - effect.ttl) * 1.24
      const {x, z} = effect.kind === 'heal' ? campaign.hero : effect
      tag.hidden = !place(tag, x, floor(x, z) + effect.height + .34 + rise, z)
    }
    for(let i=feedback.length;i<impacts.length;i++)impacts[i].hidden=true
  }

  const cue = {
    strike: [150,68,.13], seal: [378,642,.23], light: [335,525,.37],
    mend: [247,494,.24], heal: [281,540,.26], hurt: [93,44,.17], miss: [136,78,.10],
    shot: [690,350,.1], brace: [210,318,.15], snare: [174,222,.22],
    counter:[195,485,.19], sweep:[178,73,.24], heavy:[690,168,.23], mark:[430,722,.13],
    trap:[201,385,.21], banner:[298,491,.31], retreat:[425,172,.2], siphon:[641,275,.37], frost:[760,300,.25], cinder:[220,90,.32],
    break: [760,220,.29], roll: [126,71,.16],
  }
  refreshTitle()
  let pausedFrameDrawn=false
  addEventListener('resize',()=>{pausedFrameDrawn=false})
  let last = performance.now()
  function frame(now:number){
    const dt=Math.min(.05,Math.max(0,(now-last)/1000))
    last=now
    const active=inGame&&!dialog.open&&!document.hidden
    const modelsReady=!active || view.readyFor(campaign)
    if(!modelsReady){
      notice.hidden=false
      notice.textContent='Preparing scene resources…'
    }
    if(active && modelsReady){
      const screenX=Number(pressed.has('KeyD')||pressed.has('ArrowRight'))-Number(pressed.has('KeyA')||pressed.has('ArrowLeft'))+touchMove.x
      const screenZ=Number(pressed.has('KeyS')||pressed.has('ArrowDown'))-Number(pressed.has('KeyW')||pressed.has('ArrowUp'))+touchMove.z
      const movement=view.move(screenX,screenZ)
      const visible = cycle || auto ? view.visibleEnemies(campaign) : undefined
      campaign.step(dt,{...movement,skill:nextSkill,
        interact,cycle,visible,select:selection,auto,jump,facing:view.yaw+Math.PI})
      nextSkill=undefined
      selection=undefined
      interact=cycle=auto=jump=false
      if(lastSave!==campaign.checkpoint){
        lastSave=campaign.checkpoint
        saveCampaign(lastSave)
      }
      for(const e of campaign.effects){
        if(heard.has(e))continue
        heard.add(e)
        const [from,to,time]=cue[e.kind]
        playSound(from,to,time)
      }
      for (const enemy of campaign.enemiesAlive) {
        if (!enemy.intent || distance(campaign.hero, enemy) > 16 || heardCasts.has(enemy.intent)) continue
        heardCasts.add(enemy.intent)
        if (interruptible(enemy.intent.kind)) playSound(315, 563, .31, 'sine')
        else playSound(182, 139, .13)
      }
      if(now>=nextHudAt){updateHud();nextHudAt=now+63}
      if(campaign.fallen||campaign.quest==='clear'||campaign.quest==='dawn'||training==='practice'&&campaign.lesson===3 || (classTrial||training==='shore-practice')&&!campaign.enemiesAlive.length)end()
      else if(campaign.cipherOpen) showCipher()
      else if(!training && campaign.upgrade) pickUpgrade()
    }
    if(!document.hidden && (!dialog.open || !pausedFrameDrawn)){
      view.draw(campaign,dialog.open?0:dt,!title.hidden)
      if(!hud.hidden)drawTags()
      pausedFrameDrawn=dialog.open
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  return startEntry
}
