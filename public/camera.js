let stream,model,flash=false,scanStage='permission',door=false,shelf=0,focusIndex,anchor=[0,0],requestId=0
const corners='<i></i>'.repeat(4)
function releaseVideo(){
 ++requestId
 stream?.getTracks().forEach(t=>t.stop());stream=null
}
function exitCamera(){
 releaseVideo()
 model?.destroy();model=null
}
async function startVideo(ar=false){
 releaseVideo()
 const ticket=++requestId
 try{
  const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}}})
  if(ticket!==requestId){s.getTracks().forEach(t=>t.stop());return}
  stream=s
  stream.getVideoTracks()[0].onended=()=>{if(ticket===requestId){releaseVideo();if(ar)stage('lost');else notify('Camera paused. Please reopen it.')}}
  if(ar){stage('scanning');return}
  attachVideo()
  if(state.prefs[0])torch()
 }catch{
  if(ticket!==requestId)return
  if(ar)stage('unavailable')
  else $('#camera-hint').innerHTML='Camera unavailable. Upload a receipt or '+btn('sample','try the sample receipt','inline')
 }
}
function attachVideo(){
 const video=$('video')
 if(!video||!stream)return
 video.srcObject=stream
 video.play().catch(()=>{if(video.isConnected)notify('Camera paused. Reopen the camera.')})
}
async function torch(){
 const track=stream?.getVideoTracks()[0]
 try{
  if(!track?.getCapabilities?.().torch)throw Error()
  await track.applyConstraints({advanced:[{torch:!flash}]})
  flash=!flash;$('[data-do="torch"]').innerHTML=icon(flash?'zap':'zap-off',20)
 }catch{notify('Flash unavailable on this device')}
}
function cameraBar(right,title='Fridge',back='home'){
 return `<div class="camera-head">${small(back,'chevron-left','Back')}<h2>${title}</h2>${right}</div>`
}
function captureView(){
 flash=false
 return `<video autoplay muted playsinline></video>${cameraBar(small('torch','zap-off','Flash'),'Receipt Capture','scan')}<div class="capture-area"><div class="corners">${corners}</div><div id="camera-hint">Fit Your Receipt Inside the Frame</div></div>
 <div class="shutter-row">${btn('upload',icon('image',21)+'Upload','camera-tool')}${btn('shutter','<span></span>','shutter','Capture receipt')}${btn('manual',icon('pencil-line',21)+'Manual','camera-tool')}</div>`
}
function takePicture(){
 const v=$('video')
 if(!v?.videoWidth){notify('No image captured. Try Upload or Manual.');return}
 const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight
 c.getContext('2d').drawImage(v,0,0);sound.play('photo');readPhoto(c)
}
const token=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const knownFoods=pantry.flatMap(([name,id])=>[name,titleOf(id)].map(n=>[token(n),id])).concat([['tmto','tomato'],['mlk','milk'],['strawb','strawberry'],['spnch','spinach'],['brd','bread']]).sort((a,b)=>b[0].length-a[0].length)
function decodeReceipt(text){
 const rows=[]
 for(const line of text.split('\n')){
  const m=line.trim().match(/^(.{2,72}?)\s+\$?(\d{1,4})[.,](\d\d)\s*[a-z]?$/i)
  if(!m||/subtotal|tax|total|discount|balance|coupon|deposit/i.test(m[1]))continue
  const description=' '+token(m[1])+' '
  const id=knownFoods.find(([key])=>description.includes(' '+key+' ')||description.includes(' '+key+'s '))?.[1]
  if(id)rows.push({...product(id,1,+m[2]*100 + +m[3]),checked:true})
  else{
   // Keep unmatched grocery rows editable. Never submit receipt photos to the icon API.
   const text=m[1].replace(/^\d{3,14}\s+/,'').trim()
   if(!/^[\p{L}\p{M}\d &.’'()+%,-]+$/u.test(text)||!/[\p{L}]{3}/u.test(text)||
      /\d{7}|\b(?:visa|mastercard|debit|payment|change|cash|card|reward|points|fee|credit|savings|tender|gst|hst|tip|rounding)\b/i.test(text))continue
   const name=groceryTitle(text),key=nameKey(name)
   const existing=home.foods?.find(x=>nameKey(x.name)===key)
   const custom=existing?.id||rows.find(x=>nameKey(x.name)===key)?.id||'local-'+crypto.randomUUID()
   rows.push({name,id:custom,n:1,price:+m[2]*100 + +m[3],unit:'',checked:true})
  }
  if(rows.length>=80)break
 }
 return rows
}
function acceptReceipt(r){
 for(const x of r.lines){
  if(typedId(x.id)&&!home.foods?.some(y=>y.id===x.id)){
   ;(home.foods??=[]).push({id:x.id,name:x.name,group:'Pantry'})
  }
 }
 home.receipts.unshift(r);home.receipts=home.receipts.slice(0,24);save();goto('scan');review(0)
}
async function readPhoto(photo){
 if(!photo)return
 goto('scan')
 sheet('Reading Receipt','<p class="hint" id="reading">Reading your image on this device…</p><progress max="1"></progress>'+btn('close','Cancel','alt'))
 const progress=$('progress')
 let worker,uri
 try{
  if(!window.Tesseract)await new Promise((ok,no)=>{
    const script=document.createElement('script');script.src='/ocr/tesseract.min.js';script.onload=ok;script.onerror=no;document.head.append(script)
  })
  if(photo instanceof Blob){
    const img=new Image();img.src=uri=URL.createObjectURL(photo);await img.decode();photo=img
  }
  const c=document.createElement('canvas'),scale=Math.min(1.5,2500/Math.max(photo.width,photo.height))
  c.width=photo.width*scale;c.height=photo.height*scale
  c.getContext('2d').drawImage(photo,0,0,c.width,c.height)
  if(!progress.isConnected)return
  const root=location.origin+'/ocr'
  worker=await Tesseract.createWorker('eng',1,{workerPath:root+'/worker.min.js',langPath:root,corePath:root+'/tesseract-core-lstm.wasm.js',workerBlobURL:false,cacheMethod:'none',logger:m=>{if(m.status==='recognizing text')progress.value=m.progress}})
  if(!progress.isConnected)return
  await worker.setParameters({tessedit_pageseg_mode:'6'})
  const result=await worker.recognize(c),lines=decodeReceipt(result.data.text)
  if(!progress.isConnected)return
  if(!lines.length)throw Error()
  acceptReceipt({name:'Scanned Receipt',date:today(),lines})
 }catch{
  if(progress.isConnected)sheet('Check Your Receipt','<p class="hint">We couldn’t read matching grocery names and prices. Try a brighter photo or enter groceries by hand.</p>'+cta('upload','Choose Another Photo')+btn('manual','Enter Manually','alt'))
 }finally{if(uri)URL.revokeObjectURL(uri);worker?.terminate()}
}
function stage(name){
 scanStage=name
 if(['permission','unavailable','lost','flat','model'].includes(name))exitCamera()
 goto('room')
}
function quickLook(){
 return document.createElement('a').relList?.supports?.('ar')?'<a rel="ar" class="quick" href="/model/Fridgi.usdz"><img src="/icons/bag-180.png" alt="">View in Room on iPhone</a>':''
}
function options(){
 sheet('Fridge Options',quickLook()+rowLink('3d','Explore in 3D',icon('box'))+rowLink('reset','Recenter Fridge',icon('focus'))+rowLink('newspot','Move Fridge',icon('move'))+rowLink('home','View My Groceries',icon('refrigerator')))
}
function virtualFridge(stocked=false){
 return `<div class="cabinet"><img src="/visuals/case-${stocked?'full':'empty'}.svg" alt="Mint green fridge"><img class="inner" src="/visuals/open-door.svg" alt=""><img class="outer" src="/visuals/front-door.svg" alt=""></div>`
}
function room(){
 const info={
 permission:['camera','Camera Access','Place Your Fridge','Allow Camera Access to Place Your Fridge on a Flat Surface.'],
 scanning:['scan','Surface Scan','Find a Flat Surface','Aim at a clear, well-lit floor for a manual camera preview.'],
 place:['check','Manual Placement','Place Your Fridge','Tap a Spot on the Floor, Then Confirm Its Position.'],
 unavailable:['focus','Surface Unavailable','Try Another Surface','Check camera access and find a well-lit area.'],
 lost:['focus','Tracking Paused','Find Your Fridge Again','Point your phone back at the spot where you placed the fridge.']
 }[scanStage]
 const head=cameraBar(small(info?'help':'options',info?'info':'ellipsis','Fridge options'))
 if(scanStage==='model')return cameraBar(small('reset','rotate-ccw','Reset view'),'Fridge','flat')+'<div id="canvas"></div><div id="model-controls">Loading Fridge…</div>'
 if(info){
 const [ic,label,title,copy]=info
 const permission=scanStage==='permission',scan=scanStage==='scanning',placing=scanStage==='place'
 const view=permission?virtualFridge():placing?'<button class="place" data-do="anchor" aria-label="Choose position">'+virtualFridge()+'</button>':scan?'<div class="ring"></div>':icon('focus',44)
 const main=permission?cta('allow',icon('camera',17)+'Allow Camera'):scan?cta('place','Use This Surface'):placing?cta('confirmPlace','Place Fridge Here'):cta('allow',scanStage==='lost'?'Resume Tracking':'Scan Again')
 const other=scan?btn('unavailable','Can’t Find a Surface?','alt'):placing?btn('rescan','Scan Again','alt'):btn('flat','Continue Without Camera','alt')
 return head+`<section class="intro"><div><small>${icon(ic,16)}${label}</small><h1>${title}</h1><p>${copy}</p></div><div class="target">${stream?'<video muted autoplay playsinline></video>':''}<div class="corners">${corners}</div>${view}</div><div>${main+other}${permission?quickLook():''}</div></section>`
 }
 return head+`<div class="display ${stream?'live':''}">${stream?'<video muted autoplay playsinline></video>':''}<div class="fridge-frame">${virtualFridge(home.items.some(x=>x.n))}<button data-do="door" class="touch-door" aria-label="Toggle door"></button><div id="spots"></div></div></div>
 ${btn('door',icon('refrigerator',16)+'<span>Open Fridge</span>','pill door-btn')}<div id="shelves"></div>`
}
function populate(){
 const items=inventoryRows(),layout=[['tomato','milk'],['spinach','eggs'],['bread-loaf','orange','steak']]
 const shelvesNow=layout.map((ids,i)=>ids.map(id=>items.find(x=>x.id===id)).filter(Boolean).concat(items.filter(x=>!layout.flat().includes(x.id)&&x.i%3===i)))
 const coords=[[47,30],[29,28],[27,49],[45,51],[25,68],[46,70],[36,79]]
 // Keep the painted scene for the original seven foods. Other shelves use the
 // matching transparent case and the household's actual grocery illustrations.
 const slots=[[1,0],[2,3],[4,5,6]]
 const original=layout.flat().every(id=>items.some(x=>x.id===id))
 const cabinet=$('.fridge-frame .cabinet')
 const buttons=[], art=[]
 for(const [level,ids] of layout.entries()){
   const available=shelvesNow[level]
   const first=available.find(x=>x.i===focusIndex)
   const visible=ids.map(id=>available.find(x=>x.id===id))
   const rest=available.filter(x=>!visible.includes(x))
   for(let i=0;i<visible.length;i++)if(!visible[i])visible[i]=rest.shift()
   if(first&&!visible.includes(first))visible[0]=first
   visible.forEach((x,k)=>{
    if(!x)return
    const [left,top]=coords[slots[level][k]]
    const css='left:'+left+'%;top:'+top+'%'
    buttons.push('<button aria-label="'+esc(x.name)+'" data-do="spot:'+x.i+'" style="'+css+'"></button>')
    art.push('<img alt="" class="painted" data-food="'+esc(x.id)+'" style="'+css+'" src="'+foodRecord(x.id)[3]+'">')
   })
 }
 const full=original&&(focusIndex===undefined||layout.flat().includes(home.items[focusIndex]?.id))
 cabinet.firstElementChild.src='/visuals/case-'+(full?'full':'empty')+'.svg'
 cabinet.querySelectorAll('.painted').forEach(x=>x.remove())
 if(!full)$('.inner',cabinet).insertAdjacentHTML('beforebegin',art.join(''))
 $('#spots').innerHTML=buttons.join('')
 $('#page').classList.toggle('opened',door)
 $('.door-btn span').textContent=door?'Close Fridge':'Open Fridge'
 const rows=shelvesNow[shelf],x=rows.find(r=>r.i===focusIndex)||rows[0]
 focusIndex=x?.i
 const tabs=shelves.map((n,i)=>btn('shelf:'+i,n,i===shelf?'current':'')).join('')
 const info=x?detailLine(x,'item:'+x.i,countText(x)+' Left · '+people[x.owner],icon('arrow-up-right',17))+`<div class="bar">${icon('clock-3',15)}Use ${due(x)}${btn('recipes',icon('chef-hat',16)+'Recipes','pill')}</div>`:'<p>This shelf is empty.</p>'
 $('#shelves').innerHTML=door?`<div class="paper shelf"><div class="shelf-tabs">${tabs}</div>${info}</div>`:'<p>Open the Door to Explore Your Shelves.</p>'
}
function shelfFor(i){
 const id=home.items[i].id
 return ['milk','tomato'].includes(id)?0:['spinach','eggs'].includes(id)?1:['bread-loaf','orange','steak'].includes(id)?2:i%3
}
function swing(next=!door){
 sound.play(next?'open':'shut');door=next
 if(model){model.setOpen(next);modelControls()}else populate()
}
function modelControls(){
 const bar=$('#model-controls')
 if(!bar||!model)return
 const status=model.arState,inRoom=['found','paused','placed','scanning','starting'].includes(status)
 $('#page').classList.toggle('immersive',inRoom)
 const buttons=btn('door',door?'Close Fridge':'Open Fridge','pill')
 bar.innerHTML=inRoom?({found:cta('xrPlace','Place Fridge Here'),paused:'Tracking Paused',placed:buttons,scanning:'Looking for a Surface',starting:'Opening Camera…'}[status])+btn('xrStop','Exit AR','alt'):buttons+'<small>Drag to turn'+(model.basic?'':' · Pinch to zoom')+'</small>'+quickLook()+(model.native?btn('xr','Place in Room','alt'):'')
}
function attachRoom(){
 if(stream)attachVideo()
 if(scanStage==='model'){
  model=FridgiModel.open($('#canvas'),{open:door,stocked:home.items.some(x=>x.n),overlayRoot:$('#page'),onStatus:status=>{
   if(status==='error'&&$('#model-controls'))turntable()
  },onARState:s=>{modelControls();if(s==='unavailable')notify('Room tracking unavailable')},onToggle:swing})
  const current=model
  current.ready.then(async ok=>{if(ok&&current===model){current.native=await current.supportsAR();modelControls()}})
 }
 if($('#shelves')){
  const frame=$('.fridge-frame')
  frame.style.translate=anchor.map(n=>n+'px').join(' ')
  populate()
 }
}
// Low-power fallback uses the supplied turnaround views, including the door arc.
function turntable(){
 const div=$('#canvas')
 div.innerHTML='<img draggable="false" alt="Fridge, drag left or right to rotate"><div class="turn">'+small('rotate:-1','chevron-left','Turn left')+small('rotate:1','chevron-right','Turn right')+'</div>'
 const img=$('img',div),stock=home.items.some(x=>x.n)
 let index=1,frame=door?4:0,animation,x0=null
 function draw(){img.src='/model/frames/'+index+'-'+(stock?frame:frame===4?5:0)+'.webp'}
 function rotate(by){index=(index+by+8)%8;draw()}
 function animate(open){
  clearInterval(animation)
  const target=open?4:0
  if(!stock||matchMedia('(prefers-reduced-motion:reduce)').matches){frame=target;draw();return}
  animation=setInterval(()=>{frame+=Math.sign(target-frame);draw();if(frame===target)clearInterval(animation)},92)
 }
 img.onpointerdown=e=>{x0=e.clientX;img.setPointerCapture(e.pointerId)}
 img.onpointermove=e=>{if(x0!==null&&Math.abs(e.clientX-x0)>27){rotate(Math.sign(x0-e.clientX));x0=e.clientX}}
 img.onpointerup=img.onpointercancel=()=>x0=null
 model={basic:true,rotate,setOpen:animate,reset:()=>{index=1;draw()},destroy:()=>clearInterval(animation)}
 draw();modelControls()
}
