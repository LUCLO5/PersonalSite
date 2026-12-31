/* The optional $1.00 behind the slot machine. The browser is never believed: this reads the Solana
   blockchain itself, and only a finalized transfer of the exact amount to the wallet counts.

   It stays switched off (503) until all of these are set in Vercel, Settings, Environment Variables:
     ARCADE_SECRET      any long random text; signs each request so amounts can't be edited
     SOLANA_RPC_URL     a Solana mainnet RPC address from a provider (the public one is not for production)
     KV_REST_API_URL    } added by connecting an Upstash Redis store to the project;
     KV_REST_API_TOKEN  } remembers used transactions so none can count twice

   POST {}         a new request: { wallet, sol, url, token, expires }
   POST { token }  its state: { status: 'waiting' | 'seen' | 'paid' | 'expired', sig? } */
const crypto = require('crypto');

const WALLET = 'CFbrVPjeHknu9huBhKtPiA51yGWSrFqzhEeHWgtb7HpP';
const USD = 1, OPEN = 30 * 60e3, KEEP = 30 * 24 * 3600, LOOK = 15;
const ABC = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function base58(bytes) {
  let n = BigInt('0x' + bytes.toString('hex')), out = '';
  while (n > 0n) { out = ABC[Number(n % 58n)] + out; n /= 58n; }
  for (const b of bytes) { if (b) break; out = '1' + out; }
  return out;
}
const mark = (text) => crypto.createHmac('sha256', process.env.ARCADE_SECRET).update(text).digest('base64url');
const seal = (order) => { const text = Buffer.from(JSON.stringify(order)).toString('base64url'); return text + '.' + mark(text); };
function unseal(token) {
  const [text, sign] = String(token).split('.');
  if (!text || !sign) return null;
  const a = Buffer.from(sign), b = Buffer.from(mark(text));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { return JSON.parse(Buffer.from(text, 'base64url')); } catch (e) { return null; }
}

async function json(url, options) {
  const r = await fetch(url, { signal: AbortSignal.timeout(6000), ...options });
  if (!r.ok) throw new Error('upstream ' + r.status);
  return r.json();
}
async function kv(...command) {
  const r = await json(process.env.KV_REST_API_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.KV_REST_API_TOKEN }, body: JSON.stringify(command) });
  if (r.error) throw new Error('store');
  return r.result;
}
async function rpc(method, params) {
  const r = await json(process.env.SOLANA_RPC_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  if (r.error) throw new Error('rpc');
  return r.result;
}
async function price() {
  const sane = (n) => { if (!(n > 1 && n < 1e5)) throw new Error('price'); return n; };
  try { return sane(Number((await json('https://api.coinbase.com/v2/prices/SOL-USD/spot')).data.amount)); }
  catch (e) { return sane(Number(Object.values((await json('https://api.kraken.com/0/public/Ticker?pair=SOLUSD')).result)[0].c[0])); }
}

/* about a dollar, plus a few hundred-thousandths of a SOL at random, so every request has its own amount */
async function open() {
  const lamports = Math.floor(USD / await price() * 1e9 / 1e5) * 1e5 + crypto.randomInt(1, 1e5);
  const now = Date.now(), order = { id: crypto.randomBytes(12).toString('hex'), lamports, ref: base58(crypto.randomBytes(32)), at: now };
  /* two open requests never share an amount */
  if (!await kv('SET', 'arcade:amount:' + lamports, order.id, 'NX', 'EX', KEEP)) return open();
  const sol = (lamports / 1e9).toFixed(9).replace(/0+$/, '');
  return { wallet: WALLET, sol, expires: now + OPEN, token: seal(order), url: 'solana:' + WALLET + '?amount=' + sol + '&reference=' + order.ref + '&label=Arcade' };
}

/* did this transaction put exactly this much into the wallet? */
async function landed(sig, order) {
  const tx = await rpc('getTransaction', [sig, { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }]);
  if (!tx || !tx.meta || tx.meta.err) return false;
  const i = tx.transaction.message.accountKeys.findIndex((k) => (k.pubkey || k) === WALLET);
  return i >= 0 && tx.meta.postBalances[i] - tx.meta.preBalances[i] === order.lamports;
}
async function check(order) {
  const paid = await kv('GET', 'arcade:order:' + order.id);
  if (paid) return { status: 'paid', sig: paid };
  const from = order.at / 1000 - 30, to = (order.at + OPEN) / 1000 + 120, late = Date.now() / 1000 > to;
  /* the QR code carries a reference to look up; an address typed by hand is found by its amount */
  const lists = await Promise.all([rpc('getSignaturesForAddress', [order.ref, { limit: 5, commitment: 'confirmed' }]), rpc('getSignaturesForAddress', [WALLET, { limit: 100, commitment: 'confirmed' }])]);
  const seen = new Set(), all = lists.flat().filter((s) => !s.err && s.blockTime >= from && s.blockTime <= to && !seen.has(s.signature) && seen.add(s.signature));
  for (const s of all.slice(0, LOOK)) {
    if (!await landed(s.signature, order)) continue;
    if (s.confirmationStatus !== 'finalized') return { status: 'seen' };
    /* one transaction, one request: whoever claims it first keeps it */
    const mine = await kv('SET', 'arcade:used:' + s.signature, order.id, 'NX') || await kv('GET', 'arcade:used:' + s.signature) === order.id;
    if (!mine) continue;
    await kv('SET', 'arcade:order:' + order.id, s.signature, 'EX', KEEP);
    return { status: 'paid', sig: s.signature };
  }
  return { status: late ? 'expired' : 'waiting' };
}

module.exports = async function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!['ARCADE_SECRET', 'SOLANA_RPC_URL', 'KV_REST_API_URL', 'KV_REST_API_TOKEN'].every((n) => process.env[n])) return res.status(503).json({ error: 'off' });
  try {
    const token = req.body && req.body.token;
    if (token) {
      const order = unseal(token);
      if (!order) return res.status(400).json({ error: 'token' });
      return res.status(200).json(await check(order));
    }
    /* a visitor's address is only counted, as a scrambled code that is gone in an hour */
    const who = 'arcade:rate:' + mark(String(req.headers['x-forwarded-for'] || '')).slice(0, 16), n = await kv('INCR', who);
    if (n === 1) await kv('EXPIRE', who, 3600);
    if (n > 20) return res.status(429).json({ error: 'slow down' });
    return res.status(200).json(await open());
  } catch (e) {
    return res.status(502).json({ error: 'upstream' });
  }
};
