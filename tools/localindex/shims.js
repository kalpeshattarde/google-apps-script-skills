/* localindex shims — browser stand-ins for the two Node APIs that each product's
 * tests/lib/gas-mocks.mjs uses: `crypto` (UUIDs, SHA-256, HMAC-SHA256) and `Buffer`
 * (UTF-8 / base64 / hex bytes). Only what those fakes call; MD5/SHA-1 are refused.
 * Inlined into <product>/localindex.html by tools/build-localindex.mjs. */
var LocalShims = (function () {
  'use strict';
  var root = typeof globalThis !== 'undefined' ? globalThis : window;
  var utf8 = new TextEncoder();
  var utf8d = new TextDecoder();

  function bytes(v) {
    if (typeof v === 'string') return utf8.encode(v);
    if (v instanceof Uint8Array) return v;
    if (Array.isArray(v)) return Uint8Array.from(v, function (b) { return b & 0xff; });
    if (v instanceof ArrayBuffer) return new Uint8Array(v);
    throw new Error('Local preview: unsupported byte input');
  }
  function concat(parts) {
    var n = parts.reduce(function (s, p) { return s + p.length; }, 0);
    var out = new Uint8Array(n);
    var at = 0;
    parts.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }
  function toHex(u8) { return Array.from(u8, function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join(''); }
  function toBase64(u8) {
    var s = '';
    for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return root.btoa(s);
  }
  function fromBase64(text) {
    var clean = String(text).replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/=]/g, '');
    var bin = root.atob(clean);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function fromHex(text) {
    var s = String(text);
    var out = new Uint8Array(s.length >> 1);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
    return out;
  }

  /** A Uint8Array with Node's Buffer#toString(encoding). */
  function buf(u8) {
    var b = new Uint8Array(u8);
    Object.defineProperty(b, 'toString', {
      value: function (encoding) {
        if (encoding === 'base64') return toBase64(this);
        if (encoding === 'hex') return toHex(this);
        return utf8d.decode(this);
      }
    });
    return b;
  }

  var Buffer = {
    from: function (v, encoding) {
      if (typeof v === 'string' && encoding === 'base64') return buf(fromBase64(v));
      if (typeof v === 'string' && encoding === 'hex') return buf(fromHex(v));
      return buf(bytes(v));
    },
    isBuffer: function (v) { return v instanceof Uint8Array; }
  };

  // ---- SHA-256 (FIPS 180-4) ----
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  function sha256(msg) {
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var len = msg.length;
    var total = ((len + 9 + 63) >> 6) << 6;
    var m = new Uint8Array(total);
    m.set(msg);
    m[len] = 0x80;
    var bitsHi = Math.floor(len / 0x20000000);
    var bitsLo = (len << 3) >>> 0;
    m[total - 8] = (bitsHi >>> 24) & 0xff; m[total - 7] = (bitsHi >>> 16) & 0xff;
    m[total - 6] = (bitsHi >>> 8) & 0xff; m[total - 5] = bitsHi & 0xff;
    m[total - 4] = (bitsLo >>> 24) & 0xff; m[total - 3] = (bitsLo >>> 16) & 0xff;
    m[total - 2] = (bitsLo >>> 8) & 0xff; m[total - 1] = bitsLo & 0xff;
    var w = new Int32Array(64);
    for (var off = 0; off < total; off += 64) {
      var i;
      for (i = 0; i < 16; i++) {
        var j = off + i * 4;
        w[i] = (m[j] << 24) | (m[j + 1] << 16) | (m[j + 2] << 8) | m[j + 3];
      }
      for (i = 16; i < 64; i++) {
        var x = w[i - 15], y = w[i - 2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[i] + w[i]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = new Uint8Array(32);
    for (var k = 0; k < 8; k++) {
      out[k * 4] = (H[k] >>> 24) & 0xff; out[k * 4 + 1] = (H[k] >>> 16) & 0xff;
      out[k * 4 + 2] = (H[k] >>> 8) & 0xff; out[k * 4 + 3] = H[k] & 0xff;
    }
    return out;
  }
  function hmacSha256(key, msg) {
    var k = key.length > 64 ? sha256(key) : key;
    var block = new Uint8Array(64);
    block.set(k);
    var inner = new Uint8Array(64 + msg.length);
    var outer = new Uint8Array(64 + 32);
    for (var i = 0; i < 64; i++) { inner[i] = block[i] ^ 0x36; outer[i] = block[i] ^ 0x5c; }
    inner.set(msg, 64);
    outer.set(sha256(inner), 64);
    return sha256(outer);
  }
  function hasher(fn) {
    var parts = [];
    var h = {
      update: function (d) { parts.push(bytes(d)); return h; },
      digest: function (encoding) { var out = buf(fn(concat(parts))); return encoding ? out.toString(encoding) : out; }
    };
    return h;
  }
  function refuse(alg) {
    throw new Error('Local preview supports SHA-256 only (asked for ' + alg + ').');
  }

  var crypto = {
    randomUUID: function () {
      var c = root.crypto;
      if (c && typeof c.randomUUID === 'function') return c.randomUUID();
      var r = c.getRandomValues(new Uint8Array(16));
      r[6] = (r[6] & 0x0f) | 0x40;
      r[8] = (r[8] & 0x3f) | 0x80;
      var hx = toHex(r);
      return hx.slice(0, 8) + '-' + hx.slice(8, 12) + '-' + hx.slice(12, 16) + '-' + hx.slice(16, 20) + '-' + hx.slice(20);
    },
    createHash: function (alg) { return alg === 'sha256' ? hasher(sha256) : refuse(alg); },
    createHmac: function (alg, key) {
      if (alg !== 'sha256') refuse(alg);
      var k = bytes(key);
      return hasher(function (m) { return hmacSha256(k, m); });
    }
  };

  return { Buffer: Buffer, crypto: crypto };
})();
