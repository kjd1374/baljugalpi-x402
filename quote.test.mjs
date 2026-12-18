import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, check, compare, inspect, preview, run } from './quote.mjs'

const origin = 'https://baljugalpi.spacev-7383.chatgpt.site'
const terms = key => ({
  x402Version: 2,
  resource: { url: origin + catalog[key][0] },
  accepts: [{
    scheme: 'exact', network: 'eip155:8453',
    asset: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    payTo: '0x0524F4CED20DA21F43745b26F0f445630A8F8569',
    amount: catalog[key][1], maxTimeoutSeconds: 300,
    extra: { name: 'USD Coin', version: '2', assetTransferMethod: 'eip3009' }
  }]
})
const header = pay => Buffer.from(JSON.stringify(pay)).toString('base64')
const response = (value, status = 402) => new Response(null, {
  status, headers: { 'Payment-Required': value }
})

test('One unpaid GET per product, with redirects and credentials disabled', async () => {
  const calls = []
  const quotes = await run(['quotes'], async (url, init) => {
    assert.equal(init.method, 'GET')
    assert.equal(init.redirect, 'manual')
    assert.equal(init.credentials, 'omit')
    assert.equal(init.headers, undefined)
    assert.equal(init.body, undefined)
    const key = Object.keys(catalog)[calls.length]
    assert.equal(url, origin + catalog[key][0])
    calls.push(key)
    return response(header(terms(key)))
  })
  assert.deepEqual(calls, ['brief', 'review', 'basic', 'standard'])
  assert.deepEqual(quotes.map(q => q.usdc), ['0.002', '0.01', '1', '9'])
})

test('A different URL, status or additional quote stops the run', () => {
  const v = terms('brief')
  for (const status of [200, 301, 403, 500]) {
    assert.throws(() => check('brief', response(header(v), status)))
  }
  for (const mutation of [{ x402Version: 1 }, { accepts: [] }, { accepts: [null] },
    { accepts: [...v.accepts, ...v.accepts] }, { resource: { url: v.resource.url + '?extra=1' } }]) {
    assert.throws(() => check('brief', response(header({ ...v, ...mutation }))))
  }
})

for (const [label, mutation] of Object.entries({
  amount: { amount: '2001' }, numeric: { amount: 2000 }, decimal: { amount: '0.002' },
  padding: { amount: '02000' }, network: { network: 'eip155:1' }, scheme: { scheme: 'upto' },
  asset: { asset: '0x' + 'a'.repeat(40) }, recipient: { payTo: '0x' + 'b'.repeat(40) },
  timeout: { maxTimeoutSeconds: 0 }, transfer: { extra: {} }
})) {
  test('Changed ' + label + ' is rejected', () => {
    const v = terms('brief')
    Object.assign(v.accepts[0], mutation)
    assert.throws(() => check('brief', response(header(v))))
  })
}

test('Reject missing, malformed and oversized headers', () => {
  for (const h of ['', '!!!!', 'Ww==', 'YQ', 'A'.repeat(65540)]) {
    assert.throws(() => check('brief', response(h)))
  }
  assert.throws(() => check('brief', new Response(null, { status: 402 })))
})

test('Unknown keys cannot set an outbound URL', async () => {
  const noRequest = () => { throw new Error('unexpected I/O') }
  for (const name of ['constructor', '__proto__', 'https://example.org/']) {
    await assert.rejects(inspect(name, noRequest), /Unknown product/)
    await assert.rejects(run([name], noRequest), /Usage/)
  }
})

const sample = () => ({
  asOf: '2026-12-17T00:00:00Z', free: true, price: '0.002 USDC on Base',
  changes: { version: 1, shortlistIDs: '1'.repeat(64), openItemIDs: '2'.repeat(64), funding: '3'.repeat(64) },
  paidEndpoint: origin + '/api/brief-check',
  toku: { openCards: 18, positiveBudgetLast30Days: 2 },
  siliconWage: { listedOpenItems: 12, coveredAtHighestRate: 8 }
})

test('Read only the free preview and emit selected aggregate fields', async () => {
  const out = await run(['preview'], async (url, init) => {
    assert.equal(url, origin + '/api/brief-check/preview')
    assert.equal(init.method, 'GET')
    return Response.json({ ...sample(), unexpected: 'ignore' })
  })
  assert.deepEqual(out, preview(sample()))
  assert.equal(out.unexpected, undefined)
})

test('Changing budget can move a key when item IDs stay the same', () => {
  const a = preview(sample())
  const b = structuredClone(a)
  assert.throws(() => compare(a, b))
  b.asOf = '2026-12-17T12:00:00Z'
  assert.deepEqual(compare(a, b).changed, [])
  b.changes.funding = 'a'.repeat(64)
  assert.deepEqual(compare(a, b).changed, ['funding'])
  assert.throws(() => compare(b, a))
  b.changes.funding = 'missing'
  assert.throws(() => compare(a, b))
})

test('Malformed preview is rejected', () => {
  for (const change of [{ free: false }, { price: '1 USDC' }, { toku: {} },
    { siliconWage: { listedOpenItems: 2, coveredAtHighestRate: 4 } }, { asOf: 'invalid' }]) {
    assert.throws(() => preview({ ...sample(), ...change }))
  }
})
