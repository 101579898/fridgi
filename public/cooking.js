// Dinner amounts are per serving. The budget buys whole packs.
const book=[
 ['Tomato Spaghetti',20,'90 g Spaghetti|1 Tomato|1 Cup Spinach|1 Tsp Olive Oil','spaghetti tomato spinach','Boil the Spaghetti|Bring salted water to a boil. Cook the spaghetti until tender, following the package timing. Save a mug of pasta water, then drain.|Soften the Tomato|Dice the tomato. Warm the oil in a skillet over medium heat. Cook the tomato for 5–7 minutes, stirring until juicy.|Toss and Serve|Add the spinach and stir until wilted. Toss in the spaghetti, loosening the sauce with a splash of pasta water.'],
 ['Spinach Stuffed Peppers',45,'1 Bell Pepper|½ Cup Cooked Brown Rice|1 Cup Spinach|25 g Cheddar','bell-pepper brown-rice spinach cheddar','Prepare the Pepper|Cut it in half and remove the core.|Make the Filling|Mix warm rice, chopped spinach and half the cheese. Spoon into the two halves.|Bake|Top with the rest of the cheddar. Bake at 190°C for 30 minutes or until tender.'],
 ['Garlic Mushroom Toast',15,'2 Slices Bread|100 g Mushrooms|1 Clove Garlic|1 Tsp Oil','bread-loaf mushroom garlic','Toast the Bread|Toast both slices until golden.|Sauté the Mushrooms|Slice and cook in oil until browned. Add minced garlic for the last minute.|Serve|Spoon the warm mushrooms over the toast.'],
 ['Spinach Omelette',15,'2 Eggs|1 Cup Spinach|30 g Cheddar|1 Tsp Oil','eggs spinach cheddar','Whisk the Eggs|Beat both eggs with a pinch of salt.|Wilt the Spinach|Warm oil in a skillet and cook spinach until soft.|Fold the Omelette|Pour in the eggs. Scatter cheddar on top and fold once set. Cook until firm throughout.'],
 ['Cheddar Potato Cakes',35,'1 Potato|30 g Cheddar|1 Egg|1 Tsp Oil','potato cheddar eggs','Soften the Potato|Peel, dice and simmer the potato until tender. Drain and mash.|Shape the Cakes|Cool slightly. Mix with grated cheese and egg. Shape into small thin cakes.|Pan Fry|Cook in a lightly oiled skillet on both sides until golden and fully cooked in the centre.'],
 ['Roasted Chickpea Bowl',45,'½ Cup Chickpeas|1 Carrot|½ Cup Brown Rice|2 Tsp Oil','chickpeas carrot brown-rice','Cook the Rice|Simmer according to the package instructions.|Roast the Vegetables|Toss drained chickpeas and sliced carrots in oil. Roast at 210°C for 25 minutes.|Build the Bowl|Spoon the vegetables onto the rice. Season to taste.'],
 ['Roasted Cauliflower Pasta',35,'½ Cauliflower|90 g Farfalle|1 Garlic Clove|25 g Cheddar','cauliflower farfalle garlic cheddar','Roast|Toss the florets in oil and roast at 210°C for 25 minutes.|Cook the Pasta|Boil the farfalle as directed. Drain, keeping a little pasta water.|Toss|Sauté minced garlic, add cauliflower and pasta, then stir in cheese and pasta water.'],
 ['Broccoli Fried Rice',45,'½ Cup Brown Rice|½ Cup Broccoli|1 Carrot|1 Egg','brown-rice broccoli carrot eggs','Cook the Rice|Simmer according to package instructions.|Stir-Fry|Fry small broccoli florets and diced carrots in oil until tender.|Combine|Scramble the egg in the pan until firm. Toss with rice and season.'],
 ['Tomato Lentil Soup',30,'50 g Red Lentils|1 Tomato|1 Carrot|350 mL Water','red-lentils tomato carrot','Dice|Chop the tomato and carrot.|Simmer|Rinse lentils. Combine with vegetables and water, bring to a boil and simmer until tender.|Finish|Blend part of the soup for a thicker texture and season.'],
 ['Avocado Toast',10,'2 Slices Bread|1 Avocado|1 Lemon Wedge','bread-loaf avocado lemon','Toast|Toast the bread until crisp.|Mash|Mash avocado with lemon juice and salt.|Spread|Divide the avocado between both slices and serve.']
].map(([name,min,lines,ids,method])=>{
 const text=method.split('|')
 return {name,min,lines:lines.split('|'),ids:ids.split(' '),steps:[0,2,4].map(i=>[text[i],text[i+1]]),art:'dish-'+name.toLowerCase().replaceAll(' ','-'),serves:1}
})
const recipeList=()=>book.concat(home.custom)
const timeTag=r=>`<small>${icon('clock-3',12)}${r.min} Min</small>`
function tile(r,i){return btn('recipe:'+i,image(r.art)+'<span>'+esc(r.name)+'</span>'+timeTag(r),'tile line')}
function recipeBook(){
 const generate=btn('ideas','Generate More Ideas','pill')
 return `<article class="panel scroll recipes"><div class="bar"><h2>New Ideas</h2>${home.ideas.length?'':generate}</div>${home.ideas.length?'<div class="tiles">'+home.ideas.map((x,i)=>tile(x,'i'+i)).join('')+generate+'</div>':''}
 <div class="bar"><h2>Recipe Book</h2><small>${recipeList().length} Dishes</small></div><div class="tiles">${recipeList().map(tile).join('')}</div></article>`
}
let theme=-1
function ideaBox(){
 sheet('Generate More Ideas','<p class="hint">Choose a Preference If You Like.</p>'+['Under 20 Minutes','Something Cozy','Lunch or Dinner'].map((n,i)=>rowLink('theme:'+i,n,circle(i===theme))).join('')+cta('generate','Generate Ideas'))
}
function generateIdeas(){
 const variants=[
  [0,'Garlic Tomato Spaghetti','1 Garlic Clove','garlic','Stir in the minced garlic as the tomatoes soften.'],
  [3,'Chive and Cheddar Omelette','1 Tbsp Chopped Scallions','scallions','Fold the finely sliced scallions into the eggs.'],
  [8,'Cumin Lentil Soup','¼ Tsp Ground Cumin',null,'Stir in the ground cumin before simmering.'],
  [9,'Tomato Avocado Toast','1 Tomato','tomato','Layer thin tomato slices on the toast.'],
  [2,'Cheesy Mushroom Toast','25 g Cheddar','cheddar','Top with grated cheddar and grill until melted.'],
  [5,'Lemon Chickpea Bowl','½ Lemon','lemon','Squeeze lemon juice over the roasted vegetables.'],
  [4,'Spinach Potato Cakes','½ Cup Spinach','spinach','Fold finely chopped spinach into the potato mixture.'],
  [3,'Mushroom Omelette','50 g Mushrooms','mushroom','Brown sliced mushrooms before adding the greens.'],
  [1,'Garlic Stuffed Peppers','1 Garlic Clove','garlic','Add finely minced garlic to the filling.']
 ]
 const allowed=[[1,3,4,7],[2,4,6,8],[0,5,8,6,1]][theme]||variants.map((_,i)=>i)
 const all=allowed.map(i=>variants[i]).sort((a,b)=>Number(home.ideas.some(x=>x.name===a[1]))-Number(home.ideas.some(x=>x.name===b[1])))
 home.ideas=all.slice(0,3).map(([i,name,line,id,step])=>{
   const r=JSON.parse(JSON.stringify(book[i]));r.name=name;r.lines.push(line);if(id)r.ids.push(id);r.steps[1][1]+=' '+step;return r
 })
 render()
}
let dish,stepMode=false,stepsDone=new Set(),idea=false
const hasFood=id=>home.items.some(x=>x.n&&(x.id===id||id==='bread-loaf'&&x.id==='bread')&&(!x.owner||x.owner===(globalThis.fridgiCloud?.mine||1)))
const missingFor=d=>d.ids.filter(id=>!hasFood(id)&&!home.list.some(x=>x.id===id))
function readRecipe(index){
 if(index!==undefined){
  idea=String(index).startsWith('i')
  dish=idea?home.ideas[Number(index.slice(1))]:recipeList()[index]
  stepsDone.clear();stepMode=false
 }
 const missing=missingFor(dish)
 const steps=dish.steps.map(([head,desc],i)=>`<li class="line">${btn('step:'+i,stepsDone.has(i)?icon('check',16):i+1,'number '+(stepsDone.has(i)?'marked':''),'Toggle step '+(i+1))}<div>${head?'<h3>'+esc(head)+'</h3>':''}<p>${esc(desc)}</p></div></li>`).join('')
 const lines=dish.lines.map(t=>'<li class="line">'+esc(t)+'</li>').join('')
 const link=route==='meal'?btn('estimate',icon('shopping-basket',15)+'View Grocery Estimate','extra'):missing.length?btn('missing',icon('shopping-basket',15)+'Add '+(missing.length===1?esc(titleOf(missing[0])):'Missing Ingredients')+' to List','extra'):''
 const keep=idea&&!home.custom.some(x=>x.name===dish.name)?btn('keep',icon('book-open',15)+'Save to Recipe Book','extra'):''
 const action=stepMode?`<small>${stepsDone.size} of ${dish.steps.length} Steps Complete</small>${cta('next',stepsDone.size===dish.steps.length?'Finish Cooking':'Complete Next Step')}`:cta('method:1',icon('chef-hat',18)+'Start Cooking')
 sheet(dish.name,`<div class="recipe-body ${stepMode?'method':''}">${image(dish.art)}<div class="meta">${timeTag(dish)}<small>${icon('users-round',15)}${dish.serves} Serving${dish.serves>1?'s':''}</small></div>
 ${tabset(['Ingredients','Steps'],Number(stepMode),'method')}
 ${stepMode?'<ol>'+steps+'</ol>':'<ul>'+lines+'</ul>'+keep+link}</div>`,true,action)
}
function createRecipe(){
 sheet('Create a Recipe',`<form id="create"><label>Recipe Name<input required name="name" maxlength="110" placeholder="Sunday Pasta"></label><div class="duo"><label>Minutes<input required name="min" type="number" min="1" max="1440" placeholder="30"></label><label>Servings<input required type="number" name="serves" value="2" min="1" max="30"></label></div><label>Ingredients<textarea name="lines" required rows="3" maxlength="3000" placeholder="One Measured Ingredient per Line"></textarea></label><label>Cooking Steps<textarea name="steps" required rows="3" maxlength="5000" placeholder="One Step per Line"></textarea></label>${select('art','Dish Illustration',dishes.map(d=>d[0]),dishes.findIndex(d=>d[1]===book[0].art))}${submit('Save Recipe')}</form>`,true)
}
const stores=['No Frills','FreshCo','Metro'],tiers=['Free','Personal','Household']
let duration=7
function budget(){
 const p=home.plan
 const dinners=Array.from({length:p.days},(_,i)=>[0,3,4,1,2,5,6,7,8,9,2,3,1,0][i])
 const amounts={}
 for(const i of dinners)for(const id of book[i].ids)amounts[id]=(amounts[id]||0)+p.seats
 const inStock=Object.keys(amounts).filter(hasFood)
 const needed=Object.keys(amounts).filter(id=>!hasFood(id)).map(id=>{
 const [size,per]=({spaghetti:['450 g',5],potato:['1 kg',5],eggs:['12',6],cheddar:['400 g',12],spinach:['1 Bag',4],tomato:['4',4],farfalle:['450 g',5],'brown-rice':['900 g',10],garlic:['1 Bulb',8]})[id]||['Pack',2]
 const n=Math.ceil(amounts[id]/per)
 return {id,label:n+' × '+size,price:n*Math.round((prices[id]||249)*[1,1.06,1.18][p.store])}
 })
 return {dinners,inStock,needed,cost:needed.reduce((s,x)=>s+x.price,0)}
}
function meal(){
 const p=home.plan,b=budget(),diff=p.budget-b.cost
 const cards=b.dinners.map((j,i)=>{
 const d=book[j],uses=d.ids.filter(hasFood).map(titleOf)
 const text=uses.length?'Uses '+uses.slice(0,2).join(' & ')+(uses.length>2?' +'+(uses.length-2):''):'See Ingredients'
 return btn('recipe:'+j,image(d.art)+`<span class="pair"><small>Day ${i+1}</small>${d.name}<small>${text}</small></span><small>${d.min} Min</small>`,'mealrow line')
 }).join('')
 return heading('Meal Prep')+`<section class="panel scroll planner">
 <div class="paper budget"><div class="bar">${stores[p.store]}${btn('budget',icon('pencil-line',14)+'Edit')}</div><div class="money">${money(b.cost)}<span> / ${money(p.budget)}</span></div><small>${money(Math.abs(diff))} ${diff>=0?'Under':'Over'} Budget · Estimated Shop</small>${btn('estimate',icon('refrigerator',14)+b.inStock.length+' Ingredients From Your Fridge')}</div>
 ${tabset([3,7,14].map(n=>n+' Days'+(n!==3&&!p.tier?icon('lock-keyhole',12):'')),[3,7,14].indexOf(p.days),'days')}
 <div class="bar"><h2>Your Dinners</h2><small>${p.seats} Person${p.seats>1?'s':''}</small></div>${cards}${cta('estimate',icon('shopping-basket',16)+'View Grocery Estimate')}<small class="plan-note">${p.tier?tiers[p.tier]+' Plan · Preview':'Three Days of Meal Planning Are Free.'}</small></section>`
}
function budgetEditor(){
 const p=home.plan
 sheet('Store & Budget',`<p class="hint">Set a Grocery Budget for All ${p.days} Dinners.</p><form id="budget">${select('store','Grocery Store',stores,p.store)}<label>Budget in CAD<input type="number" min="0" max="99999" step=".01" required name="budget" value="${p.budget/100}"></label>${p.tier===2?select('people','People',[1,2,3,4],p.seats-1):''}<small class="centre">Estimates Use Sample Store Prices.</small>${submit('Update My Plan')}</form>`)
}
function estimate(){
 const p=home.plan,b=budget()
 sheet('Grocery Estimate',`<p class="hint">${stores[p.store]} · ${p.days} Dinners · ${p.seats} ${p.seats===1?'Person':'People'}</p><h3>From Your Fridge</h3><p>${b.inStock.map(titleOf).join(', ')||'No ingredients on hand'}</p><h3 class="tobuy">To Buy</h3>${b.needed.map(x=>`<div class="estimate line">${textPair(titleOf(x.id),x.label)}${money(x.price)}</div>`).join('')}${totalRow('Estimated Total',money(b.cost))}<p class="fine">Uses Shared Groceries and ${globalThis.fridgiCloud?'Your':'Mekaeda’s'} Items. Sample CAD Prices for Whole Packs. Assumes Oil, Salt and Seasonings on Hand.</p>${cta('meal','Back to Meal Plan')}`)
}
function plans(){
 sheet('Meal Prep Plans',`<p class="hint">Your First Three Days of Dinners Are Free. Plan 7 or 14 Days With a Monthly Plan.</p>${[1,2].map(n=>btn('offer:'+n,`<span class="bar">${tiers[n]}<span>$${n===1?28:62} <small>/ Month</small></span></span><small class="bar">${n===1?'1 Person':'Up to 4 People'} in One Household ${icon('chevron-right',16)}</small>`,'offer')).join('')}<p class="fine centre">Prices in CAD. Choosing a Plan Previews It Without Payment.</p>${btn('free',home.plan.tier?'Return to Free Plan':'Keep My Free Plan','alt')}`)
}
function checkout(n){
 sheet(tiers[n]+' Plan',`<p class="hint">Preview a successful payment for ${duration} days of meal planning. No card is collected or charged.</p>${totalRow('Monthly Price','$'+(n===1?28:62)+' CAD')}${cta('activate:'+n,'Simulate Successful Payment')}${btn('plans','Back to Plans','alt')}`)
}
function activate(n){
 const old={...home.plan}
 Object.assign(home.plan,{tier:n,seats:n===2?4:1,days:duration})
 if(!save()){home.plan=old;return}
 sound.play('active');render();notify(tiers[n]+' Plan Active · Preview Only')
}
