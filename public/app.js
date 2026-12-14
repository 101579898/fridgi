const cloudMode=globalThis.fridgiCloud
const app=$('#fridgi'),page=$('#page'),dialog=$('#modal')
if(!cloudMode)state.signed=true
let route='scan',register=false,joining=false,entryDraft=['',''],moveGuest,timer
const tabs=[['scan','scan-line','Scan'],['home','refrigerator','My Fridge'],['shopping','shopping-basket','Shopping'],['meal','cooking-pot','Meal Prep'],['house','house','Household']]
const preferenceLabels=['Flash When Opening the Camera','Shelf to Show First','Group Groceries By']
const preferenceValues=[['Off','On'],shelves,['Aisle','One List']]
const prefNames=['Receipt Scanning','Fridge View','Shopping List']
const tabset=(values,index,cmd)=>'<div class="tabs">'+values.map((v,i)=>btn(cmd+':'+i,v,i===index?'active':'')).join('')+'</div>'
const heading=(text,right='')=>'<div class="heading bar"><h1>'+text+'</h1>'+right+'</div>'
function notify(text){
 if(cloudMode?.confirm('text',text))return
 const out=$('#feedback');out.textContent=text;clearTimeout(timer)
 timer=setTimeout(()=>out.textContent='',2800)
}
function dismiss(){dialog.close();dialog.replaceChildren()}
function sheet(title,body,full=false,footer=''){
 const back=btn('close',icon('chevron-left',16)+(route==='meal'?'Back to Meal Plan':'Back to Recipes'),'back')
 dialog.className=full?'reader':''
 dialog.setAttribute('aria-label',title)
 dialog.innerHTML=`${full?back:''}<div class="modal-heading bar"><h2>${esc(title)}</h2>${full?'':small('close','x','Close')}</div><div class="inside scroll">${body}</div>${footer?'<div class="action">'+footer+'</div>':''}<div role="status" class="message"></div>`
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientY<dialog.getBoundingClientRect().top){sound.play('tap');dismiss()}})
function header(){
 const saved=state.code==='FRIDGE'?'$5.75':'$0.00'
 const pair={
 home:['<span>'+icon('refrigerator')+'My Fridge</span>',small('notifications','bell','Expiry reminders')],
 scan:[btn('history',icon('history')+'Past'),small('history','receipt-text','Receipt history')],
 shopping:[btn('savings',icon('piggy-bank')+'Saved This Month <span class="divider">'+saved+'</span>'),small('pref:2','sliders-horizontal','Shopping settings')],
 meal:[btn('recipes',icon('book-open')+'Recipes'),btn('plans','Plans')],
 house:[btn('members',icon('users-round')+(cloudMode?.guest?'Guest Mode':'People')),btn('settings','Settings')]
 }[route]
 return '<header class="bar">'+pair.join('')+'</header>'
}
function nav(){
 return '<nav aria-label="Main">'+tabs.map(([id,n,text])=>`<button type="button" data-do="nav:${id}" ${route===id?'aria-current="page"':''}><span>${icon(n,21)}${text}</span></button>`).join('')+'</nav>'
}
function login(){
 return `<div class="welcome"><div class="brand">${image('login')}<div><h1>Fridgi</h1><p>Get to Know<br>Your Groceries</p></div></div>
 <form id="login" autocomplete="off">${register?'<h2>Create Account</h2>':''}
 <label class="field">${icon('mail',19)}<input ${cloudMode?'required name="email" type="email" autocomplete="username"':'autocomplete="off"'} aria-label="Email Address" inputmode="email" placeholder="Email Address"></label>
 <label class="field">${icon('lock-keyhole',19)}<input ${cloudMode?'required name="password" autocomplete="'+(register?'new-password':'current-password')+'"':'autocomplete="off"'} aria-label="Password" type="password" placeholder="Password" id="password">${small('reveal','eye','Show password')}</label>
 <div class="forgot">${register?'':btn('forgot','Forgot Password?')}</div>${submit(register?'Create Account':'Sign In')}
 ${cloudMode?btn('guest','Continue as Guest','guest-link'):''}
 <div class="or">Or Continue With</div>
 <div class="social">${btn('provider:Apple','<svg width="16" height="17" viewBox="0 0 16 19" fill="#151515"><path d="M8 4C8 2 9 1 12 0Q12 3 8 4M14.8 6Q11 10 15.6 13Q13.2 19 10.8 18Q8 17 6 18C1 19 -3 5 5 4.5Q8 5.7 10 4.6Q13 3.8 14.8 6"/></svg>Apple')}${btn('provider:Google','<b>G</b> Google')}</div>
 <div class="signup">${register?'Already Have an Account?':'New to Fridgi?'}${btn('register',register?'Sign In':'Create Account')}</div>
 ${cloudMode?'<small role="alert" class="notice error"></small>':'<small class="notice">Local preview · Leave both fields blank</small>'}</form></div>`
}
function setup(){
 return `<div class="welcome"><header>${btn(cloudMode&&state.signed?'house':'login',icon('chevron-left',17)+'Account')}</header>
 <h1>Create or Join<br>a Household</h1><p>Share a Fridge and Shopping List With the People You Live With.</p>
 ${tabset(['Create','Join'],Number(joining),'join')}
 <form id="household"><label>${joining?'Invite Code':'Household Name'}<input name="value" required maxlength="${joining?(cloudMode?16:6):42}" value="${esc(entryDraft[+joining])}" placeholder="${joining?(cloudMode?'12-Character Code':'Six-Character Code'):'Our Kitchen'}"></label>
 <small>${joining?(cloudMode?'Enter the single-use code from your housemate.':'Enter a code created in this browser, or try FRIDGE for the sample.'):cloudMode?'You can invite someone once your household is ready.':'Your household will be saved in this browser.'}</small>
 ${cloudMode?.moveOptions(moveGuest)||''}<span class="error" role="alert"></span>${image('housemates')}${submit(joining?'Join Household':'Create Household')}</form></div>`
}
function household(){
 const summary=['Flash '+preferenceValues[0][state.prefs[0]],'Opens to '+shelves[state.prefs[1]],state.prefs[2]?'One List':'Grouped by Aisle']
 const rows=prefNames.map((n,i)=>btn('pref:'+i,icon(['scan-line','refrigerator','shopping-basket'][i],20)+textPair(n,summary[i])+icon('chevron-right',16),'pref line')).join('')
 const guest=cloudMode?.guest
 const action=guest?btn('guestSignup',icon('users-round',17)+'Create Account'):btn('invite',icon('users-round',17)+'Invite Someone')
 const note=guest?'<small class="guest-note">Saved Only on This Device</small>':''
 return heading(esc(home.name))+`<section class="panel scroll household"><h2>App Preferences</h2>${rows}<div class="bar invite">${btn('mine',icon('carrot',17)+'My Groceries')}${action}</div>${note}${cloudMode?.status()||''}${btn(guest?'leaveGuest':'login',(guest?'Leave Guest Mode':'Sign Out')+icon('log-out',16),'sign-out')}${activityFeed()}</section>`
}
function settings(){
 sheet('Settings',`<form id="settings">${preferenceLabels.map((v,i)=>select('p'+i,v,preferenceValues[i],state.prefs[i])).join('')}
 <label>Appearance<select name="appearance" aria-label="Appearance">${appearance.values.map(value=>'<option value="'+value+'" '+(appearance.choice===value?'selected':'')+'>'+({system:'System Default',light:'Light',dark:'Dark'})[value]+'</option>').join('')}</select></label>
 ${cloudMode && !cloudMode.guest ? '<label>Name in Household<input name="memberName" autocomplete="given-name" maxlength="40" required value="'+esc(activityName())+'"></label>' : ''}
 <label class="switch">Sound Effects<input role="switch" type="checkbox" name="sound" ${sound.on?'checked':''}></label>${submit('Save Settings')}</form>`)
}
function invite(){
 sheet('Invite Someone','<p class="hint">This code opens '+esc(home.name)+' in this browser only. Teammates on other devices can’t join yet.</p><p class="invite-code">'+state.code+'</p>'+cta('close','Done'))
}
function openKitchen(code){
 state.code=code;home=state.houses[code];state.signed=true;ordering=shopView=0;filter='All';save();goto('home')
}
function render(){
 dismiss()
 $('#feedback').textContent=''
 page.className=route
 const isTab=tabs.some(t=>t[0]===route)
 const contents=({login,setup,home:fridge,scan:scanner,house:household,shopping,meal,room,camera:captureView})[route]()
 page.innerHTML=isTab?'<div class="screen">'+header()+contents+'</div>'+nav():contents
 page.scrollTop=0
 if(route==='room')attachRoom()
 if(cloudMode)queueMicrotask(cloudMode.flush)
 if(route==='home')$('.chip.selected')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function goto(next){
 if(next!=='room'||route==='camera')exitCamera()
 route=next
 if(route==='login'){state.signed=false;register=false;if(!cloudMode)save()}
 if(route==='setup'){joining=false;entryDraft=['',''];moveGuest=undefined}
 render()
}
function enterFridge(item){
 shelf=item===undefined?state.prefs[1]:shelfFor(item)
 focusIndex=item;door=item!==undefined;anchor=[0,0];stage('permission')
}
const actions={
 close:dismiss,home:()=>goto('home'),scan:()=>goto('scan'),meal:()=>goto('meal'),login:()=>goto('login'),setup:()=>goto('setup'),
 register(){register=!register;render()},
 reveal(){const p=$('#password');p.type=p.type==='password'?'text':'password';const b=$('[data-do="reveal"]');b.innerHTML=icon(p.type==='text'?'eye-off':'eye');b.ariaLabel=p.type==='text'?'Hide password':'Show password'},
 forgot:()=>sheet('Forgot Password?','<p class="hint">This local preview saves no passwords. Leave both fields blank to open the sample household.</p>'+cta('close','Got It')),
 provider:n=>sheet(n+' Sign In','<p class="hint">Provider sign-in isn’t connected in this preview. You can use Fridgi on this device without an account.</p>'+cta(register?'setup':'continue','Continue on This Device')),
 continue:()=>openKitchen(state.code),
 join(i){
  entryDraft[+joining]=$('#household input').value
  if(!joining)moveGuest=$('#household [name=moveGuest]')?.checked
  joining=!!+i;render()
 },
 settings,invite,members:()=>sheet('People','<p class="hint">Households on this device</p>'+Object.entries(state.houses).map(([code,h])=>rowLink('switch:'+code,esc(h.name),circle(code===state.code))).join('')+btn('setup','Create or Join a Household','alt')),
 switch:openKitchen,mine:()=>{ordering=3;filter='All';goto('home')},
 pref:i=>sheet(prefNames[i],'<p class="hint">'+preferenceLabels[i]+'</p>'+preferenceValues[i].map((v,n)=>rowLink('preference:'+i+':'+n,v,circle(state.prefs[i]===n))).join('')),
 preference(i,n){state.prefs[i]=+n;save();render();notify('Preference Saved')},
 notifications:()=>sheet('Expiry Reminders',shortLife().map(x=>detailLine(x,'item:'+x.i,due(x))).join('')||'<p>No groceries due within two days.</p>'),
 item:n=>itemModal(+n),qty:n=>itemModal(selectedItem,used+Number(n)),
 owner:()=>sheet('Change Owner',people.map((p,i)=>rowLink('assign:'+i,p,circle(home.items[selectedItem].owner===i))).join('')),
 assign(i){home.items[selectedItem].owner=+i;save();render();itemModal(selectedItem)},
 consume(){const item=home.items[selectedItem];const amount=Math.min(used,item.n);item.n-=amount;recordActivity('used',item,amount);save();render();notify(item.name+' · '+countText(item)+' Left')},
 filter(i){filter=['All',...groups][i];render()},
 search:()=>finder('search'),sort:()=>sheet('Sort Inventory',['All Items','Soonest Expiry','Name, A to Z','Only Mine'].map((v,i)=>rowLink('order:'+i,v,circle(ordering===i))).join('')),
 order(i){ordering=+i;render()},
 savings:()=>sheet('Saved This Month',state.code==='FRIDGE'?['Bread','Blueberries','Oranges'].map((n,i)=>totalRow(n,money([125,250,200][i]))).join('')+totalRow('Total Saved','$5.75'):'<p>No past savings yet.</p>'),
 add:()=>finder('add'),buy:id=>{addToList(id);save()},
 tab(i){shopView=+i;render()},
 check(i){
 const area=$('.list'),y=area.scrollTop
 const x=home.list[i];x.done=!x.done;if(x.done)recordActivity('purchased',x);save();render();$('.list').scrollTop=y
 },
 coupon(i){home.list[i].coupon=!home.list[i].coupon;save();render()},
 manual(){if(route==='camera')goto('scan');manualEntry()},suggest:useSuggestion,
 store(id){addStock(product(id));filter='All';if(save()){sound.play('saved');goto('home');notify(titleOf(id)+' Added to Your Fridge')}},
 history:()=>sheet('Past Receipts',home.receipts.map((r,i)=>rowLink('review:'+i,esc(r.name)+' · '+money(r.lines.reduce((s,x)=>s+x.price,0)))).join('')||'<p class="hint">No receipts yet.</p>'),
 review:i=>review(+i),edit:i=>editLine(+i),stored:()=>$('.message').textContent='Already added to your fridge',
 select(i){const x=home.receipts[receiptIndex].lines[i];x.checked=!x.checked;save();const top=$('.inside').scrollTop;review();$('.inside').scrollTop=top},
 all(){home.receipts[receiptIndex].lines.forEach(x=>x.checked=true);review()},
 saveReceipt,upload:()=>$('#library').click(),captureMode(){goto('camera');startVideo()},torch,shutter:takePicture,sample:()=>acceptReceipt(sampleReceipt()),
 recipes(){shopView=2;goto('shopping')},recipe:i=>readRecipe(i),createRecipe,ideas(){theme=-1;ideaBox()},
 theme(i){theme=theme===+i?-1:+i;ideaBox()},generate(){generateIdeas();save()},
 method(n){stepMode=!!+n;readRecipe()},
 step(i){const y=$('.inside').scrollTop;stepsDone.has(+i)?stepsDone.delete(+i):stepsDone.add(+i);readRecipe();$('.inside').scrollTop=y},
 next(){const i=dish.steps.findIndex((_,j)=>!stepsDone.has(j));if(i===-1){dismiss();notify('Recipe Complete');return}
 stepsDone.add(i);readRecipe();$('ol .number:not(.marked)')?.scrollIntoView({block:'nearest'})},
 keep(){home.custom.push(dish);save();render();readRecipe(recipeList().length-1)},
 missing(){const ids=missingFor(dish);ids.forEach(appendListItem);save();shopView=0;goto('shopping');notify(ids.length===1?titleOf(ids[0])+' Added to List':ids.length+' Items Added')},
 budget:budgetEditor,estimate,plans(){duration=Math.max(7,home.plan.days);plans()},
 days(i){const n=[3,7,14][i];if(!home.plan.tier&&n!==3){duration=n;plans();return}home.plan.days=n;save();render()},
 free(){Object.assign(home.plan,{tier:0,days:3,seats:1});save();render()},offer:n=>checkout(+n),activate:n=>activate(+n),
 fridge:()=>enterFridge(),viewShelf:()=>enterFridge(selectedItem),options,
 help:()=>sheet('Place Your Fridge','<p class="hint">The camera preview places the illustration on screen. To place a 3D fridge in a room, use Quick Look on iPhone or a browser with AR support.</p>'+quickLook()+cta('3d','Explore in 3D')),
 allow:()=>startVideo(true),flat(){anchor=[0,0];stage('flat')},newspot:()=>stage('permission'),place:()=>stage('place'),rescan:()=>stage('scanning'),unavailable:()=>stage('unavailable'),
 anchor(_,e){
 const rect=e.target.closest('button').getBoundingClientRect()
 anchor=[Math.round(((e.clientX-rect.left)/rect.width-.5)*90),Math.round(((e.clientY-rect.top)/rect.height-.5)*40)]
 $('.place .cabinet').style.translate=anchor.map(n=>n+'px').join(' ')
 },
 confirmPlace:()=>stage('live'),door:()=>swing(),shelf(i){shelf=+i;focusIndex=undefined;populate()},
 spot(i){focusIndex=+i;shelf=shelfFor(focusIndex);populate()},
 reset(){if(model)return model.reset();anchor=[0,0];render()},
 rotate:n=>model?.rotate(+n),'3d':()=>stage('model'),xr:()=>model.startAR(),xrPlace:()=>model.place(),xrStop:()=>model.stopAR()
}
app.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]')
 if(!b)return
 const [cmd,arg,arg2]=b.dataset.do.split(':')
 if(cmd==='nav'){
  if(route===arg)return
  sound.play('nav');if(arg==='shopping')shopView=0;goto(arg);return
 }
 const cue=cmd==='check'&&!home.list[arg].done?'tick':'tap'
 if(!['saveReceipt','store','activate','door','shutter'].includes(cmd))sound.play(cue)
 if(cloudMode){
  if(cmd==='keepBoth'||cmd==='retrySync')return cloudMode[cmd]()
  if(cmd==='guest')return cloudMode.beginGuest()
  if(cmd==='guestSignup'||cmd==='leaveGuest')return cloudMode.leaveGuest(cmd==='guestSignup')
  if(cmd==='login')return cloudMode.logout()
  if(cmd==='provider')return cloudMode.provider(arg)
  if(['invite','members','forgot','switch','generateIcon','previewIcon','approveIcon','rejectIcon'].includes(cmd))return cloudMode[cmd](arg)
 }
 actions[cmd]?.(arg,arg2??e)
})
app.addEventListener('submit',e=>{
 e.preventDefault()
 const form=e.target,data=Object.fromEntries(new FormData(form))
 if(form.id==='typed')return finishEntry(form,data)
 if(form.id==='settings')sound.set(!!data.sound)
 sound.play('tap')
 switch(form.id){
 case 'login':if(cloudMode)return cloudMode.login(data,register);if(register)goto('setup');else openKitchen(state.code);break
 case 'household':{
 if(cloudMode)return cloudMode.setup(data.value,!!data.moveGuest)
 const value=data.value.trim()
 let code=value.toUpperCase()
 if(!value||joining&&!Object.hasOwn(state.houses,code)){$('.error').textContent=joining?'Try FRIDGE or a code created on this device.':'Enter a household name.';return}
 if(!joining){do{code=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')}while(state.houses[code]);state.houses[code]=kitchen(value)}
 openKitchen(code);if(!joining){goto('house');invite()}else notify('Joined '+home.name)
 break}
 case 'settings':{
  const name=data.memberName?.trim()
  if(data.memberName!==undefined&&!name){form.elements.memberName.setCustomValidity('Enter your household name.');form.elements.memberName.reportValidity();form.elements.memberName.oninput=()=>form.elements.memberName.setCustomValidity('');return}
  if(name && name!==activityName())(home.memberNames??={})[cloudMode.mine]=name
  const stored=appearance.save(data.appearance)
  state.prefs=[+data.p0,+data.p1,+data.p2]
  if(save()){dismiss();notify(stored?'Settings Saved':'Appearance applied for this session only.')}
  break
 }
 case 'edit':home.receipts[receiptIndex].lines[form.dataset.index]={...product(pantry[data.item][1],+data.count,Math.round(data.price*100)),checked:true};save();render();review();break
 case 'budget':Object.assign(home.plan,{budget:Math.round(data.budget*100),store:+data.store,seats:+(data.people||0)+1});save();render();notify('Plan Updated');break
 case 'create':{
 const split=s=>s.split('\n').map(x=>x.trim()).filter(Boolean)
 if(!data.name.trim()||!split(data.steps).length||!split(data.lines).length){$('.message').textContent='Add a name, ingredients and steps.';return}
 home.custom.push({name:data.name.trim(),art:dishes[data.art][1],min:+data.min,serves:+data.serves,steps:split(data.steps).map(x=>['',x]),lines:split(data.lines),ids:[]})
 save();render();readRecipe(recipeList().length-1);break}
 }
})
$('#library').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)readPhoto(file)}
function fitViewport(){
 const vv=window.visualViewport
 if(vv&&vv.scale===1){
 app.style.height=vv.height+'px';app.style.top=vv.offsetTop+'px'
 document.documentElement.style.setProperty('--frameHeight',vv.height+'px');document.documentElement.style.setProperty('--frameOffset',vv.offsetTop+'px')
 const active=document.activeElement
 if(active?.matches('input,textarea,select'))requestAnimationFrame(()=>active.scrollIntoView({block:'nearest'}))
 }
}
window.visualViewport?.addEventListener('resize',fitViewport)
window.visualViewport?.addEventListener('scroll',fitViewport)
window.addEventListener('resize',fitViewport)
window.addEventListener('pagehide',exitCamera)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&stream){if(route==='room')stage('lost');else goto('scan')}})
fitViewport()
if(cloudMode){
 dialog.addEventListener('close',()=>cloudMode.flush())
 cloudMode.start()
}else if(document.documentElement.hasAttribute('data-connected')){
 page.textContent='Unable to load sign-in. Please reconnect and reload.'
}else render()

dialog.addEventListener('change',event=>{
 if(event.target.matches('input[role=switch]'))sound.set(event.target.checked)
})
