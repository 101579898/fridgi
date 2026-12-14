// The supplied WAV masters already contain the balance used in the click-through.
const sound = (() => {
  let enabled=true, context, voice, request=0
  try{enabled=localStorage.getItem("fridgi-sfx")!=="off"}catch{}
  const names={tap:'01-Button-Tap',photo:'02-Receipt-Captured',saved:'03-Groceries-Saved',open:'04-Fridge-Open',shut:'05-Fridge-Close',tick:'06-Item-Checked',active:'07-Plan-Activated',nav:'08-Navigation-Tab'}
  const bytes={},buffers={}
  for(const [id,file] of Object.entries(names))bytes[id]=fetch('/sounds/'+file+'.wav').then(r=>r.arrayBuffer()).catch(()=>null)
  function unlock(){
    if(!enabled)return
    try{
      if(!context){
        context=new (window.AudioContext||window.webkitAudioContext)()
        for(const id in names)buffers[id]=bytes[id].then(data=>data&&context.decodeAudioData(data)).catch(()=>null)
      }
      if(context.state!=='running')context.resume().catch(()=>{})
    }catch{}
  }
  function stop(){
    if(!voice)return
    voice.volume.gain.setTargetAtTime(0,context.currentTime,.006)
    try{voice.source.stop(context.currentTime+.026)}catch{}
    voice=null
  }
  async function play(id){
    if(['saved','active'].includes(id)&&globalThis.fridgiCloud?.confirm('cue',id))return
    if(!enabled||!names[id])return
    const token=++request
    unlock()
    if(!context)return
    try{
      const data=await buffers[id]
      if(!data||!enabled||token!==request)return
      if(context.state!=='running')await context.resume()
      if(token!==request)return
      stop()
      const source=context.createBufferSource(),volume=context.createGain()
      source.buffer=data
      source.connect(volume).connect(context.destination)
      voice={source,volume}
      source.onended=()=>{source.disconnect();volume.disconnect();if(voice?.source===source)voice=null}
      source.start()
      window.dispatchEvent(new CustomEvent('fridgi:cue',{detail:id}))
    }catch{}
  }
  document.addEventListener('pointerdown',unlock,{passive:true})
  document.addEventListener('keydown',unlock)
  return {play,get on(){return enabled},set(value){
    enabled=value
    if(!enabled){request++;stop()}
    try{localStorage.setItem('fridgi-sfx',enabled?'on':'off')}catch{}
  }}
})()
