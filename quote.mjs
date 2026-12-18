// Only the URLs and prices published by Baljugalpi are in scope.
// No wallet library, key, paid retry, redirects or command-line URLs.
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'

const origin = 'https://baljugalpi.spacev-7383.chatgpt.site'
const usdc = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
const merchant = '0x0524F4CED20DA21F43745b26F0f445630A8F8569'
const network = 'eip155:8453'
export const catalog = Object.freeze({
  brief: ['/api/brief-check', '2000'],
  review: ['/api/release-review?repo=kjd1374%2Fcore-lines-study&base=ed3c8b1af5d7297218839260decfcff740b32ee0&head=75e343bc72f6cd8e537e4aef431b5ed037034aab', '10000'],
  basic: ['/api/order-recheck/basic', '1000000'],
  standard: ['/api/order-recheck/standard', '9000000']
})
for (const entry of Object.values(catalog)) Object.freeze(entry)

function requireMatch(ok, message) {
  if (!ok) throw new Error(message)
}

function isAddress(value, pinned) {
  return typeof value === 'string' && /^0x[\da-fA-F]{40}$/.test(value)
    && value.toLowerCase() === pinned.toLowerCase()
}

function amountString(atomic) {
  const digits = atomic.padStart(7, '0')
  return (digits.slice(0, -6) + '.' + digits.slice(-6)).replace(/0+$/, '').replace(/\.$/, '')
}

export function check(name, response) {
  requireMatch(Object.hasOwn(catalog, name), 'Unknown product')
  const [path, amount] = catalog[name]
  requireMatch(response.status === 402, 'Expected HTTP 402')
  const header = response.headers.get('payment-required')
  requireMatch(typeof header === 'string' && header.length > 0 && header.length <= 65536, 'Missing or oversized payment terms')
  const bytes = Buffer.from(header, 'base64')
  requireMatch(bytes.toString('base64') === header, 'Invalid header encoding')
  let terms
  try {
    terms = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    throw new Error('Invalid payment terms JSON')
  }
  requireMatch(terms?.x402Version === 2, 'Expected x402 v2')
  requireMatch(terms.resource?.url === origin + path, 'Unexpected resource URL')
  requireMatch(Array.isArray(terms.accepts) && terms.accepts.length === 1, 'Expected one quote')
  const q = terms.accepts[0]
  requireMatch(q?.scheme === 'exact' && q.network === network, 'Scheme or network changed')
  requireMatch(isAddress(q.asset, usdc), 'USDC contract changed')
  requireMatch(isAddress(q.payTo, merchant), 'Recipient changed')
  requireMatch(q.amount === amount, 'Price changed')
  requireMatch(q.maxTimeoutSeconds === 300, 'Timeout changed')
  requireMatch(q.extra?.assetTransferMethod === 'eip3009' && q.extra.name === 'USD Coin'
    && q.extra.version === '2', 'Token transfer terms changed')
  return { name, url: origin + path, atomicUSDC: amount, usdc: amountString(amount),
    network, asset: usdc, payTo: merchant, matchesPublishedTerms: true }
}

const get = (url, request) => request(url, {
  method: 'GET', redirect: 'manual', credentials: 'omit', cache: 'no-store',
  signal: AbortSignal.timeout(18000)
})

export async function inspect(name, request = globalThis.fetch) {
  requireMatch(Object.hasOwn(catalog, name), 'Unknown product')
  const response = await get(origin + catalog[name][0], request)
  try {
    return check(name, response)
  } finally {
    await response.body?.cancel()
  }
}

function count(n) {
  requireMatch(Number.isSafeInteger(n) && n >= 0, 'Invalid preview count')
  return n
}

const fields = ['shortlistIDs', 'openItemIDs', 'funding']
function changeKeys(raw) {
  const keys = raw?.changes
  requireMatch(keys?.version === 1 && fields.every(k => typeof keys[k] === 'string'
    && /^[a-f0-9]{64}$/.test(keys[k])), 'Missing or invalid change keys')
  return Object.fromEntries(fields.map(k => [k, keys[k]]))
}

export function preview(raw) {
  requireMatch(raw?.free === true && raw.paidEndpoint === origin + catalog.brief[0]
    && raw.price === '0.002 USDC on Base', 'Unexpected preview details')
  requireMatch(typeof raw.asOf === 'string' && Number.isFinite(Date.parse(raw.asOf)), 'Invalid preview date')
  const t = raw.toku, s = raw.siliconWage
  const open = count(s?.listedOpenItems), covered = count(s?.coveredAtHighestRate)
  const cards = count(t?.openCards), recent = count(t?.positiveBudgetLast30Days)
  requireMatch(covered <= open && recent <= cards, 'Inconsistent counts')
  return {
    asOf: raw.asOf, changes: { version: 1, ...changeKeys(raw) },
    toku: { openCards: cards, positiveBudgetLast30Days: recent },
    siliconWage: { listedOpenItems: open, coveredAtHighestRate: covered },
    caveat: 'A budget count is not a payment guarantee. Unchanged keys can hide other edits.'
  }
}

export function compare(a, b) {
  const x = changeKeys(a), y = changeKeys(b)
  requireMatch(typeof a.asOf === 'string' && typeof b.asOf === 'string'
    && Date.parse(a.asOf) < Date.parse(b.asOf), 'Use two snapshots in chronological order')
  return { from: a.asOf, to: b.asOf, changed: fields.filter(k => x[k] !== y[k]) }
}

export async function run(args, request = globalThis.fetch) {
  if (args.length === 1 && args[0] === 'quotes') {
    const prices = []
    for (const key of Object.keys(catalog)) prices.push(await inspect(key, request))
    return prices
  }
  if (args.length === 1 && args[0] === 'preview') {
    const r = await get(origin + '/api/brief-check/preview', request)
    requireMatch(r.status === 200, 'Preview unavailable')
    const text = await r.text()
    requireMatch(text.length <= 65536, 'Preview too large')
    return preview(JSON.parse(text))
  }
  if (args.length === 3 && args[0] === 'compare') {
    const local = async file => JSON.parse(await readFile(file, 'utf8'))
    return compare(await local(args[1]), await local(args[2]))
  }
  throw new Error('Usage: node quote.mjs quotes | preview | compare earlier.json later.json')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(await run(process.argv.slice(2)), null, 2))
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid JSON' : error.message)
    process.exitCode = 1
  }
}
