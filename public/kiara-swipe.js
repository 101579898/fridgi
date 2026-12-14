// Kiara's swipe-right-to-delete for the My Fridge list and the fridge shelves, with Undo.
// Loaded after app.js; uses its home, save, render and recordActivity.
'use strict'
;(() => {
  const ROW = '#page.home .rows [data-do^="item:"], #shelves [data-do^="item:"]'
  activityText.removed = food => 'removed ' + food

  let drag = null, swallowClick = false, bar = null, barTimer = 0
  const threshold = row => Math.min(130, row.offsetWidth * 0.4)

  // redraw only the shelves when the fridge is open, so it doesn't reload
  const refresh = () => (document.querySelector('#shelves .shelf') ? populate() : render())

  function remove(index) {
    const item = home.items[index]
    if (!item || !item.n) return
    const house = home, count = item.n
    recordActivity('removed', item, count)
    const entry = house.activity?.[0]
    item.n = 0 // the app hides groceries with none left
    if (!save()) { item.n = count; return }
    refresh()
    offerUndo(titleOf(item.id), () => {
      const current = house.items[index]
      current.n += count
      house.activity = (house.activity || []).filter(x => x !== entry)
      save()
      refresh()
    })
  }

  function offerUndo(name, undo) {
    bar?.remove()
    clearTimeout(barTimer)
    bar = document.createElement('div')
    bar.className = 'undo-bar'
    bar.setAttribute('role', 'status')
    bar.innerHTML = '<span>Deleted ' + esc(name) + '</span><button type="button">Undo</button>'
    const mine = bar
    mine.querySelector('button').onclick = () => { mine.remove(); undo() }
    document.querySelector('#fridgi').append(mine)
    barTimer = setTimeout(() => mine.remove(), 6000)
  }

  document.addEventListener('pointerdown', e => {
    swallowClick = false
    const row = e.target.closest(ROW)
    if (row && e.isPrimary && e.button <= 0) drag = { row, x: e.clientX, y: e.clientY, dx: 0, on: false, id: e.pointerId }
  })
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y
    if (!drag.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { drag = null; return } // scrolling
      if (dx < 10 || dx < Math.abs(dy) * 1.4) return
      drag.on = true
      drag.row.classList.add('swiping')
      try { drag.row.setPointerCapture(drag.id) } catch {}
    }
    drag.dx = Math.max(0, dx)
    drag.row.style.transform = 'translateX(' + drag.dx + 'px)'
    drag.row.classList.toggle('armed', drag.dx > threshold(drag.row))
  })
  function end(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return
    const { row, dx, on } = drag
    drag = null
    if (!on) return
    swallowClick = true // a swipe must not also open the grocery
    row.style.transition = 'transform .18s ease'
    if (!cancelled && dx > threshold(row)) {
      row.style.transform = 'translateX(110%)'
      setTimeout(() => remove(Number(row.dataset.do.split(':')[1])), 180)
    } else {
      row.style.transform = ''
      setTimeout(() => { row.classList.remove('swiping', 'armed'); row.style.transition = '' }, 190)
    }
  }
  document.addEventListener('pointerup', e => end(e, false))
  document.addEventListener('pointercancel', e => end(e, true))
  window.addEventListener('click', e => {
    if (swallowClick && e.target.closest(ROW)) { e.stopPropagation(); e.preventDefault() }
    swallowClick = false
  }, true)
})()
