'use strict'
const $=id=>document.getElementById(id)
const a=$('sourceA'), b=$('sourceB'), menu=$('scene'), stage=$('stage')
const slider=$('slider'), seek=$('seek'), sections=[...document.querySelectorAll('[data-kind]')], modes=[...document.querySelectorAll('[data-mode]')]
const groups={
  sd:{kinds:['stream','stills'],pair:[0,3],games:[report.games[0],
    {name:'SummerCart64 · 30 fps',mib:78},{name:'EverDrive Pro · 30 fps',mib:84},
    {name:'Stream HQ',mib:28,pack:'1.59 GB'}],
    note:'Stream HQ reads uncompressed pictures from SD at the N64 renderer’s dimensions. Movie stills show a single instant. The 30 fps target applies to movies only.'},
  cart:{kinds:['clips','playback','gameplay','backgrounds','textures'],pair:[1,2],games:report.games,
    note:'Standard retains the retail movies. The Sync editions change movie timing. The gameplay and opening captures use identical controller inputs in an emulator.'}
}
let games,collection,zoomX=50
function selectGroup(key){
  const active=Object.keys(groups).find(g=>groups[g].kinds.includes(key))
  if(active===collection)return
  if(collection)groups[collection].pair=[a.value,b.value]
  collection=active
  const group=groups[active]
  games=group.games
  for(const id of Object.keys(groups))$(id).setAttribute('aria-pressed',String(id===active))
  for(const tab of sections)tab.hidden=!group.kinds.includes(tab.dataset.kind)
  for(const [i,sel] of [a,b].entries()){
    sel.replaceChildren(...games.map((g,j)=>new Option(g.name+' · '+g.mib+' MiB'+(g.pack?' + '+g.pack:''),j)))
    sel.value=group.pair[i]
  }
  $('context').textContent=group.note
}
for(const id of Object.keys(groups))$(id).onclick=()=>{if(id!==collection)location.hash=groups[id].kinds[0]}
let kind, scene, items, index, generation=0, timer=0, mode='pair'
const cache=new Map()
function picture(key){
  if(!cache.has(key)){
    const image=new Image()
    image.src=report.frames[key]
    cache.set(key,image.decode().then(()=>image).catch(error=>{cache.delete(key);throw error}))
    if(cache.size>48)cache.delete(cache.keys().next().value)
  }
  return cache.get(key)
}
function updatePosition(){
  const x=Number(slider.value)
  stage.style.setProperty('--pos',x+'%')
  stage.style.setProperty('--crop',(100-(x+zoomX)/2)+'%')
  $('left').style.opacity=mode==='wipe'&&x<24?0:1
  $('right').style.opacity=mode==='wipe'&&x>76?0:1
  slider.setAttribute('aria-valuetext',x+' percent '+games[a.value].name)
}
function render(canvas,image,label){
  if(canvas.width!==image.naturalWidth||canvas.height!==image.naturalHeight){
    canvas.width=image.naturalWidth;canvas.height=image.naturalHeight
  }
  canvas.setAttribute('aria-label',label)
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0)
  return ctx
}
function stop(){clearInterval(timer);timer=0;$('play').textContent='Play'}
function textForPair(same){
  const left=Number(a.value),right=Number(b.value)
  if(left===right)return 'Both sides show the same edition.'
  if(kind==='clips'&&scene.streams[left]===scene.streams[right]){
    return 'Both editions contain the same encoded movie for this scene.'
  }
  if(same){
    if(['stream','backgrounds','textures'].includes(kind))return 'This artwork is identical in both builds.'
    if(kind==='playback'&&Math.min(left,right)===2&&Math.max(left,right)===4)
      return 'Standard Sync and SummerCart64 Sync match in all 226 sampled opening frames.'
    return 'The two frames match pixel for pixel at this point.'
  }
  if(kind==='stream')return 'These samples show the background before the game scales it for display.'
  if(kind==='stills')return 'The stills are aligned to the same point in the scene. Console filtering can change the on-screen result.'
  if(kind==='clips'&&left===1&&right===2)return 'Standard uses the retail movies. Standard Sync uses the updated encodes.'
  if(kind==='playback')return 'These samples show the emulator’s video output, including the game’s frame blending.'
  if(kind==='gameplay')return 'Both runs use the same controller input. Moving objects can differ slightly.'
  if(kind==='backgrounds')return 'These samples show the decoded backgrounds. Gameplay shows the first street scenes on screen.'
  if(kind==='textures')return 'Each texture is enlarged at an integer scale to show its original pixels.'
  return 'Both sides show the same frame in presentation order.'
}
async function show(){
  const ticket=++generation, i=Number(a.value),j=Number(b.value), keys=scene.frames[index]
  stage.dataset.ready='false'
  const [left,right]=await Promise.all([picture(keys[i]),picture(keys[j])]).catch(error=>{
    if(ticket===generation)throw error
    return []
  })
  if(ticket!==generation)return
  const w=scene.w,h=scene.h
  render($('base'),left,games[i].name+' · '+scene.label)
  const ctxB=render($('edition'),right,mode==='diff'?'Absolute difference ×3':games[j].name+' · '+scene.label)
  if(mode==='diff'){
    // Compositing also works from a downloaded folder where canvas pixel reads are restricted.
    const delta=document.createElement('canvas')
    delta.width=w;delta.height=h
    const ctx=delta.getContext('2d')
    ctx.drawImage(left,0,0)
    ctx.globalCompositeOperation='difference'
    ctx.drawImage(right,0,0)
    ctxB.save()
    ctxB.drawImage(delta,0,0)
    ctxB.globalCompositeOperation='lighter'
    ctxB.drawImage(delta,0,0)
    ctxB.drawImage(delta,0,0)
    ctxB.restore()
  }
  const same=keys[i]===keys[j]
  $('left').textContent='A · '+games[i].name
  $('right').textContent='B · '+games[j].name
  $('status').textContent=textForPair(same)
  $('retail').hidden=!(same&&i!==0&&j!==0)
  $('help').textContent=mode==='diff'?'Absolute color differences are amplified three times. Black pixels match exactly.':
    mode==='wipe'?'Drag the divider or focus it and use the arrow keys. Move it left to reveal B.':
    'Choose Slider to line up details, or Difference ×3 to highlight changed pixels.'
  $('frame').value=kind==='clips'?'Frame '+(scene.start+index+1):(scene.vi?'VI '+scene.vi[index].toLocaleString('en-US'):'')
  $('detail').textContent=kind==='stream'?'Room '+scene.id+' · Stream HQ uses uncompressed pixels prepared from PC artwork.':
    kind==='stills'?'Retail frame '+scene.pictures[0]+' · 30 fps frame '+scene.pictures[1]+' · Stream HQ uses raw YUV converted to RGB for this preview.':
    kind==='clips'?'Clip '+scene.id+' · 15 decoded pictures · silent preview at the original rate.':
    scene.vi?'Mupen64Plus · Angrylion · '+scene.memory+' MiB RAM · '+(kind==='playback'?'sample '+(index+1)+' of '+scene.frames.length+' · one capture every 120 refreshes.':'refresh '+scene.vi[index].toLocaleString('en-US')+'.'):
    kind==='textures'?'Texture files '+scene.ids.join(', ')+'.':'Background file '+scene.id+'.'
  seek.setAttribute('aria-valuetext',$('frame').value)
  for(const mark of $('marks').children)mark.setAttribute('aria-pressed',String(+mark.dataset.index===index))
  stage.dataset.ready='true'
}
function draw(){
  stage.className=mode+($('pixels').checked?' pixel':'')+($('zoom').checked?' zoom':'')
  stage.style.maxWidth=mode==='pair'?'100%':Math.round(570*scene.w/scene.h)+'px'
  for(const button of modes)button.setAttribute('aria-pressed',String(button.dataset.mode===mode))
  for(const button of sections)button.setAttribute('aria-pressed',String(button.dataset.kind===kind))
  updatePosition()
  show().catch(error=>{stop();stage.dataset.ready='error';$('status').textContent='Unable to load this frame. Check the connection or extract the complete previews folder.';console.error(error)})
}
function go(n){
  index=(n+scene.frames.length)%scene.frames.length
  seek.value=index
  draw()
}
function choose(){
  stop()
  scene=items[menu.selectedIndex]
  $('name').textContent=scene.label
  $('type').textContent=(scene.vi?'Emulator capture':kind==='stills'?'Movie still':kind==='clips'?'Decoded movie':kind==='textures'?'Texture sheet':'Background')+' · '+scene.w+' × '+scene.h
  $('transport').hidden=scene.frames.length===1
  $('play').hidden=kind!=='clips'
  $('marks').hidden=kind!=='playback';$('marks').replaceChildren()
  if(kind==='playback'){
    for(const vi of scene.examples){
      const btn=document.createElement('button')
      btn.textContent='VI '+vi.toLocaleString('en-US')
      btn.dataset.index=scene.vi.indexOf(vi)
      btn.onclick=()=>go(+btn.dataset.index)
      $('marks').append(btn)
    }
  }
  seek.max=scene.frames.length-1
  seek.setAttribute('aria-label',kind==='clips'?'Movie frame':'Capture number')
  go(scene.initial??0)
}
function section(key){
  selectGroup(key)
  if(kind==='textures'||key==='textures')$('pixels').checked=key==='textures'
  kind=key
  items=report.scenes.filter(s=>s.kind===kind)
  menu.replaceChildren(...items.map((s,i)=>new Option(s.label+(key==='playback'?' opening':key==='gameplay'?' in play':''),i)))
  menu.selectedIndex=0
  choose()
}
function loadSection(){
  const hash=location.hash.slice(1)
  section(sections.some(btn=>btn.dataset.kind===hash)?hash:'stream')
}
for(const btn of sections)btn.onclick=()=>{if(kind!==btn.dataset.kind){location.hash=btn.dataset.kind}}
window.addEventListener('hashchange',loadSection)
for(const btn of modes)btn.onclick=()=>{mode=btn.dataset.mode;draw()}
for(const sel of [a,b])sel.onchange=draw
$('swap').onclick=()=>{const left=a.value;a.value=b.value;b.value=left;draw()}
$('retail').onclick=()=>{a.value='0';draw()}
$('pixels').onchange=()=>stage.classList.toggle('pixel',$('pixels').checked)
$('zoom').onchange=()=>{
  zoomX=50
  stage.style.removeProperty('--at')
  stage.style.removeProperty('--edges')
  updatePosition()
  stage.classList.toggle('zoom',$('zoom').checked)
}
stage.onpointermove=e=>{
  if(!$('zoom').checked)return
  const box=stage.getBoundingClientRect()
  const stacked=mode==='pair'&&matchMedia('(max-width:800px)').matches
  const x=e.clientX-box.left,y=e.clientY-box.top
  function local(p,size,both){
    const width=both?(size-4)/2:size
    const point=both&&p>width+2?p-width-4:p
    return Math.max(0,Math.min(100,100*point/width))
  }
  zoomX=local(x,box.width,mode==='pair'&&!stacked)
  const zoomY=local(y,box.height,stacked)
  stage.style.setProperty('--at',zoomX+'% '+zoomY+'%')
  const edges=[zoomY/2,50-zoomX/2,50-zoomY/2,zoomX/2]
  stage.style.setProperty('--edges',edges.map(n=>n+'%').join(' '))
  updatePosition()
}
slider.oninput=updatePosition
menu.onchange=choose
for(const [id,step] of [['prev',-1],['next',1]])$(id).onclick=()=>{
  menu.selectedIndex=(menu.selectedIndex+step+items.length)%items.length
  choose()
}
for(const [id,step] of [['back',-1],['forward',1]])$(id).onclick=()=>{stop();go(index+step)}
seek.oninput=()=>{stop();go(Number(seek.value))}
$('play').onclick=()=>{
  if(timer){stop();return}
  $('play').textContent='Pause'
  timer=setInterval(()=>{if(stage.dataset.ready==='true')go(index+1)},1001/15)
}
document.onvisibilitychange=()=>{if(document.hidden)stop()}
loadSection()
