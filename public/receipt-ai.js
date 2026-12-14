// Kiara's receipt reader for Mekaeda's screens: the photo from the built-in camera
// (or an upload) is read by Gemini through our fridgiprototype Firebase project.
// Loaded after camera.js; it replaces camera.js's readPhoto().
'use strict'
;(() => {
  const SDK = 'https://www.gstatic.com/firebasejs/12.0.0/'
  const GROUPS = { produce: 'Produce', dairy: 'Dairy & Eggs', bakery: 'Bakery', meat: 'Meat', pantry: 'Pantry' }
  const PROMPT = `This should be a photo of a grocery receipt. It may be long, so read every line from top to bottom.
Set isReceipt to false, with an empty items list, if the image is not a receipt.
List only the food and drink items. For each one give:
- name: a short, readable name (expand store abbreviations, e.g. "ORG BNNA" -> "Organic bananas")
- quantity: how many were bought (1 if unclear, and 1 for items sold by weight)
- category: the best matching category
- price: the total line price, or 0 if it is not readable
Only list items that are really printed on the receipt. Never add products that are not there.
Skip non-food items, taxes, totals, discounts, deposits and payment lines.`
  let ready

  function loadReader() {
    ready ||= (async () => {
      const res = await fetch('/__/firebase/init.json')
      if (!res.ok) throw new Error('not-hosted')
      const [{ initializeApp }, AI] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-ai.js')])
      const ai = AI.getAI(initializeApp(await res.json()), { backend: new AI.GoogleAIBackend() })
      const S = AI.Schema
      const schema = S.object({
        properties: {
          isReceipt: S.boolean(),
          store: S.string(),
          items: S.array({ items: S.object({ properties: {
            name: S.string(), quantity: S.number(), category: S.enumString({ enum: Object.keys(GROUPS) }), price: S.number()
          } }) })
        },
        optionalProperties: ['store']
      })
      return ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite'].map(model =>
        AI.getGenerativeModel(ai, { model, generationConfig: { responseMimeType: 'application/json', responseSchema: schema } }, { timeout: 25000 }))
    })().catch(error => { ready = null; throw error })
    return ready
  }

  // Resize so long receipts stay readable, and return base64 JPEG.
  async function toJpeg(photo) {
    let source = photo, url
    try {
      if (photo instanceof Blob) {
        source = new Image()
        source.src = url = URL.createObjectURL(photo)
        await source.decode()
      }
      const scale = Math.min(1, 1500 / Math.min(source.width, source.height), 3200 / Math.max(source.width, source.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(source.width * scale)
      canvas.height = Math.round(source.height * scale)
      const context = canvas.getContext('2d')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(source, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/jpeg', 0.85).split(',')[1]
    } finally { if (url) URL.revokeObjectURL(url) }
  }

  async function read(data) {
    const models = await loadReader()
    let last
    for (const model of models) {
      try {
        const out = await model.generateContent([PROMPT, { inlineData: { mimeType: 'image/jpeg', data } }])
        return JSON.parse(out.response.text())
      } catch (error) { last = error }
    }
    throw last
  }

  // Turn what Gemini found into the receipt rows the review screen expects.
  function toLines(items) {
    const lines = [], added = []
    for (const item of (items || []).slice(0, 80)) {
      const text = String(item.name || '').trim().slice(0, 90)
      if (!/[\p{L}]/u.test(text)) continue
      const words = ' ' + token(text) + ' '
      const known = knownFoods.find(([key]) => words.includes(' ' + key + ' ') || words.includes(' ' + key + 's '))?.[1]
      const count = Math.min(999, Math.max(1, Math.round(item.quantity || 1)))
      const price = Math.max(0, Math.round((+item.price || 0) * 100))
      let id = known
      if (!id) {
        const { name, exact, picture } = entryMatch(text, groceryOptions())
        id = exact?.id || added.find(x => nameKey(x.name) === nameKey(name))?.id
        if (!id) {
          id = 'local-' + crypto.randomUUID()
          added.push({ id, name, group: GROUPS[item.category] || 'Pantry', picture: picture?.id })
        }
      }
      lines.push({ id, n: count, price, checked: true })
    }
    if (added.length) (home.foods ??= []).push(...added)
    return lines.map(line => ({ ...product(line.id, line.n, line.price), checked: true }))
  }

  readPhoto = async function (photo) {
    if (!photo) return
    goto('scan')
    sheet('Reading Receipt', '<p class="hint" id="reading">Gemini is reading your receipt…</p><progress></progress>' + btn('close', 'Cancel', 'alt'))
    const progress = $('progress')
    try {
      const result = await read(await toJpeg(photo))
      if (!progress.isConnected) return // cancelled
      const lines = toLines(result.isReceipt === false ? [] : result.items)
      if (!lines.length) throw new Error('empty')
      acceptReceipt({ name: String(result.store || 'Scanned Receipt').trim().slice(0, 40) || 'Scanned Receipt', date: today(), lines })
    } catch (error) {
      console.error(error)
      if (!progress.isConnected) return
      const reason = error.message === 'not-hosted' ? 'Receipts can only be read on the live website.'
        : navigator.onLine === false ? 'You’re offline. Reconnect and try again.'
        : /429|quota/i.test(error.message) ? 'Today’s free receipt scans are used up. Enter groceries by hand for now.'
        : 'We couldn’t read grocery names and prices. Try a brighter, flatter photo or enter them by hand.'
      sheet('Check Your Receipt', '<p class="hint">' + reason + '</p>' + cta('captureMode', 'Take Another Photo') + btn('upload', 'Choose a Photo', 'alt') + btn('manual', 'Enter Manually', 'alt'))
    }
  }
})()
