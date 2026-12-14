'use strict'
const $=(selector,parent=document)=>parent.querySelector(selector)
const esc=t=>String(t??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const icon=(n,s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${vectors[n]||''}</svg>`
const btn=(cmd,body,style='',label='')=>`<button type="button" data-do="${esc(cmd)}" class="${style}" ${label?'aria-label="'+esc(label)+'"':''}>${body}</button>`
const cta=(cmd,text)=>btn(cmd,text,'primary')
const small=(cmd,name,label)=>btn(cmd,icon(name,19),'square',label)
const rowLink=(cmd,text,end=icon('chevron-right',16))=>btn(cmd,`<span>${text}</span>${end}`,'option')
const money=c=>'$'+(c/100).toFixed(2)
const circle=checked=>`<i class="circle ${checked?'checked':''}">${checked?icon('check',13):''}</i>`
const textPair=(a,b)=>`<span class="pair">${esc(a)}<small>${esc(b)}</small></span>`
const totalRow=(title,value)=>`<div class="total"><span>${title}</span><span>${value}</span></div>`
const select=(id,title,labels,value)=>`<label>${title}<select name="${id}">${labels.map((n,i)=>`<option value="${i}" ${i===value?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`
const submit=text=>`<button type="submit" class="primary">${text}</button>`
const pantry=catalog.filter(c=>c[2]!=='Dish')
const dishes=catalog.filter(c=>c[2]==='Dish')
const goods=Object.fromEntries(catalog.map(c=>[c[1],c]))
const image=(id,cls='')=>`<img data-food="${esc(id)}" src="${foodRecord(id==='cheddar'?'cheese':id==='cheese'?'cheddar':id)?.[3]||'/visuals/'+id+'.webp'}" alt="" draggable="false" class="${cls}">`
const labels={milk:'2% Milk',tomato:'Tomatoes',banana:'Bananas',orange:'Oranges',strawberry:'Strawberries',avocado:'Avocados','bread-loaf':'Bread',potato:'Potatoes',lemon:'Lemons','bell-pepper':'Bell Peppers',mushroom:'Mushrooms'}
const titleOf=id=>labels[id]||foodRecord(id)?.[0]||'Grocery'
const unit={milk:'Carton',bread:'Loaf','bread-loaf':'Loaf',spinach:'Bag',orange:'Bag',blueberries:'Pack',broccoli:'Head',banana:'Bunch',strawberry:'Pack',cheddar:'Block',steak:'Pack',potato:'Bag',garlic:'Bulb',spaghetti:'Pack'}
const prices={banana:189,strawberry:449,eggs:349,cheddar:599,spinach:329,tomato:349,milk:429,bread:299,orange:499,avocado:149,broccoli:299,spaghetti:229,potato:299,'bell-pepper':399,mushroom:279,garlic:99,'brown-rice':349,carrot:249,chickpeas:159,cauliflower:349,farfalle:229,'red-lentils':299}
const discounts={eggs:100,cheddar:200,strawberry:150}
const countText=(x)=>[x.n,x.unit?(x.n>1?(x.unit==='Loaf'?'Loaves':x.unit+'s'):x.unit):''].filter(Boolean).join(' ')
const product=(id,n=1,price=prices[id]??249)=>({id,n,name:titleOf(id),unit:unit[id]||'',price})
const today=()=>{const t=new Date();return Math.floor(Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())/86400000)}
const days=x=>x.until-today()
const due=x=>days(x)<0?'Past Estimate':days(x)===0?'Today':days(x)===1?'Tomorrow':'In '+days(x)+' Days'
const people=['Shared','Mekaeda']
const groups=['Produce','Dairy & Eggs','Bakery','Meat','Pantry']
const shelves=['Top Shelf','Middle Shelf','Bottom Shelf']
function sampleReceipt(){
  return {name:'Fresh Market',date:today(),lines:[['milk',1,429],['tomato',3,349],['bread',1,299],['spinach',1,329],['eggs',6,449],['orange',1,499]].map(args=>({...product(...args),checked:true}))}
}
function kitchen(name,example=false){
  const stock=[['tomato',3,0,0],['spinach',1,1,1],['milk',1,0,2],['avocado',2,0,4],['blueberries',1,0,5],['eggs',6,1,8],['broccoli',1,0,6],['bread-loaf',1,1,3],['orange',1,0,9],['steak',1,0,3],['lemon',2,0,10],['cheddar',1,0,12]]
  const list=['banana','strawberry','eggs','cheddar'].map(id=>({...product(id),unit:id==='eggs'?'Dozen':unit[id]}))
  return {name,items:example?stock.map(([id,n,owner,d])=>({...product(id,n),owner,until:today()+d})):[],list:example?list:[],receipts:example?[sampleReceipt()]:[],custom:[],plan:{days:3,budget:2500,store:0,seats:1,tier:0},ideas:[]}
}
const cacheKey='fridgi.personal.v2'
let state={code:'FRIDGE',houses:{FRIDGE:kitchen('Our Household',true)},prefs:[0,0,0],signed:false}
if(!globalThis.fridgiCloud)try{const data=JSON.parse(localStorage.getItem(cacheKey));if(data?.houses?.[data.code])state=data}catch{}
// Retain existing groceries when retired sample owners disappear from the picker.
for(const house of Object.values(state.houses)){
  for(const item of house.items)if(item.owner===2||item.owner===3)item.owner=0
}
let home=state.houses[state.code]
function save(){
  if(globalThis.fridgiCloud)return fridgiCloud.save()
  try{localStorage.setItem(cacheKey,JSON.stringify(state));return true}
  catch{notify('Storage unavailable. Changes are temporary.');return false}
}
let filter='All',ordering=0,shopView=0,selectedItem=0,used=1,receiptIndex=0
const inventoryRows=()=>home.items.map((x,i)=>({...x,i})).filter(x=>x.n>0)
const shortLife=()=>inventoryRows().filter(x=>days(x)<=2).sort((a,b)=>days(a)-days(b))
const detailLine=(x,cmd,sub,tail='')=>btn(cmd,image(x.id)+textPair(x.name,sub)+tail,'grocery line')
function fridge(){
 const urgent=shortLife().slice(0,3)
 const full=inventoryRows()
 const filters=['All',...groups].map((name,i)=>btn('filter:'+i,name,'chip '+(name===filter?'selected':''))).join('')
 let rows=full.filter(x=>filter==='All'||foodRecord(x.id)[2]===filter)
 if(ordering===1)rows.sort((a,b)=>a.until-b.until)
 if(ordering===2)rows.sort((a,b)=>a.name.localeCompare(b.name))
 if(ordering===3)rows=rows.filter(x=>x.owner===(globalThis.fridgiCloud?.mine||1))
 if(!ordering&&filter==='All')rows.sort((a,b)=>Number(urgent.some(x=>x.i===a.i))-Number(urgent.some(x=>x.i===b.i)))
 const cards=urgent.map(x=>btn('item:'+x.i,image(x.id)+textPair(x.name,due(x)),'fresh')).join('')
 return heading('Use First',btn('fridge',icon('refrigerator',16)+'View Fridge','pill'))+
 (full.length?`<div class="panel stock"><section class="paper soon"><small>${icon('clock-3',14)}Expires Within Two Days</small><div class="trio">${cards||'<p class="hint">Nothing due in the next two days.</p>'}</div></section>
 <div class="bar tools"><h2>Inventory</h2>${small('search','search','Search groceries')}${small('sort','sliders-horizontal','Sort inventory')}</div>
 <div class="filters">${filters}</div><div class="rows scroll">${rows.map(x=>detailLine(x,'item:'+x.i,countText(x)+' · '+people[x.owner],'<small>'+due(x)+'</small>')).join('')||'<p class="hint">No groceries in this category.</p>'}</div></div>`:
 `<div class="panel scroll empty">${image('milk')}<h2>Your Fridge Is Empty</h2>${cta('scan','Scan a Receipt')}${btn('manual','Enter Manually')}</div>`)
}
function itemModal(i,amount=1){
 const x=home.items[i];selectedItem=i;used=Math.min(x.n,Math.max(amount,1))
 if(!x.n)return dismiss()
 sheet(x.name,`<div class="spot">${image(x.id)}<p>${esc(countText(x))} Left · ${people[x.owner]}</p></div>${totalRow('Estimated Expiry',due(x))}
 <div class="step"><span>Quantity Used</span>${small('qty:-1','minus','Use one fewer')}<span>${used}</span>${small('qty:1','plus','Use one more')}</div>${cta('consume','Mark as Used')}<div class="options">${rowLink('owner','Change Owner')+ (route==='room'?'':rowLink('viewShelf','See on Shelf',icon('box')))+rowLink('buy:'+x.id,home.list.some(p=>p.id===x.id)?'View Shopping List':'Add to Shopping List',icon('shopping-basket',16))}${globalThis.fridgiCloud?.offer(x.id)||''}</div>`)
}
const activityText = {
 added: food=>'added '+food+' to the fridge',
 used: food=>'used '+food,
 listed: food=>'added '+food+' to the shopping list',
 purchased: food=>'purchased '+food
}
const activityLimit = 100
function activityName(){
 const cloud = globalThis.fridgiCloud
 return home.memberNames?.[cloud?.mine || 1] || cloud?.activityName || 'Mekaeda'
}
function recordActivity(type, row, quantity = row.n){
 if(quantity <= 0)return
 const entries = home.activity ??= []
 entries.unshift({type, id:row.id, quantity, actor:activityName(), at:Date.now()})
 if(entries.length > activityLimit)entries.length = activityLimit
}
function activityFeed(){
 const entries = home.activity || []
 const format = new Intl.DateTimeFormat(undefined, {dateStyle:'medium', timeStyle:'short'})
 const rows = entries.map(entry => {
   const date = new Date(entry.at)
   const action = entry.actor+' '+activityText[entry.type](titleOf(entry.id))
   return '<li class="grocery line">'+image(entry.id)+'<span class="pair"><span>'+esc(action)+'</span>'+
     '<small>Qty '+entry.quantity+' · <time datetime="'+date.toISOString()+'">'+esc(format.format(date))+'</time></small></span></li>'
 }).join('')
 return '<section class="activity" aria-labelledby="activity-title"><h2 id="activity-title">Household Activity</h2>'+
   (rows ? '<ol>'+rows+'</ol>' : '<p class="hint">Groceries You Add, Use, List or Purchase Will Appear Here.</p>')+'</section>'
}
function addStock(x){
 const row=home.items.find(r=>r.id===x.id)
 if(row){if(!row.n)row.until=today()+5;row.n+=x.n}
 else home.items.push({...product(x.id,x.n,x.price),owner:0,until:today()+5})
 recordActivity('added',x)
}
function shopping(){
 const discountsLeft=home.list.reduce((v,x)=>v+(x.coupon?0:discounts[x.id]||0),0)
 const price=x=>x.price-(x.coupon?discounts[x.id]||0:0)
 const sum=home.list.reduce((v,x)=>v+price(x),0)
 const total=totalRow('Estimated Total',money(sum))
 const tabs=tabset(['List','Coupons','Recipes'],shopView,'tab')
 const top=heading(shopView===2?'Recipes':'Shopping List',shopView===2?btn('createRecipe',icon('plus',15)+'Create'):btn('add',icon('plus',22),'round','Add item'))+tabs
 if(shopView===2)return top+recipeBook()
 if(shopView===1)return top+`<section class="panel scroll coupons"><h2>Available Coupons</h2>${home.list.slice().sort((a,b)=>['eggs','cheddar','strawberry'].indexOf(a.id)-['eggs','cheddar','strawberry'].indexOf(b.id)).map(x=>discounts[x.id]?detailLine(x,'coupon:'+home.list.indexOf(x),'Save '+money(discounts[x.id]),circle(x.coupon)):'').join('')||'<p class="hint">No coupons for these groceries.</p>'}${total}</section>`
 const sections=(state.prefs[2]?['To Pick Up']:groups).map(group=>{
 const rows=home.list.map((x,i)=>state.prefs[2]||group===foodRecord(x.id)[2]?btn('check:'+i,circle(x.done)+image(x.id)+textPair(x.name,countText(x))+'<span>'+money(price(x))+'</span>','listrow line '+(x.done?'done':'')):'').join('')
 return rows?'<section><h3>'+group+'</h3>'+rows+'</section>':''
 }).join('')
 return top+`<section class="panel shopping">${discountsLeft||home.list.some(x=>x.coupon)?btn('tab:1',`<span class="bag">${image('apple')+image('apple')+image('apple')}</span>${textPair(discountsLeft?'Save '+money(discountsLeft)+' More':'Coupons Applied','Available on This List')}`,'paper savings'):''}
 <div class="scroll list">${sections||cta('add','Add Your First Item')}</div>${total}</section>`
}
function appendListItem(id){
 if(home.list.some(x=>x.id===id))return
 const row=product(id)
 home.list.push(row)
 recordActivity('listed',row)
}
function addToList(id){
 appendListItem(id)
 shopView=0;goto('shopping')
 const target=$('[data-do="check:'+home.list.findIndex(x=>x.id===id)+'"]')
 target?.scrollIntoView({block:'nearest'})
 notify(titleOf(id)+' on Your List')
}
function finder(mode){
 const finding=mode==='search'
 sheet(({add:'Add to List',manual:'Add to Fridge',search:'Find Groceries'})[mode],`<input type="search" aria-label="Grocery name" placeholder="Search Groceries"><div id="matches"></div>`)
 const field=$('#modal input')
 function update(){
  const result=(finding?inventoryRows():groceryOptions()).filter(x=>(x.name+' '+x.id).toLowerCase().includes(field.value.toLowerCase().trim()))
  $('#matches').innerHTML=result.map(x=>detailLine(x,finding?'item:'+x.i:(mode==='add'?'buy:':'store:')+x.id,finding?people[x.owner]+' · '+due(x):countText(x),icon(finding?'chevron-right':'plus'))).join('')||'<p class="hint">No matches. Try a shorter name.</p>'
 }
 field.oninput=update;update();field.focus()
}
function scanner(){
 const r=home.receipts[0]
 return heading('Scan Receipt')+`<section class="panel scroll scanpage">
 ${image('pocket','scene')}${cta('captureMode',icon('camera',20)+'Take a Photo')}
 <div class="sources">${btn('upload',icon('image',17)+'Upload Receipt')}${btn('manual',icon('pencil-line',17)+'Enter Manually')}</div>
 ${r?`<div class="bar"><h2>Latest Receipt</h2><small>${r.date===today()?'Today':new Date(r.date*86400000).toISOString().slice(0,10)}</small></div>
 <section class="paper ticket">${totalRow(textPair(r.name,r.lines.length+(r.lines.length===1?' Item · ':' Items · ')+(r.lines.every(x=>x.added)?'Added to Fridge':'Ready to Review')),money(r.lines.reduce((v,x)=>v+x.price,0)))}
 <div class="receipt-strip">${r.lines.slice(0,6).map(x=>`<span>${image(x.id)}${esc(x.name)}</span>`).join('')}</div>
 ${btn('review:0','Review Items'+icon('arrow-right',16),'review')}</section>`:btn('sample','Try a Sample Receipt','option')}</section>`
}
function review(i=receiptIndex){
 receiptIndex=i
 const r=home.receipts[i],pending=r.lines.filter(x=>x.checked&&!x.added)
 const rows=r.lines.map((x,j)=>`<div class="receipt-row line">${btn(x.added?'stored':'edit:'+j,image(x.id)+textPair(x.name,countText(x))+(x.added?'':icon('pencil-line',14)),'edit')}<span>${money(x.price)}</span>${btn(x.added?'stored':'select:'+j,circle(x.checked),'pick',(x.checked?'Exclude ':'Include ')+x.name)}</div>`).join('')
 const button=pending.length?cta('saveReceipt','Add '+pending.length+(pending.length===1?' Item':' Items')+' to My Fridge'):r.lines.every(x=>x.added)?cta('home','View My Fridge'):cta('all','Select All')
 sheet('Review Receipt',`<p class="hint">${esc(r.name)} · ${r.name==='Fresh Market'?'Tap a Grocery to Edit It.':'Check each name and price.'}</p>${rows}${r.name!=='Fresh Market'?btn('edit:'+r.lines.length,'+ Add Receipt Item','extra'):''}${totalRow('Selected Total',money(pending.reduce((v,x)=>v+x.price,0)))}${button}`)
}
function editLine(j){
 const r=home.receipts[receiptIndex],x=r.lines[j]
 if(!x||typedId(x.id)||r.name==='Manual Receipt')return manualEntry(j)
 sheet('Edit Scanned Item',`<form id="edit" data-index="${j}"><div id="edited">${image(x.id)}</div>${select('item','Grocery Name',pantry.map(v=>titleOf(v[1])),pantry.findIndex(v=>v[1]===x.id))}
 <label>Quantity<input required name="count" type="number" min="1" max="999" value="${x.n}"></label>
 <label class="price-edit">Receipt Line Total<span>$<input required name="price" aria-label="Receipt line total in dollars" min="0" max="9999" type="number" step=".01" value="${(x.price/100).toFixed(2)}"></span></label>${submit('Save Changes')}</form>`)
 $('#edit select').onchange=e=>$('#edited').innerHTML=image(pantry[e.target.value][1])
}
function saveReceipt(){
 const r=home.receipts[receiptIndex],selected=r.lines.filter(x=>x.checked&&!x.added)
 if(!selected.length)return
 const before=JSON.stringify(home)
 for(const x of selected){addStock(x);x.added=true}
 if(!save()){state.houses[state.code]=home=JSON.parse(before);return}
 sound.play('saved');filter='All';goto('home');notify(selected.length+(selected.length===1?' Item':' Items')+' Added to Your Fridge')
}
