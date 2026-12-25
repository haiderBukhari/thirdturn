// The site's own AI and voice keys stay here. A page sends a question or a sound clip and gets an answer back, never a key.
// Because the site pays, every call is counted in the database: per visitor and for everyone, per day.
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream } from 'node:stream/web'
import { MODEL, secret, type Site } from './config.ts'
import type { Db } from './db.ts'
import { HttpError, hash, limit, type Ctx, type Routes } from './http.ts'

const env = process.env, number = (name: string, usual: number) => Number(env[name] ?? usual)
const key = { model: () => env.OTARI_API_KEY, voice: () => env.ELEVENLABS_API_KEY }
/** The most this site pays for in one day. One visitor gets a tenth of each. */
const daily = { model: () => number('AI_DAILY_CALLS', 1500), hear: () => number('VOICE_DAILY_CLIPS', 300), say: () => number('VOICE_DAILY_CHARACTERS', 20_000) }
type What = keyof typeof daily
const router = () => env.OTARI_BASE_URL ?? 'https://eu.api.otari.ai/api/v1', eleven = () => env.ELEVENLABS_BASE_URL ?? 'https://api.elevenlabs.io/v1'
const say = (c: Ctx, status: number, text: string) => { c.res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).end(text) }

export const speak = (text: string, signal?: AbortSignal) => fetch(`${eleven()}/text-to-speech/${env.ELEVENLABS_VOICE_ID ?? 'JBFqnCBsd6RMkjVDRZzb'}/stream?output_format=mp3_22050_32`, {
  method: 'POST', signal, headers: { 'xi-api-key': key.voice() ?? '', 'content-type': 'application/json' }, body: JSON.stringify({ text, model_id: env.ELEVENLABS_SPEECH_MODEL ?? 'eleven_flash_v2_5' }) })
export const transcribe = (clip: Buffer<ArrayBuffer>, type: string, signal?: AbortSignal) => {
  const form = new FormData()
  form.set('model_id', env.ELEVENLABS_LISTEN_MODEL ?? 'scribe_v2'); form.set('language_code', 'en'); form.set('tag_audio_events', 'false')
  form.set('file', new Blob([clip], { type }), 'question')
  return fetch(`${eleven()}/speech-to-text`, { method: 'POST', signal, headers: { 'xi-api-key': key.voice() ?? '' }, body: form })
}

export function aiRoutes(site: Site, db: Db): Routes {
  /** Counts first, then asks. A refused call still counts, so hammering does not help. */
  const spend = async (c: Ctx, what: What, n: number) => {
    limit(`${what}:${c.ip}`, what === 'model' ? 40 : 20)
    const who = hash(`${secret}:${c.ip}`).slice(0, 16), top = daily[what]()
    const rows = await db.q<{ who: string; n: number }>(`INSERT INTO spend.used (day, what, who, n) VALUES (current_date, $1, $2, $3), (current_date, $1, 'everyone', $3)
      ON CONFLICT (day, what, who) DO UPDATE SET n = spend.used.n + excluded.n RETURNING who, n`, [what, who, n])
    if (rows.some(r => r.n > (r.who === 'everyone' ? top : Math.ceil(top / 10)))) throw new HttpError(429, 'ALLOWANCE')
  }
  // The address is public, so only this site's own pages may use it. Browsers always say where a POST comes from.
  const ours = (c: Ctx) => { if (!c.req.headers.origin) throw new HttpError(403, 'FORBIDDEN') }
  const gone = (c: Ctx, ms: number) => { const stop = new AbortController(); c.res.once('close', () => stop.abort()); return AbortSignal.any([stop.signal, AbortSignal.timeout(ms)]) }
  const pass = async (c: Ctx, r: Response, type: string) => {
    c.res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'x-accel-buffering': 'no' })
    await pipeline(Readable.fromWeb(r.body as ReadableStream), c.res).catch(() => {}) // The visitor left, or the service stopped halfway.
  }
  return [
    // Who pays, for which model, and how much of today's free share this visitor has left. Asking costs nothing.
    ['GET', /^\/api\/ai$/, async c => {
      limit(`left:${c.ip}`, 60)
      const who = hash(`${secret}:${c.ip}`).slice(0, 16), top = daily.model(), mine = Math.ceil(top / 10)
      const rows = await db.q<{ who: string; n: number }>("SELECT who, n FROM spend.used WHERE day = current_date AND what = 'model' AND who IN ($1, 'everyone')", [who])
      const used = (w: string) => Number(rows.find(r => r.who === w)?.n ?? 0)
      return { on: !!key.model(), model: MODEL, left: key.model() ? Math.max(0, Math.min(1, (mine - used(who)) / mine, (top - used('everyone')) / mine)) : 0 }
    }],
    // The official runtime's "publisher-funded router". It shows a plain-text refusal to the visitor word for word.
    ['POST', /^\/api\/ai\/v1\/chat\/completions$/, async c => {
      ours(c)
      // A visitor's own key goes from their browser to their provider. If one ever turns up here, it is not used, kept or swapped for ours.
      if (c.req.headers.authorization) return say(c, 400, 'This address only serves the free AI that ThirdTurn pays for, so your own key was not used here. Choose “My own key” under Change AI, and your browser will send it straight to your provider.')
      if (!key.model()) return say(c, 503, 'This site’s AI is not set up. You can use your own key under Change AI, or use the page without the assistant.')
      const { model, messages, tools } = c.body
      if (model !== MODEL) return say(c, 400, `This site only pays for ${MODEL}. Use your own key under Change AI to pick another model.`)
      if (!Array.isArray(messages) || !messages.length || messages.length > 200) throw new HttpError(400, 'BAD_INPUT')
      try { await spend(c, 'model', 1) } catch (e) {
        if (e instanceof HttpError && e.status === 429) return say(c, 429, e.message === 'TOO_MANY' ? 'That was a lot of questions in one minute. Wait a moment and ask again, or use your own key under Change AI.'
          : 'Today’s free AI allowance for you on this demo is used up. It fills up again tomorrow. To keep going now, use your own key under Change AI. The page itself still works without the AI.')
        throw e
      }
      const signal = gone(c, 120_000), body = JSON.stringify({ model, messages, stream: true, max_tokens: 4000, ...(Array.isArray(tools) && tools.length ? { tools, tool_choice: 'auto' } : {}) })
      const once = () => fetch(`${router()}/chat/completions`, { method: 'POST', signal, body, headers: { authorization: `Bearer ${key.model()}`, 'content-type': 'application/json' } }).catch(() => null)
      let r = await once()
      if (r && [502, 503].includes(r.status) && !signal.aborted) r = await once() // Nothing has been shown yet, and a model call changes nothing here.
      if (!r?.ok || !r.body) { if (r) console.error(site, 'model', r.status); return say(c, 502, 'The AI service did not answer. No booking was changed. Please ask again.') }
      return pass(c, r, 'text/event-stream; charset=utf-8')
    }, 400_000],
    ['GET', /^\/api\/voice$/, async () => ({ on: !!key.voice() })],
    ['POST', /^\/api\/voice\/hear$/, async c => {
      ours(c)
      const type = String(c.req.headers['content-type'])
      if (!key.voice()) throw new HttpError(503, 'NO_VOICE')
      if (!/^audio\/(webm|mp4|ogg|wav)\b/.test(type) || c.bytes.length < 500) throw new HttpError(400, 'BAD_INPUT')
      await spend(c, 'hear', 1)
      const r = await transcribe(c.bytes, type, gone(c, 20_000)).catch(() => null)
      if (!r?.ok) { console.error(site, 'listen', r?.status); throw new HttpError(502, 'NO_VOICE') }
      return { text: String((await r.json() as { text?: string }).text ?? '').trim().slice(0, 600) } // The clip is not stored here.
    }, 800_000],
    ['POST', /^\/api\/voice\/say$/, async c => {
      ours(c)
      const text = typeof c.body.text === 'string' ? c.body.text.trim() : ''
      if (!key.voice()) throw new HttpError(503, 'NO_VOICE')
      if (!text || text.length > 700) throw new HttpError(400, 'BAD_INPUT')
      await spend(c, 'say', text.length)
      const r = await speak(text, gone(c, 20_000)).catch(() => null)
      if (!r?.ok || !r.body) { console.error(site, 'speak', r?.status); throw new HttpError(502, 'NO_VOICE') }
      return pass(c, r, 'audio/mpeg')
    }]
  ]
}

