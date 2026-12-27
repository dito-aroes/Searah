/* =====================================================================
 * Searah - server notifikasi (Google Apps Script)
 * Menyimpan jadwal pengingat dari HP, lalu mengirimnya sebagai Web Push
 * walaupun Searah sedang tertutup. Isi notifikasi dienkripsi untuk HP itu.
 *
 * Pasang: tempel file ini di proyek Apps Script baru, jalankan setup()
 * sekali, lalu Deploy > Web app (Execute as: Me, akses: Anyone).
 * Enkripsi dan tanda tangan (bagian bawah) diambil dari server AROES.
 * ===================================================================== */
const APP_URL = 'https://dito-aroes.github.io/Searah/';
const MAX_DEVICES = 20;
const MAX_ITEMS = 16;
/* Hanya layanan push resmi, supaya alamat ini tidak bisa dipakai memanggil situs lain. */
const PUSH_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;

function setup() {
  ensureVapidKeys_();
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('kirim').timeBased().everyMinutes(1).create();
  Logger.log('Siap. Sekarang Deploy sebagai Web app.');
}

function doGet() {
  ensureVapidKeys_();
  return json_({ ok: true, app: 'Searah', publicKey: prop_('VAPID_PUBLIC') });
}

/* Menerima jadwal terbaru satu HP. Daftar kosong berarti berhenti. */
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const sub = body.sub || {}, keys = sub.keys || {};
    const endpoint = String(sub.endpoint || '').slice(0, 1000);
    const p256dh = String(keys.p256dh || '').replace(/=+$/, ''), auth = String(keys.auth || '').replace(/=+$/, '');
    if (!PUSH_HOSTS.test(endpoint) || !/^[A-Za-z0-9_-]{87}$/.test(p256dh) || !/^[A-Za-z0-9_-]{22}$/.test(auth)) return json_({ ok: false, error: 'bad_subscription' });
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, MAX_ITEMS).map(function (x) {
      return { at: Number(x.at) || 0, title: String(x.title || '').slice(0, 80), body: String(x.body || '').slice(0, 220) };
    }).filter(function (x) { return x.at > Date.now() - 60000 && x.at < Date.now() + 3 * 864e5; });
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const key = 'S_' + hex_(sha256_(utf8_(endpoint))).slice(0, 24);
      const store = PropertiesService.getScriptProperties();
      if (!items.length) store.deleteProperty(key);
      else {
        if (!prop_(key) && Object.keys(store.getProperties()).filter(isDevice_).length >= MAX_DEVICES) return json_({ ok: false, error: 'full' });
        /* Satu nilai dibatasi 9 KB; yang paling jauh dibuang dulu. */
        let value = JSON.stringify({ endpoint: endpoint, p256dh: p256dh, auth: auth, items: items });
        while (utf8_(value).length > 8500 && items.length > 1) {
          items.pop();
          value = JSON.stringify({ endpoint: endpoint, p256dh: p256dh, auth: auth, items: items });
        }
        setProp_(key, value);
      }
    } finally { lock.releaseLock(); }
    return json_({ ok: true, count: items.length });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'bad_request' });
  }
}

/* Dipanggil tiap menit oleh pemicu waktu. */
function kirim() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const store = PropertiesService.getScriptProperties(), all = store.getProperties(), now = Date.now();
    Object.keys(all).filter(isDevice_).forEach(function (key) {
      const device = JSON.parse(all[key]);
      const due = device.items.filter(function (x) { return x.at <= now; });
      const rest = device.items.filter(function (x) { return x.at > now; });
      if (!due.length) return;
      let gone = false;
      /* Yang terlambat lebih dari 15 menit tidak dikirim lagi. */
      due.filter(function (x) { return x.at > now - 15 * 60000; }).slice(-2).forEach(function (x) {
        try {
          const code = sendPush_(device, JSON.stringify({ title: x.title, body: x.body }));
          if (code === 404 || code === 410) gone = true;
          else if (code >= 300) console.error('push ' + code);
        } catch (err) { console.error(err); }
      });
      if (gone || !rest.length) store.deleteProperty(key);
      else { device.items = rest; setProp_(key, JSON.stringify(device)); }
    });
  } finally { lock.releaseLock(); }
}

function sendPush_(device, text) {
  return UrlFetchApp.fetch(device.endpoint, {
    method: 'post', muteHttpExceptions: true, contentType: 'application/octet-stream',
    headers: { Authorization: vapidAuth_(device.endpoint), TTL: '900', Urgency: 'high', 'Content-Encoding': 'aes128gcm' },
    payload: toSigned_(encryptPush_(utf8_(text), device.p256dh, device.auth))
  }).getResponseCode();
}

function isDevice_(key) { return key.indexOf('S_') === 0; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function prop_(key) { return PropertiesService.getScriptProperties().getProperty(key); }
function setProp_(key, value) { PropertiesService.getScriptProperties().setProperty(key, value); }
function fail_(code) { throw new Error(code); }
function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }

/* ---------------------------------------------------------------
 * Enkripsi isi push: RFC 8291 (ECDH P-256, HKDF, AES-128-GCM)
 * --------------------------------------------------------------- */

/** "fixed" hanya dipakai untuk pengujian dengan contoh resmi dari RFC. */
function encryptPush_(plain, p256dh, auth, fixed) {
  const curve = p256_();
  const uaPublic = fromBase64Url_(p256dh);
  const point = decodePoint_(uaPublic, curve);
  const asPrivate = fixed ? fixed.privateKey : randomScalar_(curve);
  const asPublic = encodePoint_(scalarMultiply_(asPrivate, curve.g, curve));
  const shared = bigToBytes_(scalarMultiply_(asPrivate, point, curve).x, 32);
  const salt = fixed ? fixed.salt : randomBytes_(16);
  const ikm = hmac_(hmac_(fromBase64Url_(auth), shared), utf8_('WebPush: info\u0000').concat(uaPublic, asPublic, [1]));
  const prk = hmac_(salt, ikm);
  const key = hmac_(prk, utf8_('Content-Encoding: aes128gcm\u0000').concat([1])).slice(0, 16);
  const nonce = hmac_(prk, utf8_('Content-Encoding: nonce\u0000').concat([1])).slice(0, 12);
  const sealed = aesGcmEncrypt_(key, nonce, plain.concat([2]));
  return salt.concat([0, 0, 16, 0], [asPublic.length], asPublic, sealed);
}

function encodePoint_(point) {
  return [4].concat(bigToBytes_(point.x, 32), bigToBytes_(point.y, 32));
}

function decodePoint_(bytes, curve) {
  if (bytes.length !== 65 || bytes[0] !== 4) fail_('invalid_push_key');
  const x = bytesToBig_(bytes.slice(1, 33));
  const y = bytesToBig_(bytes.slice(33));
  const b = BigInt('0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b');
  if (x >= curve.p || y >= curve.p || mod_(y * y - (x * x * x - BigInt(3) * x + b), curve.p) !== BigInt(0)) fail_('invalid_push_key');
  return { x: x, y: y };
}

function randomBytes_(length) {
  let out = [];
  while (out.length < length) out = out.concat(sha256_(utf8_(Utilities.getUuid() + Utilities.getUuid() + Date.now() + ':' + out.length)));
  return out.slice(0, length);
}

function randomScalar_(curve) {
  return (bytesToBig_(randomBytes_(32)) % (curve.n - BigInt(1))) + BigInt(1);
}

let aesSbox_cache_ = null;

function aesSbox_() {
  if (aesSbox_cache_) return aesSbox_cache_;
  const box = new Array(256);
  const rotate = function (v, n) { return ((v << n) | (v >>> (8 - n))) & 255; };
  let p = 1;
  let q = 1;
  do {
    p = (p ^ (p << 1) ^ (p & 128 ? 27 : 0)) & 255;
    q ^= q << 1;
    q ^= q << 2;
    q ^= q << 4;
    q &= 255;
    if (q & 128) q ^= 9;
    box[p] = q ^ rotate(q, 1) ^ rotate(q, 2) ^ rotate(q, 3) ^ rotate(q, 4) ^ 99;
  } while (p !== 1);
  box[0] = 99;
  aesSbox_cache_ = box;
  return box;
}

function xtime_(v) { return ((v << 1) ^ (v & 128 ? 27 : 0)) & 255; }

function aesExpandKey_(key) {
  const box = aesSbox_();
  const w = key.slice();
  let rcon = 1;
  for (let i = 16; i < 176; i += 4) {
    let t = w.slice(i - 4, i);
    if (i % 16 === 0) {
      t = [box[t[1]] ^ rcon, box[t[2]], box[t[3]], box[t[0]]];
      rcon = xtime_(rcon);
    }
    for (let j = 0; j < 4; j++) w.push(w[i - 16 + j] ^ t[j]);
  }
  return w;
}

function aesBlock_(w, input) {
  const box = aesSbox_();
  let state = input.map(function (b, i) { return b ^ w[i]; });
  for (let round = 1; round <= 10; round++) {
    const t = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) t[c * 4 + r] = box[state[((c + r) % 4) * 4 + r]];
    if (round < 10) {
      for (let c = 0; c < 4; c++) {
        const a = t.slice(c * 4, c * 4 + 4);
        const all = a[0] ^ a[1] ^ a[2] ^ a[3];
        for (let r = 0; r < 4; r++) t[c * 4 + r] = a[r] ^ all ^ xtime_(a[r] ^ a[(r + 1) % 4]);
      }
    }
    state = t.map(function (b, i) { return b ^ w[round * 16 + i]; });
  }
  return state;
}

/* Perkalian di GF(2^128) untuk GHASH (NIST SP 800-38D). */
function gfMultiply_(x, y) {
  const reduction = BigInt('0xe1000000000000000000000000000000');
  let z = BigInt(0);
  let v = y;
  for (let i = 127; i >= 0; i--) {
    if ((x >> BigInt(i)) & BigInt(1)) z ^= v;
    v = (v & BigInt(1)) ? (v >> BigInt(1)) ^ reduction : v >> BigInt(1);
  }
  return z;
}

/** AES-128-GCM tanpa data tambahan. Hasil: teks sandi diikuti tag 16 byte. */
function aesGcmEncrypt_(key, nonce, plain) {
  const w = aesExpandKey_(key);
  const h = bytesToBig_(aesBlock_(w, filled_(16, 0)));
  const keystream = function (n) { return aesBlock_(w, nonce.concat([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255])); };
  const cipher = [];
  for (let i = 0; i < plain.length; i += 16) {
    const stream = keystream(i / 16 + 2);
    for (let j = 0; j < 16 && i + j < plain.length; j++) cipher.push(plain[i + j] ^ stream[j]);
  }
  let hash = BigInt(0);
  for (let i = 0; i < cipher.length; i += 16) {
    const block = cipher.slice(i, i + 16);
    while (block.length < 16) block.push(0);
    hash = gfMultiply_(hash ^ bytesToBig_(block), h);
  }
  hash = gfMultiply_(hash ^ BigInt(cipher.length * 8), h);
  const mask = keystream(1);
  return cipher.concat(bigToBytes_(hash, 16).map(function (b, i) { return b ^ mask[i]; }));
}

/** Header "Authorization" sesuai standar VAPID (RFC 8292). */
function vapidAuth_(endpoint) {
  const match = /^(https:\/\/[^\/?#]+)/.exec(endpoint);
  if (!match) fail_('invalid_endpoint');
  const origin = match[1];
  const cache = CacheService.getScriptCache();
  const cacheKey = 'vapid_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, origin));
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  ensureVapidKeys_();
  const header = base64Url_(utf8_(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = base64Url_(utf8_(JSON.stringify({
    aud: origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: APP_URL
  })));
  const signature = ecdsaSign_(utf8_(header + '.' + claims), hexToBig_(prop_('VAPID_PRIVATE')));
  const value = 'vapid t=' + header + '.' + claims + '.' + base64Url_(signature) + ', k=' + prop_('VAPID_PUBLIC');
  /* Apple meminta token tidak diperbarui lebih dari sekali per jam. */
  cache.put(cacheKey, value, 21600);
  return value;
}

function ensureVapidKeys_() {
  if (prop_('VAPID_PRIVATE') && prop_('VAPID_PUBLIC')) return;
  const curve = p256_();
  const seed = utf8_(Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid() + Date.now());
  const d = (bytesToBig_(sha256_(seed)) % (curve.n - BigInt(1))) + BigInt(1);
  const point = scalarMultiply_(d, curve.g, curve);
  const publicKey = [4].concat(bigToBytes_(point.x, 32), bigToBytes_(point.y, 32));
  setProp_('VAPID_PRIVATE', d.toString(16));
  setProp_('VAPID_PUBLIC', base64Url_(publicKey));
}

/* ---------------------------------------------------------------
 * Tanda tangan ECDSA P-256 (ES256), nonce deterministik RFC 6979
 * --------------------------------------------------------------- */

function p256_() {
  return {
    p: BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'),
    n: BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
    g: {
      x: BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'),
      y: BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')
    }
  };
}

function mod_(a, m) {
  const r = a % m;
  return r < BigInt(0) ? r + m : r;
}

function modInverse_(a, m) {
  let r0 = m, r1 = mod_(a, m);
  let t0 = BigInt(0), t1 = BigInt(1);
  while (r1 !== BigInt(0)) {
    const q = r0 / r1;
    const r2 = r0 - q * r1; r0 = r1; r1 = r2;
    const t2 = t0 - q * t1; t0 = t1; t1 = t2;
  }
  return mod_(t0, m);
}

/* Penjumlahan titik pada kurva y^2 = x^3 - 3x + b; null = titik tak hingga. */
function pointAdd_(a, b, curve) {
  if (a === null) return b;
  if (b === null) return a;
  const p = curve.p;
  let slope;
  if (a.x === b.x) {
    if (mod_(a.y + b.y, p) === BigInt(0)) return null;
    slope = mod_((BigInt(3) * a.x * a.x - BigInt(3)) * modInverse_(BigInt(2) * a.y, p), p);
  } else {
    slope = mod_((b.y - a.y) * modInverse_(b.x - a.x, p), p);
  }
  const x = mod_(slope * slope - a.x - b.x, p);
  return { x: x, y: mod_(slope * (a.x - x) - a.y, p) };
}

function scalarMultiply_(k, point, curve) {
  let result = null;
  let addend = point;
  let n = k;
  while (n > BigInt(0)) {
    if ((n & BigInt(1)) === BigInt(1)) result = pointAdd_(result, addend, curve);
    addend = pointAdd_(addend, addend, curve);
    n >>= BigInt(1);
  }
  return result;
}

function ecdsaSign_(message, privateKey) {
  const curve = p256_();
  const digest = sha256_(message);
  const z = bytesToBig_(digest);
  const x = bigToBytes_(privateKey, 32);
  const h = bigToBytes_(z % curve.n, 32);
  let v = filled_(32, 1);
  let k = filled_(32, 0);
  k = hmac_(k, v.concat([0], x, h));
  v = hmac_(k, v);
  k = hmac_(k, v.concat([1], x, h));
  v = hmac_(k, v);
  for (let attempt = 0; attempt < 50; attempt++) {
    v = hmac_(k, v);
    const nonce = bytesToBig_(v);
    if (nonce > BigInt(0) && nonce < curve.n) {
      const r = mod_(scalarMultiply_(nonce, curve.g, curve).x, curve.n);
      if (r !== BigInt(0)) {
        const s = mod_(modInverse_(nonce, curve.n) * (z + r * privateKey), curve.n);
        if (s !== BigInt(0)) return bigToBytes_(r, 32).concat(bigToBytes_(s, 32));
      }
    }
    k = hmac_(k, v.concat([0]));
    v = hmac_(k, v);
  }
  fail_('sign_failed');
}

/* ---------- Konversi byte ---------- */

function toSigned_(bytes) { return bytes.map(function (b) { return b > 127 ? b - 256 : b; }); }
function toUnsigned_(bytes) { return bytes.map(function (b) { return b & 255; }); }
function utf8_(text) { return toUnsigned_(Utilities.newBlob(text).getBytes()); }
function sha256_(bytes) { return toUnsigned_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, toSigned_(bytes))); }
function hmac_(key, data) { return toUnsigned_(Utilities.computeHmacSha256Signature(toSigned_(data), toSigned_(key))); }
function base64Url_(bytes) { return Utilities.base64EncodeWebSafe(toSigned_(bytes)).replace(/=+$/, ''); }
function fromBase64Url_(text) { return toUnsigned_(Utilities.base64DecodeWebSafe(text + '==='.slice((text.length + 3) % 4))); }
function filled_(length, value) { const out = []; for (let i = 0; i < length; i++) out.push(value); return out; }
function hexToBig_(hex) { return BigInt('0x' + hex); }
function bytesToBig_(bytes) { return BigInt('0x' + (hex_(bytes) || '0')); }
function bigToBytes_(value, length) {
  let hex = value.toString(16);
  while (hex.length < length * 2) hex = '0' + hex;
  const out = [];
  for (let i = 0; i < length * 2; i += 2) out.push(parseInt(hex.substr(i, 2), 16));
  return out;
}
