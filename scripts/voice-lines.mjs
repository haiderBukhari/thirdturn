// Records the fixed lines a call reuses, once, so they play at once and cost nothing per call.
// Run: node --env-file=.env scripts/voice-lines.mjs   (only the missing files are recorded)
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { speak } from '../services/src/ai.ts'

const lines = {
  'hello-clinic': 'Hi, this is the ThirdTurn clinic assistant. I am an A.I. I can explain the January seventh opening, but I cannot change a booking. What would you like to know?',
  'hello-mobility': 'Hi, this is the A.I. assistant for the Mobility Desk. Ask me about the current ride offer.',
  'hello-imaging': 'Hi, this is the A.I. assistant for the Imaging Desk. Ask me about the current scan window.',
  'hello-language': 'Hi, this is the A.I. assistant for the Interpretation Desk. Ask me about interpreter coverage.',
  wait: 'One moment, I am reading the record.',
  still: 'Still working on it.',
  permission: 'I need your permission first. Please choose Allow or Decline on the screen.',
  unclear: 'Sorry, I did not catch that. Could you say it again?',
  trouble: 'I could not get an answer just now. Please ask me again.',
  bye: 'I will end the call now. You can call again any time.'
}
const at = name => fileURLToPath(new URL(`../sites/shared/voice/${name}.mp3`, import.meta.url))
let spent = 0
for (const [name, text] of Object.entries(lines)) {
  if (existsSync(at(name))) continue
  const r = await speak(text)
  if (!r.ok) { console.error(name, r.status, (await r.text()).slice(0, 300)); process.exit(1) }
  await writeFile(at(name), Buffer.from(await r.arrayBuffer())); spent += text.length
  console.log('recorded', name)
}
console.log(`${spent} characters used.`)
