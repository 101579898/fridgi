'use strict'
const appearance = (() => {
  const key = 'fridgi.appearance'
  const values = ['system', 'light', 'dark']
  const device = matchMedia('(prefers-color-scheme: dark)')
  let choice = 'system'

  function apply() {
    const dark = choice === 'system' ? device.matches : choice === 'dark'
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]').content = dark ? '#182420' : '#ffffff'
  }
  function restore() {
    try {
      const saved = localStorage.getItem(key)
      choice = values.includes(saved) ? saved : 'system'
    } catch { choice = 'system' }
    apply()
  }
  restore()
  device.addEventListener('change', apply)
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) restore()
  })
  return {
    values,
    get choice() { return choice },
    save(value) {
      if (!values.includes(value)) return false
      choice = value
      apply()
      try { localStorage.setItem(key, value); return true } catch { return false }
    }
  }
})()
