/* Fridgi's model viewer. Loads the supplied GLB only when the user visits 3D.
   Keep the same renderer for WebXR, or use touch and keyboard to orbit it. */
(() => {
  'use strict'
  const base = new URL('.', document.currentScript?.src || new URL('/model/viewer.js', location.href))
  const asset = file => new URL(file, base).href
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const instances = new WeakMap()

  async function supportsAR() {
    try {
      return !!(window.isSecureContext && navigator.xr && await navigator.xr.isSessionSupported('immersive-ar'))
    } catch { return false }
  }

  function open(container, options = {}) {
    if (!container?.appendChild) throw new TypeError('FridgiModel.open needs a container')
    instances.get(container)?.destroy()

    let T, renderer, canvas, controls, scene, camera, cabinet, door, shadow, reticle
    let openCurve, closeCurve, modelLength, resizeObserver, pendingFrame = 0, dirty = true
    let closed = false, loaded = false, press = null, lastTime = 0
    let isOpen = !!options.open, progress = isOpen ? 1 : 0
    let xrSession = null, xrSource = null, arState = '', placed = false, starting = false
    let initialDistance = 0, missingSince = null
    const abort = new AbortController()
    const listen = (target, type, fn) => target.addEventListener(type, fn, {signal:abort.signal})
    const status = (state, detail) => { if (!closed) options.onStatus?.(state,detail) }
    const setAR = (state,detail) => {
      if (arState === state || closed) return
      arState = state
      options.onARState?.(state,detail)
    }

    const viewer = { setOpen, reset, destroy, startAR, stopAR, place, supportsAR,
      get isOpen(){ return isOpen },
      get arState(){ return arState }
    }
    instances.set(container, viewer)
    viewer.ready = initialize()
    return viewer

    async function initialize() {
      try {
        status('loading')
        T = await import(asset('runtime.js'))
        if(closed) return false
        canvas = document.createElement('canvas')
        canvas.setAttribute('aria-label','3D fridge. Drag to turn, pinch to zoom, tap the door to open or close.')
        canvas.tabIndex = 0
        canvas.style.cssText='display:block;height:100%;width:100%;touch-action:none;cursor:grab;background:transparent'
        renderer = new T.WebGLRenderer({alpha:true,antialias:true,canvas,powerPreference:'low-power'})
        renderer.setClearColor(0,0)
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
        renderer.xr.enabled = true
        renderer.xr.setReferenceSpaceType('local')
        container.appendChild(canvas)
        scene = new T.Scene()
        camera = new T.PerspectiveCamera(21,1,0.025,80)
        cabinet = new T.Group()
        scene.add(cabinet)
        controls = new T.OrbitControls(camera,canvas)
        controls.enablePan = false
        controls.enableDamping = false
        controls.minPolarAngle = .07
        controls.maxPolarAngle = Math.PI - .07
        controls.rotateSpeed = .7
        controls.zoomSpeed = .72
        controls.addEventListener('change', invalidate)
        reset()
        resizeObserver = new ResizeObserver(resize)
        resizeObserver.observe(container)
        listen(canvas,'pointerdown',pointerDown)
        listen(canvas,'pointermove',pointerMove)
        listen(canvas,'pointerup',pointerUp)
        listen(canvas,'pointercancel',cancelPress)
        listen(canvas,'keydown',keyControl)
        listen(canvas,'webglcontextlost',e=>{e.preventDefault();status('error','3D view interrupted. Reopen the viewer.')})
        listen(window,'resize',resize)
        const file = options.stocked === false ? 'Fridgi-Empty.glb' : 'Fridgi-Stocked.glb'
        const response = await fetch(asset(file), { signal:abort.signal })
        if(!response.ok) throw new Error('Cannot read the fridge asset')
        const model = await new T.GLTFLoader().parseAsync(await response.arrayBuffer(),base.href)
        if(closed) { dispose(model.scene); return false }
        door = model.scene.getObjectByName('Door')
        const opening = model.animations.find(clip => clip.name==='Open Door')
        const closing = model.animations.find(clip => clip.name==='Close Door')
        if(!door || !opening || !closing) throw new Error('Missing Fridgi door animation')
        openCurve = opening.tracks[0].createInterpolant()
        closeCurve = closing.tracks[0].createInterpolant()
        modelLength = opening.duration
        model.scene.position.y = -.0125 // Bottom of the feet in both supplied files
        cabinet.add(model.scene)
        shadow = floorShadow()
        cabinet.add(shadow)
        reticle = new T.Mesh(new T.RingGeometry(.19,.204,64),new T.MeshBasicMaterial({
          color:0x007672,side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false
        }))
        reticle.geometry.rotateX(-Math.PI/2)
        reticle.visible = false
        scene.add(reticle)
        loaded = true
        pose()
        resize()
        status('ready')
        return true
      } catch (e) {
        if(!closed) {
          status('error',e?.message || '3D view unavailable')
          destroy()
        }
        return false
      }
    }

    function floorShadow(){
      const image = document.createElement('canvas')
      image.width = image.height = 128
      const ctx=image.getContext('2d')
      const grad=ctx.createRadialGradient(64,64,0,64,64,64)
      grad.addColorStop(0,'rgba(38,58,29,.28)')
      grad.addColorStop(.58,'rgba(38,58,29,.17)')
      grad.addColorStop(1,'rgba(38,58,29,0)')
      ctx.fillStyle=grad
      ctx.fillRect(0,0,128,128)
      const mesh=new T.Mesh(new T.PlaneGeometry(2.12,1.58),
          new T.MeshBasicMaterial({transparent:true, map:new T.CanvasTexture(image), depthWrite:false}))
      mesh.rotation.x=-Math.PI/2
      mesh.position.y=.001
      return mesh
    }
    function invalidate(){
      dirty = true
      if(!closed && loaded && !xrSession && !pendingFrame)pendingFrame=requestAnimationFrame(orbitFrame)
    }
    function orbitFrame(time){
      pendingFrame=0
      if(closed || xrSession || !loaded)return
      const moving = animate(time)
      if(moving || dirty){
        shadow.visible = camera.position.y > 0
        renderer.render(scene,camera)
        dirty = false
      }
      if(progress !== +isOpen)invalidate()
    }
    function pose(){
      const q = isOpen ? openCurve.evaluate(progress * modelLength) : closeCurve.evaluate((1-progress)*modelLength)
      door.quaternion.fromArray(q)
    }
    function animate(time){
      if(progress===+isOpen)return false
      const delta=Math.min(.12,Math.max(0,(time-lastTime)/1000))
      lastTime=time
      progress = reduced.matches ? +isOpen : Math.min(1,Math.max(0,progress+(isOpen?1:-1)*delta/modelLength))
      pose()
      return true
    }
    function setOpen(value){
      if(closed || isOpen === !!value)return false
      isOpen=!!value
      lastTime=performance.now()
      if(!loaded)progress=+isOpen
      invalidate()
      return true
    }
    function toggle(){
      if(options.onToggle)options.onToggle(!isOpen)
      else setOpen(!isOpen)
    }

    function resize(){
      if(closed || !renderer || xrSession)return
      const w=Math.max(1,container.clientWidth), h=Math.max(1,container.clientHeight)
      renderer.setSize(w,h,false)
      camera.aspect = w/h
      camera.updateProjectionMatrix()
      const prev=initialDistance
      initialDistance = Math.max(2.64,2.13/camera.aspect)/(2 * Math.tan(camera.fov*Math.PI/360))+.76
      controls.minDistance=initialDistance*.38
      controls.maxDistance=initialDistance*2.25
      if(prev){
        camera.position.sub(controls.target).multiplyScalar(initialDistance/prev).add(controls.target)
        controls.update()
      }else home()
      invalidate()
    }
    function home(){
      controls.target.set(.07,1.04,.08)
      camera.position.set(.235,.133,1).setLength(initialDistance).add(controls.target)
      controls.update()
    }
    function reset(){
      if(closed || !renderer)return
      if(xrSession){
        if(arState==='starting')return
        cabinet.visible=reticle.visible=placed=false
        setAR('scanning')
        return
      }
      initialDistance=0
      resize()
    }
    function pointerDown(e){
      canvas.style.cursor='grabbing'
      press = e.isPrimary ? {id:e.pointerId,x:e.clientX,y:e.clientY}:null
    }
    function pointerMove(e){
      if(press && Math.hypot(e.clientX-press.x,e.clientY-press.y)>7)press=null
    }
    function cancelPress(){
      press=null
      canvas.style.cursor='grab'
    }
    function pointerUp(e){
      const tap=press?.id===e.pointerId && !xrSession && loaded
      cancelPress()
      if(!tap)return
      const rect=canvas.getBoundingClientRect()
      const ray=new T.Raycaster()
      ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1, 1-(e.clientY-rect.top)/rect.height*2),camera)
      const hit=ray.intersectObjects(cabinet.children,true).find(i=>i.object!==shadow)
      if(hit?.object===door)toggle()
    }
    function keyControl(e){
      if(xrSession || !loaded)return
      if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();return}
      if(e.key==='Home'){e.preventDefault();reset();return}
      const offsets={ArrowLeft:[0,-.18],ArrowRight:[0,.18],ArrowUp:[-.14,0],ArrowDown:[.14,0],'+':[0,0,.88],'-':[0,0,1.12]}
      if(!Object.hasOwn(offsets,e.key))return
      e.preventDefault()
      const [polar,azimuth,factor=1]=offsets[e.key]
      const p=Math.min(3.07,Math.max(.07,controls.getPolarAngle()+polar))
      camera.position.setFromSphericalCoords(controls.getDistance()*factor,p,controls.getAzimuthalAngle()+azimuth).add(controls.target)
      controls.update()
    }

    // During an immersive session, WebXR provides the camera's view transform.
    // The cabinet remains in the local reference space after placement.
    async function startAR(){
      if(closed || !loaded || starting || xrSession)return false
      if(!navigator.xr){setAR('unavailable');return false}
      starting=true
      setAR('starting')
      const root=options.overlayRoot || document.body
      try{
        const s=await navigator.xr.requestSession('immersive-ar',{
          requiredFeatures:['hit-test'],optionalFeatures:['dom-overlay'],domOverlay:{root}
        })
        if(closed){ await s.end(); return false }
        xrSession=s
        s.addEventListener('end',sessionEnded,{once:true})
        controls.enabled=false
        canvas.style.visibility='hidden'
        cabinet.visible=false
        shadow.visible=true
        placed=false
        await renderer.xr.setSession(s)
        if(closed || s!==xrSession)return false
        const sight=await s.requestReferenceSpace('viewer')
        xrSource=await s.requestHitTestSource({space:sight})
        if(closed || s!==xrSession){ xrSource?.cancel(); return false }
        root.addEventListener('beforexrselect',blockUI)
        s.addEventListener('select',arSelect)
        missingSince=null
        setAR('scanning')
        renderer.setAnimationLoop(xrFrame)
        return true
      }catch(e){
        await stopAR()
        setAR('unavailable', e?.message)
        return false
      }finally{ starting=false }
    }
    function blockUI(e){
      if(e.target.closest?.('button,input,a,select,[role="button"]'))e.preventDefault()
    }
    function arSelect(){
      if(!placed)place()
      else if(arState==='placed')toggle()
    }
    function xrFrame(t, frame){
      if(!xrSession || !frame || closed || !xrSource)return
      const space=renderer.xr.getReferenceSpace()
      const pose=frame.getViewerPose(space)
      if(!pose || xrSession.visibilityState==='hidden'){
        reticle.visible=false
        if(missingSince===null)missingSince=t
        if(t-missingSince>400)setAR('paused')
        return
      }
      missingSince=null
      if(!placed){
        let hit=null
        for(const test of frame.getHitTestResults(xrSource)){
          const p=test.getPose(space)
          if(p && p.transform.matrix[5]>.93){hit=p;break}
        }
        if(hit){
          const at=hit.transform.position, eye=pose.transform.position
          reticle.position.set(at.x,at.y+.002,at.z)
          reticle.rotation.y=Math.atan2(eye.x-at.x,eye.z-at.z)
          reticle.visible=true
          setAR('found')
        }else{
          reticle.visible=false
          setAR('scanning')
        }
      }else setAR('placed')
      animate(t)
      renderer.render(scene,camera)
    }
    function place(){
      if(!xrSession || !reticle?.visible || arState!=='found')return false
      cabinet.position.copy(reticle.position)
      cabinet.rotation.y=reticle.rotation.y
      cabinet.scale.setScalar((options.heightMetres||1.72)/2.102)
      cabinet.visible=placed=true
      reticle.visible=false
      setAR('placed')
      return true
    }
    async function stopAR(){
      const s=xrSession
      if(!s)return
      try{await s.end()}catch{}
      if(xrSession===s)sessionEnded()
    }
    function sessionEnded(){
      if(!xrSession)return
      const root=options.overlayRoot || document.body
      root.removeEventListener('beforexrselect',blockUI)
      xrSession.removeEventListener('select',arSelect)
      xrSession.removeEventListener('end',sessionEnded)
      xrSession=null
      try{xrSource?.cancel()}catch{}
      xrSource=null
      placed=false
      if(closed){freeRenderer();return}
      renderer.setAnimationLoop(null)
      canvas.style.visibility='visible'
      cabinet.position.set(0,0,0)
      cabinet.rotation.set(0,0,0)
      cabinet.scale.setScalar(1)
      cabinet.visible=true
      reticle.visible=false
      controls.enabled=true
      reset()
      setAR('ended')
    }
    function dispose(node){
      const materials=new Set()
      node?.traverse(object=>{
        object.geometry?.dispose()
        if(object.material)materials.add(object.material)
      })
      for(const m of materials){m.map?.dispose();m.dispose()}
    }
    function freeRenderer(){
      if(!renderer)return
      renderer.setAnimationLoop(null)
      dispose(scene)
      renderer.dispose()
      renderer.forceContextLoss()
      renderer=null
    }
    function destroy(){
      if(closed)return
      closed=true
      instances.delete(container)
      abort.abort()
      cancelAnimationFrame(pendingFrame)
      resizeObserver?.disconnect()
      controls?.dispose()
      canvas?.remove()
      if(xrSession)void stopAR()
      else freeRenderer()
    }
  }
  window.FridgiModel = { open, supportsAR }
})()
