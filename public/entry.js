// Keep the input untouched during composition. The preview and saved line share one formatter.
const initialisms = new Set(['bbq','blt','cad','evoo','gmo','ipa','msg','oj','pc','uht','us','usa','usda','v8','xo'])
const connectors = new Set(['a','an','and','at','by','for','in','of','on','or','the','to','with'])
const measures = {kg:'kg',ml:'mL',l:'L',oz:'oz',lb:'lb',lbs:'lbs',mg:'mg',g:'g'}
function groceryTitle(input){
 const words=input.normalize('NFC').trim().replace(/\s+/gu,' ').split(' ')
 return words.map((word,i)=>{
  const previous=words[i-1]||''
  const lower=word.toLowerCase()
  if(i&&i<words.length-1&&connectors.has(lower))return lower
  return lower.replace(/[\p{L}\p{M}][\p{L}\p{M}\d]*(?:['’][\p{L}\p{M}]+)*/gu,(part,offset)=>{
   if(initialisms.has(part))return part.toUpperCase()
   if(Object.hasOwn(measures,part)&&/\d$/.test(offset?lower.slice(0,offset):previous))return measures[part]
   return (part[0].toUpperCase()+part.slice(1)).replace(/^([OD])(['’])(\p{L})(?=\p{L})/u,(_,a,b,c)=>a+b+c.toUpperCase())
  })
 }).join(' ')
}
const nameKey=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ').replace(/’/g,"'").toLowerCase()
const typedId=id=>id.startsWith('local-')
function foodRecord(id){
 if(!typedId(id))return goods[id]
 const record=home.foods?.find(x=>x.id===id)
 return record&&[record.name,id,record.group,globalThis.fridgiCloud?.image(id)||goods[record.picture]?.[3]||'/visuals/login.webp']
}
const groceryOptions=()=>[...pantry.map(([,id])=>product(id)),...(home.foods||[]).map(x=>product(x.id))]
function spellingDistance(a,b){
 if(Math.abs(a.length-b.length)>2)return 3
 let row=Array.from({length:b.length+1},(_,i)=>i)
 for(let i=0;i<a.length;i++){
  const next=[i+1]
  for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+Number(a[i]!==b[j])))
  row=next
 }
 return row[b.length]
}
function entryMatch(input,options){
 const key=nameKey(input)
 const exact=options.find(x=>nameKey(x.name)===key)||options.find(x=>nameKey(foodRecord(x.id)[0])===key)
 const name=exact?.name||groceryTitle(input)
 const similar=options.filter(x=>x!==exact&&nameKey(x.name).includes(key))
 if(!exact&&key.length>=4){
  const close=options.filter(x=>!similar.includes(x)).map(x=>[x,spellingDistance(key,nameKey(x.name))])
   .filter(([,d])=>d<=(key.length>6?2:1)).sort((a,b)=>a[1]-b[1])
  similar.unshift(...close.map(([x])=>x))
 }
 const picture=exact||options.filter(x=>!typedId(x.id)&&[x.name,goods[x.id][0]].some(t=>key.endsWith(' '+nameKey(t)))).sort((a,b)=>b.name.length-a.name.length)[0]
 return {name,exact,similar,picture}
}
function manualEntry(lineIndex){
 const fromReceipt=Number.isInteger(lineIndex)
 const line=fromReceipt?home.receipts[receiptIndex].lines[lineIndex]:null
 const options=groceryOptions()
 const title=fromReceipt?(line?'Edit Receipt Item':'Add Receipt Item'):'Add to Fridge'
 sheet(title,`<form id="typed" data-index="${fromReceipt?lineIndex:''}">
 <label>Grocery Name<input required type="search" name="grocery" placeholder="Type a grocery or search" maxlength="90" autocapitalize="words" autocorrect="on" spellcheck="true" autocomplete="off" enterkeyhint="done" value="${esc(line?.name)}"></label>
 <div id="entry-details" hidden>
 <div id="formatted" class="paper" aria-live="polite"></div><div id="alternatives"></div>
 <div class="duo"><label>Quantity<input type="number" name="quantity" min="1" max="999" required inputmode="numeric" value="${line?.n||1}"></label>
 <label>Line Total ($)<input type="number" name="price" min="0" max="9999" step="0.01" inputmode="decimal" ${fromReceipt?'required':''} placeholder="${fromReceipt?'0.00':'Optional'}" value="${line?(line.price/100).toFixed(2):''}"></label></div>
 ${select('group','Category',groups,4)}
 ${submit('Add to Fridge')}</div></form>
 <div id="matches"></div>`)
 const form=$('#typed'),field=form.elements.grocery,group=form.elements.group,price=form.elements.price
 const updateButton=()=>{
  $('#typed [type=submit]').textContent=fromReceipt?(line?'Save Changes':'Add to Receipt'):price.value?'Review Receipt':'Add to Fridge'
 }
 function update(){
  field.setCustomValidity('')
  const empty=!field.value.trim()
  $('#entry-details').hidden=empty
  $('#matches').innerHTML=empty?options.map(x=>detailLine(x,fromReceipt?'suggest:'+x.id:'store:'+x.id,countText(x),icon(fromReceipt?'chevron-right':'plus'))).join(''):''
  if(empty)return
  const {name,exact,picture,similar}=entryMatch(field.value,options)
  $('#formatted').innerHTML=image(picture?.id||'login')+textPair(name,exact?foodRecord(exact.id)[2]:'New Grocery')
  group.closest('label').hidden=!!exact
  group.value=String(picture?groups.indexOf(foodRecord(picture.id)[2]):4)
  $('#alternatives').innerHTML=exact?'':similar.slice(0,3).map(x=>btn('suggest:'+x.id,image(x.id)+esc(x.name),'suggestion')).join('')
  updateButton()
 }
 price.oninput=updateButton
 field.oninput=update
 field.onblur=()=>{if(field.value.trim())field.value=groceryTitle(field.value)}
 update();field.focus({preventScroll:true})
}
function useSuggestion(id){
 const field=$('#typed input')
 field.value=titleOf(id);field.oninput()
}
function finishEntry(form,data){
 const {name,exact,picture}=entryMatch(data.grocery,groceryOptions())
 if(!/[\p{L}\d]/u.test(name)){
  const field=form.elements.grocery;field.setCustomValidity('Enter a grocery name.');field.reportValidity();return
 }
 const before=JSON.stringify(home)
 let id=exact?.id
 if(!id){
  id='local-'+crypto.randomUUID()
  ;(home.foods??=[]).push({id,name,group:groups[+data.group],picture:picture?.id})
 }
 const x=product(id,+data.quantity,data.price===''?undefined:Math.round(Number(data.price)*100))
 const editing=form.dataset.index!==''
 const receiptMode=editing||data.price!==''
 if(editing){
  home.receipts[receiptIndex].lines[Number(form.dataset.index)]={...x,checked:true}
 }else if(receiptMode){
  receiptIndex=0
  home.receipts.unshift({name:'Manual Receipt',date:today(),lines:[{...x,checked:true}]})
  home.receipts.length=Math.min(24,home.receipts.length)
 }else addStock(x)
 if(!save()){state.houses[state.code]=home=JSON.parse(before);$('.message').textContent='Couldn’t save this item. Check device storage.';return}
 if(receiptMode){sound.play('tap');render();review();return}
 sound.play('saved');filter='All';ordering=0;goto('home');notify(name+' Added to Your Fridge')
}
