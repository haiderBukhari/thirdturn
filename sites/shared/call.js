// A live call with this page's assistant. Speech becomes text, the text goes through the same chat, and the answer is read out.
// A voice cannot allow, book or confirm anything: every permission is still a click on the runtime's own card.
const $ = id => document.getElementById(id)
const LONGEST_CALL = 10 * 60_000, IDLE = 45_000, LONGEST_TURN = 25_000, PAUSE = 1100

/** What to say, from what was written. No symbols, and no reference codes read out letter by letter. */
export const spoken = text => {
  const plain = String(text).replace(/```[\s\S]*?```/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\bDEMO_[A-Z0-9]+\b/g, 'this request').replace(/\s*(?:→|->)\s*/g, ' to ')
    .replace(/^\s*(?:[-*•#]+|\d+\.)\s+/gm, '').replace(/[*_`#|]/g, '').replace(/\b0(\d:\d\d)\b/g, '$1').replace(/\s*\n+\s*/g, '. ').replace(/([.!?:])\s*\./g, '$1').replace(/\s+/g, ' ').trim()
  if (plain.length <= 600) return plain
  const cut = plain.slice(0, 560), end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '))
  return `${end > 200 ? cut.slice(0, end + 1) : cut + '.'} The rest is on the screen.`
}

export function setUpCall({ site, ask }) {
  const line = name => new URL(`./voice/${name}.mp3`, import.meta.url).href
  const type = ['audio/webm;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t))
  const wave = Array.from({ length: 31 }, (_, n) => { const i = document.createElement('i'); i.style.setProperty('--n', n); return i }), levels = Array(31).fill(0)
  $('call-wave').replaceChildren(...wave)
  /** The last second and a half of the microphone's own level, newest on the right. */
  const draw = level => { levels.shift(); levels.push(level); wave.forEach((i, n) => i.style.setProperty('--h', levels[n].toFixed(2))) }
  let live = null // Everything one call holds, so ending it can let go of all of it.

  const show = (state, text) => { $('call').dataset.state = state; $('call-state').textContent = text; $('call-skip').hidden = state !== 'speaking' }
  const note = text => { $('call-note').textContent = text; $('call-note').hidden = !text }

  // ---- Speaking. One audio element, first played from the click itself, because phones require that.
  const play = (me, src) => { me.playing = me.playing.then(() => new Promise(done => {
    if (live !== me) return done()
    me.quiet = () => { me.voice.pause(); done() }
    me.voice.onended = me.voice.onerror = () => done()
    me.voice.src = src; me.voice.play().catch(done)
  })); return me.playing }
  async function say(me, text) {
    const r = await fetch('/api/voice/say', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }), signal: me.over.signal }).catch(() => null)
    if (live !== me) return
    if (!r?.ok) { note(r?.status === 429 ? 'The voice allowance for this demo is used up for now. The answer is in the chat below.' : 'The voice did not work this time. The answer is in the chat below.'); return }
    const url = URL.createObjectURL(await r.blob())
    show('speaking', 'Speaking'); await play(me, url); URL.revokeObjectURL(url)
  }

  // ---- Listening. A turn ends after a short silence. Null means nobody spoke.
  const listen = me => new Promise(done => {
    show('listening', me.muted ? 'Muted' : 'Listening')
    const data = new Float32Array(me.ear.fftSize), began = Date.now()
    let floor = .004, spoke = 0, heard = 0, recorder, parts, fresh
    const record = () => { parts = []; fresh = Date.now(); recorder = new MediaRecorder(me.mic, { mimeType: type, audioBitsPerSecond: 32_000 }); recorder.ondataavailable = e => parts.push(e.data); recorder.start() }
    const finish = keep => {
      clearInterval(tick); me.stopListening = null; levels.fill(0); draw(0)
      recorder.onstop = () => done(keep ? new Blob(parts, { type: type.split(';')[0] }) : null)
      if (recorder.state === 'inactive') done(null); else recorder.stop()
    }
    record(); me.stopListening = () => finish(false)
    const tick = setInterval(() => {
      const t = Date.now()
      me.ear.getFloatTimeDomainData(data)
      const level = me.muted ? 0 : Math.sqrt(data.reduce((a, x) => a + x * x, 0) / data.length), loud = level > Math.max(.014, floor * 3)
      draw(Math.min(1, level * 9))
      if (loud) { spoke += 50; heard = t } else if (!spoke) floor = floor * .95 + level * .05
      if (spoke >= 250 && (t - heard > PAUSE || t - fresh > LONGEST_TURN)) return finish(true)
      if (spoke && spoke < 250 && t - heard > PAUSE) spoke = 0 // A cough or a knock.
      if (!spoke && t - fresh > 4000) { recorder.onstop = null; recorder.stop(); record() } // Silence is thrown away here, never sent.
      if (!spoke && !me.muted && t - began > IDLE) finish(false)
    }, 50)
  })
  async function hear(me, clip) {
    show('thinking', 'Getting your words')
    const r = await fetch('/api/voice/hear', { method: 'POST', headers: { 'content-type': clip.type }, body: clip, signal: me.over.signal }).catch(() => null)
    if (live !== me) return null
    if (!r?.ok) { note(r?.status === 429 ? 'The voice allowance for this demo is used up for now. You can still type.' : 'Your words did not come through. You can say it again, or type.'); if (r?.status === 429) end(); return null }
    return (await r.json()).text
  }

  // ---- One question: words in, the chat's own answer, words out.
  async function answer(me, text) {
    show('thinking', 'Reading the record'); void play(me, line('wait'))
    const again = setInterval(() => { if (!me.asking) void play(me, line('still')) }, 14_000)
    const card = () => { me.asking = true; show('permission', 'Your choice is on the screen'); void play(me, line('permission')) }
    const chosen = () => { me.asking = false; show('thinking', 'Reading the record') }
    addEventListener('thirdturn:permission', card); addEventListener('thirdturn:permitted', chosen)
    let said
    try { said = await ask(text) } finally { clearInterval(again); me.asking = false; removeEventListener('thirdturn:permission', card); removeEventListener('thirdturn:permitted', chosen) }
    await me.playing
    if (live !== me) return
    if (!said) { show('speaking', 'Speaking'); return play(me, line('trouble')) }
    await say(me, spoken(said))
  }

  async function begin() {
    if (live) return
    note('')
    const me = live = { voice: new Audio(), playing: Promise.resolve(), over: new AbortController(), muted: false, asking: false, began: Date.now() }
    $('call-start').hidden = true; $('call-live').hidden = false; show('connecting', 'Connecting')
    // Plays inside the click, so the browser allows sound for the rest of the call.
    me.voice.src = line(`hello-${site}`); me.voice.muted = true; void me.voice.play().catch(() => {})
    try { me.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }) }
    catch (e) { if (live === me) { end(); note(e.name === 'NotFoundError' ? 'No microphone was found. You can type your question below.' : 'The microphone is blocked. Allow it for this page in your browser, or type your question below.') } return }
    if (live !== me) { me.mic.getTracks().forEach(t => t.stop()); return }
    me.sound = new AudioContext(); void me.sound.resume(); me.ear = me.sound.createAnalyser(); me.ear.fftSize = 1024; me.sound.createMediaStreamSource(me.mic).connect(me.ear)
    me.mic.getAudioTracks()[0].onended = () => { if (live === me) { end(); note('The microphone was disconnected, so the call ended.') } }
    me.clock = setInterval(() => { const s = Math.floor((Date.now() - me.began) / 1000); $('call-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }, 1000)
    $('call-end').focus()
    me.voice.pause(); me.voice.muted = false
    show('speaking', 'Speaking'); await play(me, line(`hello-${site}`))
    try {
      while (live === me) {
        const clip = Date.now() - me.began < LONGEST_CALL ? await listen(me) : null
        if (live !== me) return
        if (!clip) { show('speaking', 'Ending the call'); await play(me, line('bye')); break }
        const failed = !$('call-note').hidden, text = await hear(me, clip)
        if (live !== me) return
        if (text === null) { if (failed) break; continue } // Twice in a row means it is not coming back.
        note('')
        if (!/[a-z0-9]/i.test(text)) { show('speaking', 'Speaking'); await play(me, line('unclear')); continue }
        if (/^\W*(?:ok(?:ay)?|thanks?(?: you)?)?\W*(?:good\s?bye|bye(?:[\s-]?bye)?|hang up|end (?:the )?call)\W*$/i.test(text)) { show('speaking', 'Ending the call'); await play(me, line('bye')); break }
        await answer(me, text)
      }
    } catch (e) { console.error('Call', e); if (live === me) note('The call stopped because of an error. You can type your question below.') }
    if (live === me) end()
  }
  function end() {
    const me = live; if (!me) return
    live = null; me.over.abort(); clearInterval(me.clock); me.stopListening?.(); me.quiet?.(); me.voice.pause(); me.voice.removeAttribute('src')
    me.mic?.getTracks().forEach(t => { t.onended = null; t.stop() }); void me.sound?.close().catch(() => {})
    const had = $('call-live').contains(document.activeElement)
    $('call-live').hidden = true; $('call-start').hidden = false; $('call-time').textContent = '0:00'; $('call-mute').setAttribute('aria-pressed', 'false'); $('call-mute').textContent = 'Mute'; $('call').dataset.state = 'off'
    if (had) $('call-start').focus()
  }
  $('call-start').addEventListener('click', begin); $('call-end').addEventListener('click', end)
  $('call-skip').addEventListener('click', () => live?.quiet?.())
  $('call-mute').addEventListener('click', () => {
    if (!live) return
    live.muted = !live.muted; live.mic?.getAudioTracks().forEach(t => { t.enabled = !live.muted })
    $('call-mute').setAttribute('aria-pressed', String(live.muted)); $('call-mute').textContent = live.muted ? 'Unmute' : 'Mute'
    if ($('call').dataset.state === 'listening') show('listening', live.muted ? 'Muted' : 'Listening')
  })
  $('call').hidden = false; document.body.classList.add('can-call')
  return { end }
}
