import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
const read = (path: string) => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8')
test('the published library and the copy in the supplied kit are the same file', () => {
  for (const f of ['open-slots.mjs', 'LICENSE']) assert.equal(read('ThirdTurn-Open-Slots/' + f), read('ThirdTurn-Engineering-Kit/community/open-slots/' + f), f)
})
