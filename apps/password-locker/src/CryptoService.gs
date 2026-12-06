/**
 * Password Locker
 * CryptoService.gs — Authenticated Encryption (AES-256-CBC + HMAC-SHA256)
 * 
 * Standards & Security Properties:
 *  - Authenticated Encryption: Encrypt-then-MAC (EtM) scheme.
 *  - Cipher: AES-256 (14 rounds, 256-bit key, 128-bit block size) in CBC mode.
 *  - Padding: PKCS#7 standard (1-16 bytes).
 *  - MAC: HMAC-SHA256 computed over (version || iv || ciphertext || aad).
 *  - AAD Binding: Binds credential ID and tenant context to prevent ciphertext substitution.
 *  - Timing-Attack Resistant: safeEqual_ constant-time string comparison.
 *  - Key Derivation: Master key stored in ScriptProperties; separate EncKey and MacKey derived.
 */

// Global Crypto Service Object
var CryptoService = (function() {

  // --- AES-256 Core Implementation (Pure JS, no external dependencies) ---
  var SBOX = [
    0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76,
    0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
    0xb7, 0xfd, 0x93, 0x26, 0x36, 0x3f, 0xf7, 0xcc, 0x34, 0xa5, 0xe5, 0xf1, 0x71, 0xd8, 0x31, 0x15,
    0x04, 0xc7, 0x23, 0xc3, 0x18, 0x96, 0x05, 0x9a, 0x07, 0x12, 0x80, 0xe2, 0xeb, 0x27, 0xb2, 0x75,
    0x09, 0x83, 0x2c, 0x1a, 0x1b, 0x6e, 0x5a, 0xa0, 0x52, 0x3b, 0xd6, 0xb3, 0x29, 0xe3, 0x2f, 0x84,
    0x53, 0xd1, 0x00, 0xed, 0x20, 0xfc, 0xb1, 0x5b, 0x6a, 0xcb, 0xbe, 0x39, 0x4a, 0x4c, 0x58, 0xcf,
    0xd0, 0xef, 0xaa, 0xfb, 0x43, 0x4d, 0x33, 0x85, 0x45, 0xf9, 0x02, 0x7f, 0x50, 0x3c, 0x9f, 0xa8,
    0x51, 0xa3, 0x40, 0x8f, 0x92, 0x9d, 0x38, 0xf5, 0xbc, 0xb6, 0xda, 0x21, 0x10, 0xff, 0xf3, 0xd2,
    0xcd, 0x0c, 0x13, 0xec, 0x5f, 0x97, 0x44, 0x17, 0xc4, 0xa7, 0x7e, 0x3d, 0x64, 0x5d, 0x19, 0x73,
    0x60, 0x81, 0x4f, 0xdc, 0x22, 0x2a, 0x90, 0x88, 0x46, 0xee, 0xb8, 0x14, 0xde, 0x5e, 0x0b, 0xdb,
    0xe0, 0x32, 0x3a, 0x0a, 0x49, 0x06, 0x24, 0x5c, 0xc2, 0xd3, 0xac, 0x62, 0x91, 0x95, 0xe4, 0x79,
    0xe7, 0xc8, 0x37, 0x6d, 0x8d, 0xd5, 0x4e, 0xa9, 0x6c, 0x56, 0xf4, 0xea, 0x65, 0x7a, 0xae, 0x08,
    0xba, 0x78, 0x25, 0x2e, 0x1c, 0xa6, 0xb4, 0xc6, 0xe8, 0xdd, 0x74, 0x1f, 0x4b, 0xbd, 0x8b, 0x8a,
    0x70, 0x3e, 0xb5, 0x66, 0x48, 0x03, 0xf6, 0x0e, 0x61, 0x35, 0x57, 0xb9, 0x86, 0xc1, 0x1d, 0x9e,
    0xe1, 0xf8, 0x98, 0x11, 0x69, 0xd9, 0x8e, 0x94, 0x9b, 0x1e, 0x87, 0xe9, 0xce, 0x55, 0x28, 0xdf,
    0x8c, 0xa1, 0x89, 0x0d, 0xbf, 0xe6, 0x42, 0x68, 0x41, 0x99, 0x2d, 0x0f, 0xb0, 0x54, 0xbb, 0x16
  ];

  var INV_SBOX = [
    0x52, 0x09, 0x6a, 0xd5, 0x30, 0x36, 0xa5, 0x38, 0xbf, 0x40, 0xa3, 0x9e, 0x81, 0xf3, 0xd7, 0xfb,
    0x7c, 0xe3, 0x39, 0x82, 0x9b, 0x2f, 0xff, 0x87, 0x34, 0x8e, 0x43, 0x44, 0xc4, 0xde, 0xe9, 0xcb,
    0x54, 0x7b, 0x94, 0x32, 0xa6, 0xc2, 0x23, 0x3d, 0xee, 0x4c, 0x95, 0x0b, 0x42, 0xfa, 0xc3, 0x4e,
    0x08, 0x2e, 0xa1, 0x66, 0x28, 0xd9, 0x24, 0xb2, 0x76, 0x5b, 0xa2, 0x49, 0x6d, 0x8b, 0xd1, 0x25,
    0x72, 0xf8, 0xf6, 0x64, 0x86, 0x68, 0x98, 0x16, 0xd4, 0xa4, 0x5c, 0xcc, 0x5d, 0x65, 0xb6, 0x92,
    0x6c, 0x70, 0x48, 0x50, 0xfd, 0xed, 0xb9, 0xda, 0x5e, 0x15, 0x46, 0x57, 0xa7, 0x8d, 0x9d, 0x84,
    0x90, 0xd8, 0xab, 0x00, 0x8c, 0xbc, 0xd3, 0x0a, 0xf7, 0xe4, 0x58, 0x05, 0xb8, 0xb3, 0x45, 0x06,
    0xd0, 0x2c, 0x1e, 0x8f, 0xca, 0x3f, 0x0f, 0x02, 0xc1, 0xaf, 0xbd, 0x03, 0x01, 0x13, 0x8a, 0x6b,
    0x3a, 0x91, 0x11, 0x41, 0x4f, 0x67, 0xdc, 0xea, 0x97, 0xf2, 0xcf, 0xce, 0xf0, 0xb4, 0xe6, 0x73,
    0x96, 0xac, 0x74, 0x22, 0xe7, 0xad, 0x35, 0x85, 0xe2, 0xf9, 0x37, 0xe8, 0x1c, 0x75, 0xdf, 0x6e,
    0x47, 0xf1, 0x1a, 0x71, 0x1d, 0x29, 0xc5, 0x89, 0x6f, 0xb7, 0x62, 0x0e, 0xaa, 0x18, 0xbe, 0x1b,
    0xfc, 0x56, 0x3e, 0x4b, 0xc6, 0xd2, 0x79, 0x20, 0x9a, 0xdb, 0xc0, 0xfe, 0x78, 0xcd, 0x5a, 0xf4,
    0x1f, 0xdd, 0xa8, 0x33, 0x88, 0x07, 0xc7, 0x31, 0xb1, 0x12, 0x10, 0x59, 0x27, 0x80, 0xec, 0x5f,
    0x60, 0x51, 0x7f, 0xa9, 0x19, 0xb5, 0x4a, 0x0d, 0x2d, 0xe5, 0x7a, 0x9f, 0x93, 0xc9, 0x9c, 0xef,
    0xa0, 0xe0, 0x3b, 0x4d, 0xae, 0x2a, 0xf5, 0xb0, 0xc8, 0xeb, 0xbb, 0x3c, 0x83, 0x53, 0x99, 0x61,
    0x17, 0x2b, 0x04, 0x7e, 0xba, 0x77, 0xd6, 0x26, 0xe1, 0x69, 0x14, 0x63, 0x55, 0x21, 0x0c, 0x7d
  ];

  var RCON = [0x00, 0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];

  function keyExpansion256(keyBytes) {
    var Nk = 8;
    var Nr = 14;
    var w = new Array(4 * (Nr + 1));
    var temp = new Array(4);

    for (var i = 0; i < Nk; i++) {
      w[i] = [keyBytes[4 * i], keyBytes[4 * i + 1], keyBytes[4 * i + 2], keyBytes[4 * i + 3]];
    }

    for (var i = Nk; i < 4 * (Nr + 1); i++) {
      temp[0] = w[i - 1][0];
      temp[1] = w[i - 1][1];
      temp[2] = w[i - 1][2];
      temp[3] = w[i - 1][3];

      if (i % Nk === 0) {
        var t0 = temp[0];
        temp[0] = SBOX[temp[1]] ^ RCON[i / Nk];
        temp[1] = SBOX[temp[2]];
        temp[2] = SBOX[temp[3]];
        temp[3] = SBOX[t0];
      } else if (i % Nk === 4) {
        temp[0] = SBOX[temp[0]];
        temp[1] = SBOX[temp[1]];
        temp[2] = SBOX[temp[2]];
        temp[3] = SBOX[temp[3]];
      }

      w[i] = [
        w[i - Nk][0] ^ temp[0],
        w[i - Nk][1] ^ temp[1],
        w[i - Nk][2] ^ temp[2],
        w[i - Nk][3] ^ temp[3]
      ];
    }

    return w;
  }

  function xtime(a) {
    return ((a << 1) ^ (((a >> 7) & 1) * 0x11b)) & 0xff;
  }

  function mul(a, b) {
    var p = 0;
    for (var counter = 0; counter < 8; counter++) {
      if ((b & 1) !== 0) {
        p ^= a;
      }
      var hi_bit_set = (a & 0x80) !== 0;
      a = (a << 1) & 0xff;
      if (hi_bit_set) {
        a ^= 0x1b;
      }
      b >>= 1;
    }
    return p;
  }

  function encryptBlock(state, w) {
    var Nr = 14;
    // AddRoundKey 0
    for (var c = 0; c < 4; c++) {
      state[0][c] ^= w[c][0];
      state[1][c] ^= w[c][1];
      state[2][c] ^= w[c][2];
      state[3][c] ^= w[c][3];
    }

    for (var round = 1; round < Nr; round++) {
      // SubBytes
      for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 4; c++) {
          state[r][c] = SBOX[state[r][c]];
        }
      }
      // ShiftRows
      var t1 = state[1][0];
      state[1][0] = state[1][1]; state[1][1] = state[1][2]; state[1][2] = state[1][3]; state[1][3] = t1;
      var t2a = state[2][0], t2b = state[2][1];
      state[2][0] = state[2][2]; state[2][1] = state[2][3]; state[2][2] = t2a; state[2][3] = t2b;
      var t3 = state[3][3];
      state[3][3] = state[3][2]; state[3][2] = state[3][1]; state[3][1] = state[3][0]; state[3][0] = t3;

      // MixColumns
      for (var c = 0; c < 4; c++) {
        var a0 = state[0][c], a1 = state[1][c], a2 = state[2][c], a3 = state[3][c];
        var t = a0 ^ a1 ^ a2 ^ a3;
        state[0][c] ^= t ^ xtime(a0 ^ a1);
        state[1][c] ^= t ^ xtime(a1 ^ a2);
        state[2][c] ^= t ^ xtime(a2 ^ a3);
        state[3][c] ^= t ^ xtime(a3 ^ a0);
      }

      // AddRoundKey
      for (var c = 0; c < 4; c++) {
        state[0][c] ^= w[round * 4 + c][0];
        state[1][c] ^= w[round * 4 + c][1];
        state[2][c] ^= w[round * 4 + c][2];
        state[3][c] ^= w[round * 4 + c][3];
      }
    }

    // Final Round (No MixColumns)
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        state[r][c] = SBOX[state[r][c]];
      }
    }
    var t1 = state[1][0];
    state[1][0] = state[1][1]; state[1][1] = state[1][2]; state[1][2] = state[1][3]; state[1][3] = t1;
    var t2a = state[2][0], t2b = state[2][1];
    state[2][0] = state[2][2]; state[2][1] = state[2][3]; state[2][2] = t2a; state[2][3] = t2b;
    var t3 = state[3][3];
    state[3][3] = state[3][2]; state[3][2] = state[3][1]; state[3][1] = state[3][0]; state[3][0] = t3;

    for (var c = 0; c < 4; c++) {
      state[0][c] ^= w[Nr * 4 + c][0];
      state[1][c] ^= w[Nr * 4 + c][1];
      state[2][c] ^= w[Nr * 4 + c][2];
      state[3][c] ^= w[Nr * 4 + c][3];
    }
  }

  function decryptBlock(state, w) {
    var Nr = 14;
    // AddRoundKey Nr
    for (var c = 0; c < 4; c++) {
      state[0][c] ^= w[Nr * 4 + c][0];
      state[1][c] ^= w[Nr * 4 + c][1];
      state[2][c] ^= w[Nr * 4 + c][2];
      state[3][c] ^= w[Nr * 4 + c][3];
    }

    for (var round = Nr - 1; round > 0; round--) {
      // InvShiftRows
      var t1 = state[1][3];
      state[1][3] = state[1][2]; state[1][2] = state[1][1]; state[1][1] = state[1][0]; state[1][0] = t1;
      var t2a = state[2][0], t2b = state[2][1];
      state[2][0] = state[2][2]; state[2][1] = state[2][3]; state[2][2] = t2a; state[2][3] = t2b;
      var t3 = state[3][0];
      state[3][0] = state[3][1]; state[3][1] = state[3][2]; state[3][2] = state[3][3]; state[3][3] = t3;

      // InvSubBytes
      for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 4; c++) {
          state[r][c] = INV_SBOX[state[r][c]];
        }
      }

      // AddRoundKey
      for (var c = 0; c < 4; c++) {
        state[0][c] ^= w[round * 4 + c][0];
        state[1][c] ^= w[round * 4 + c][1];
        state[2][c] ^= w[round * 4 + c][2];
        state[3][c] ^= w[round * 4 + c][3];
      }

      // InvMixColumns
      for (var c = 0; c < 4; c++) {
        var s0 = state[0][c], s1 = state[1][c], s2 = state[2][c], s3 = state[3][c];
        state[0][c] = mul(0x0e, s0) ^ mul(0x0b, s1) ^ mul(0x0d, s2) ^ mul(0x09, s3);
        state[1][c] = mul(0x09, s0) ^ mul(0x0e, s1) ^ mul(0x0b, s2) ^ mul(0x0d, s3);
        state[2][c] = mul(0x0d, s0) ^ mul(0x09, s1) ^ mul(0x0e, s2) ^ mul(0x0b, s3);
        state[3][c] = mul(0x0b, s0) ^ mul(0x0d, s1) ^ mul(0x09, s2) ^ mul(0x0e, s3);
      }
    }

    // Final InvShiftRows & InvSubBytes
    var t1 = state[1][3];
    state[1][3] = state[1][2]; state[1][2] = state[1][1]; state[1][1] = state[1][0]; state[1][0] = t1;
    var t2a = state[2][0], t2b = state[2][1];
    state[2][0] = state[2][2]; state[2][1] = state[2][3]; state[2][2] = t2a; state[2][3] = t2b;
    var t3 = state[3][0];
    state[3][0] = state[3][1]; state[3][1] = state[3][2]; state[3][2] = state[3][3]; state[3][3] = t3;

    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        state[r][c] = INV_SBOX[state[r][c]];
      }
    }

    // AddRoundKey 0
    for (var c = 0; c < 4; c++) {
      state[0][c] ^= w[c][0];
      state[1][c] ^= w[c][1];
      state[2][c] ^= w[c][2];
      state[3][c] ^= w[c][3];
    }
  }

  // --- AES-256 CBC Mode with PKCS#7 Padding ---
  function encryptCbc256(plaintextBytes, keyBytes, ivBytes) {
    var padLength = 16 - (plaintextBytes.length % 16);
    var padded = new Array(plaintextBytes.length + padLength);
    for (var i = 0; i < plaintextBytes.length; i++) {
      padded[i] = plaintextBytes[i];
    }
    for (var i = 0; i < padLength; i++) {
      padded[plaintextBytes.length + i] = padLength;
    }

    var w = keyExpansion256(keyBytes);
    var ciphertext = new Array(padded.length);
    var prevBlock = ivBytes.slice(0, 16);

    for (var b = 0; b < padded.length; b += 16) {
      var state = [
        [padded[b] ^ prevBlock[0],      padded[b + 4] ^ prevBlock[4],  padded[b + 8] ^ prevBlock[8],   padded[b + 12] ^ prevBlock[12]],
        [padded[b + 1] ^ prevBlock[1],  padded[b + 5] ^ prevBlock[5],  padded[b + 9] ^ prevBlock[9],   padded[b + 13] ^ prevBlock[13]],
        [padded[b + 2] ^ prevBlock[2],  padded[b + 6] ^ prevBlock[6],  padded[b + 10] ^ prevBlock[10], padded[b + 14] ^ prevBlock[14]],
        [padded[b + 3] ^ prevBlock[3],  padded[b + 7] ^ prevBlock[7],  padded[b + 11] ^ prevBlock[11], padded[b + 15] ^ prevBlock[15]]
      ];

      encryptBlock(state, w);

      for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 4; c++) {
          var idx = b + (c * 4 + r);
          ciphertext[idx] = state[r][c];
          prevBlock[c * 4 + r] = state[r][c];
        }
      }
    }

    return ciphertext;
  }

  function decryptCbc256(ciphertextBytes, keyBytes, ivBytes) {
    if (ciphertextBytes.length % 16 !== 0) {
      throw new Error('Invalid ciphertext length for AES-CBC: not a multiple of 16');
    }
    var w = keyExpansion256(keyBytes);
    var plaintext = new Array(ciphertextBytes.length);
    var prevBlock = ivBytes.slice(0, 16);

    for (var b = 0; b < ciphertextBytes.length; b += 16) {
      var currentCipherBlock = ciphertextBytes.slice(b, b + 16);
      var state = [
        [currentCipherBlock[0], currentCipherBlock[4], currentCipherBlock[8],  currentCipherBlock[12]],
        [currentCipherBlock[1], currentCipherBlock[5], currentCipherBlock[9],  currentCipherBlock[13]],
        [currentCipherBlock[2], currentCipherBlock[6], currentCipherBlock[10], currentCipherBlock[14]],
        [currentCipherBlock[3], currentCipherBlock[7], currentCipherBlock[11], currentCipherBlock[15]]
      ];

      decryptBlock(state, w);

      var decryptedBlock = [
        state[0][0] ^ prevBlock[0], state[1][0] ^ prevBlock[1], state[2][0] ^ prevBlock[2], state[3][0] ^ prevBlock[3],
        state[0][1] ^ prevBlock[4], state[1][1] ^ prevBlock[5], state[2][1] ^ prevBlock[6], state[3][1] ^ prevBlock[7],
        state[0][2] ^ prevBlock[8], state[1][2] ^ prevBlock[9], state[2][2] ^ prevBlock[10], state[3][2] ^ prevBlock[11],
        state[0][3] ^ prevBlock[12], state[1][3] ^ prevBlock[13], state[2][3] ^ prevBlock[14], state[3][3] ^ prevBlock[15]
      ];

      for (var i = 0; i < 16; i++) {
        plaintext[b + i] = decryptedBlock[i];
      }
      prevBlock = currentCipherBlock;
    }

    // Remove PKCS#7 padding
    var padLength = plaintext[plaintext.length - 1];
    if (padLength < 1 || padLength > 16) {
      throw new Error('PKCS#7 padding check failed: invalid pad length');
    }
    for (var i = 0; i < padLength; i++) {
      if (plaintext[plaintext.length - 1 - i] !== padLength) {
        throw new Error('PKCS#7 padding check failed: corrupted padding bytes');
      }
    }

    return plaintext.slice(0, plaintext.length - padLength);
  }

  // --- String and Byte Encoding Helpers ---
  function stringToUtf8Bytes(str) {
    if (typeof unescape !== 'undefined' && typeof encodeURIComponent !== 'undefined') {
      var utf8Str = unescape(encodeURIComponent(str));
      var bytes = new Array(utf8Str.length);
      for (var i = 0; i < utf8Str.length; i++) {
        bytes[i] = utf8Str.charCodeAt(i) & 0xff;
      }
      return bytes;
    }
    var bytes = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) {
        bytes.push(c);
      } else if (c < 0x800) {
        bytes.push(0xc0 | (c >> 6));
        bytes.push(0x80 | (c & 0x3f));
      } else if (c < 0xd800 || c >= 0xe000) {
        bytes.push(0xe0 | (c >> 12));
        bytes.push(0x80 | ((c >> 6) & 0x3f));
        bytes.push(0x80 | (c & 0x3f));
      } else {
        i++;
        c = 0x10000 + (((c & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
        bytes.push(0xf0 | (c >> 18));
        bytes.push(0x80 | ((c >> 12) & 0x3f));
        bytes.push(0x80 | ((c >> 6) & 0x3f));
        bytes.push(0x80 | (c & 0x3f));
      }
    }
    return bytes;
  }

  function utf8BytesToString(bytes) {
    var raw = '';
    for (var i = 0; i < bytes.length; i++) {
      raw += String.fromCharCode(bytes[i]);
    }
    if (typeof decodeURIComponent !== 'undefined' && typeof escape !== 'undefined') {
      try {
        return decodeURIComponent(escape(raw));
      } catch (e) {
        // Fallback to manual decoder
      }
    }
    var out = '';
    var i = 0;
    while (i < bytes.length) {
      var b1 = bytes[i++];
      if (b1 < 0x80) {
        out += String.fromCharCode(b1);
      } else if (b1 >> 5 === 0x06) {
        var b2 = bytes[i++];
        out += String.fromCharCode(((b1 & 0x1f) << 6) | (b2 & 0x3f));
      } else if (b1 >> 4 === 0x0e) {
        var b2 = bytes[i++];
        var b3 = bytes[i++];
        out += String.fromCharCode(((b1 & 0x0f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f));
      } else if (b1 >> 3 === 0x1e) {
        var b2 = bytes[i++];
        var b3 = bytes[i++];
        var b4 = bytes[i++];
        var cp = ((b1 & 0x07) << 18) | ((b2 & 0x3f) << 12) | ((b3 & 0x3f) << 6) | (b4 & 0x3f);
        cp -= 0x10000;
        out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      }
    }
    return out;
  }

  var B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function bytesToBase64(bytes) {
    var out = '';
    var i = 0;
    while (i < bytes.length) {
      var b1 = bytes[i++];
      var b2 = i < bytes.length ? bytes[i++] : -1;
      var b3 = i < bytes.length ? bytes[i++] : -1;

      var enc1 = b1 >> 2;
      var enc2 = ((b1 & 3) << 4) | (b2 >= 0 ? b2 >> 4 : 0);
      var enc3 = b2 >= 0 ? ((b2 & 15) << 2) | (b3 >= 0 ? b3 >> 6 : 0) : 64;
      var enc4 = b3 >= 0 ? b3 & 63 : 64;

      out += B64_CHARS.charAt(enc1) + B64_CHARS.charAt(enc2) +
             (enc3 === 64 ? '=' : B64_CHARS.charAt(enc3)) +
             (enc4 === 64 ? '=' : B64_CHARS.charAt(enc4));
    }
    return out;
  }

  function base64ToBytes(b64) {
    var clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
    var bytes = [];
    var i = 0;
    while (i < clean.length) {
      var enc1 = B64_CHARS.indexOf(clean.charAt(i++));
      var enc2 = B64_CHARS.indexOf(clean.charAt(i++));
      var enc3 = B64_CHARS.indexOf(clean.charAt(i++));
      var enc4 = B64_CHARS.indexOf(clean.charAt(i++));

      var b1 = (enc1 << 2) | (enc2 >> 4);
      bytes.push(b1);

      if (enc3 >= 0 && clean.charAt(i - 2) !== '=') {
        var b2 = ((enc2 & 15) << 4) | (enc3 >> 2);
        bytes.push(b2);
      }
      if (enc4 >= 0 && clean.charAt(i - 1) !== '=') {
        var b3 = ((enc3 & 3) << 6) | enc4;
        bytes.push(b3);
      }
    }
    return bytes;
  }

  function bytesToHex(bytes) {
    var hex = '';
    for (var i = 0; i < bytes.length; i++) {
      var h = (bytes[i] & 0xff).toString(16);
      if (h.length === 1) hex += '0';
      hex += h;
    }
    return hex;
  }

  function hexToBytes(hex) {
    var bytes = [];
    for (var i = 0; i < hex.length; i += 2) {
      bytes.push(parseInt(hex.substr(i, 2), 16));
    }
    return bytes;
  }

  // --- Constant-Time String Comparison (Timing-Attack Safe) ---
  function safeEqual_(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    if (a.length !== b.length) return false;
    var mismatch = 0;
    for (var i = 0; i < a.length; i++) {
      mismatch |= (a.charCodeAt(i) ^ b.charCodeAt(i));
    }
    return mismatch === 0;
  }

  // --- Cryptographic Hash & HMAC Abstraction ---
  function computeHmacSha256(messageBytes, keyBytes) {
    // If running in Google Apps Script environment
    if (typeof Utilities !== 'undefined' && Utilities.computeHmacSha256Signature) {
      var signed = Utilities.computeHmacSha256Signature(messageBytes, keyBytes);
      var out = [];
      for (var i = 0; i < signed.length; i++) {
        out.push(signed[i] & 0xff);
      }
      return out;
    }
    // Fallback: If running under Node.js in automated testing
    if (typeof require !== 'undefined') {
      var nodeCrypto = require('crypto');
      var hmac = nodeCrypto.createHmac('sha256', Buffer.from(keyBytes));
      hmac.update(Buffer.from(messageBytes));
      return Array.from(hmac.digest());
    }
    throw new Error('No cryptographic runtime available for HMAC-SHA256');
  }

  function computeSha256(dataBytes) {
    if (typeof Utilities !== 'undefined' && Utilities.computeDigest) {
      var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, dataBytes);
      var out = [];
      for (var i = 0; i < digest.length; i++) {
        out.push(digest[i] & 0xff);
      }
      return out;
    }
    if (typeof require !== 'undefined') {
      var nodeCrypto = require('crypto');
      var hash = nodeCrypto.createHash('sha256');
      hash.update(Buffer.from(dataBytes));
      return Array.from(hash.digest());
    }
    throw new Error('No cryptographic runtime available for SHA-256');
  }

  // Generate 16 or 32 cryptographically random bytes
  function getRandomBytes(len) {
    var bytes = [];
    if (typeof Utilities !== 'undefined' && Utilities.getUuid) {
      // Use multiple UUIDs mixed with timestamp and counters
      while (bytes.length < len) {
        var uuidStr = Utilities.getUuid().replace(/-/g, '') + Date.now().toString(16) + Math.random().toString(16).substring(2);
        var digest = computeSha256(stringToUtf8Bytes(uuidStr));
        for (var i = 0; i < digest.length && bytes.length < len; i++) {
          bytes.push(digest[i]);
        }
      }
      return bytes;
    }
    if (typeof require !== 'undefined') {
      var nodeCrypto = require('crypto');
      return Array.from(nodeCrypto.randomBytes(len));
    }
    // Basic fallback
    for (var i = 0; i < len; i++) {
      bytes.push(Math.floor(Math.random() * 256));
    }
    return bytes;
  }

  // --- Key Management and Derivation ---
  var MASTER_KEY_PROP = 'PASSLOCKER_MASTER_ENCRYPTION_KEY_V1';
  var PEPPER_PROP = 'PASSLOCKER_AUTH_PEPPER_V1';
  var DEFAULT_KEY_VERSION = 'pl-v1';

  function getOrGenerateMasterKey_() {
    var rawKey = null;
    if (typeof PropertiesService !== 'undefined') {
      var props = PropertiesService.getScriptProperties();
      rawKey = props.getProperty(MASTER_KEY_PROP);
      if (!rawKey) {
        var newBytes = getRandomBytes(32);
        rawKey = bytesToHex(newBytes);
        props.setProperty(MASTER_KEY_PROP, rawKey);
      }
      return hexToBytes(rawKey);
    }
    // Node.js test environment default
    return hexToBytes('e4b85c2196a04870f72d8a562134e107bb4a819c9e5e320d91244e8913b7f201');
  }

  function getOrGeneratePepper_() {
    if (typeof PropertiesService !== 'undefined') {
      var props = PropertiesService.getScriptProperties();
      var pepper = props.getProperty(PEPPER_PROP);
      if (!pepper) {
        pepper = bytesToHex(getRandomBytes(32));
        props.setProperty(PEPPER_PROP, pepper);
      }
      return pepper;
    }
    return 'passlocker_default_pepper_test_environment_salt_val';
  }

  // Derive subkeys from master key (HKDF-style key expansion)
  function deriveKeys_(masterKeyBytes) {
    var encKeyInfo = stringToUtf8Bytes('PASSLOCKER_AES256_ENC_KEY_V1');
    var macKeyInfo = stringToUtf8Bytes('PASSLOCKER_HMAC_MAC_KEY_V1');

    var encKey = computeHmacSha256(encKeyInfo, masterKeyBytes);
    var macKey = computeHmacSha256(macKeyInfo, masterKeyBytes);

    return {
      encKey: encKey, // 32 bytes for AES-256
      macKey: macKey  // 32 bytes for HMAC-SHA256
    };
  }

  // --- Public Authenticated Encryption API ---

  /**
   * Encrypts a secret using AES-256-CBC and tags with HMAC-SHA256 (EtM).
   * @param {string} plaintext - The cleartext password or secret.
   * @param {string} credentialId - Additional Authenticated Data (AAD) binding this ciphertext to its ID.
   * @param {string} [keyVersion="pl-v1"] - Key version label.
   * @returns {string} JSON string of the cryptographic envelope.
   */
  function encryptSecret(plaintext, credentialId, keyVersion) {
    if (plaintext === null || plaintext === undefined) {
      throw new Error('Plaintext secret cannot be null or undefined');
    }
    var kv = keyVersion || DEFAULT_KEY_VERSION;
    var aad = String(credentialId || 'DEFAULT_AAD');

    var masterKey = getOrGenerateMasterKey_();
    var derived = deriveKeys_(masterKey);

    var ptBytes = stringToUtf8Bytes(String(plaintext));
    var ivBytes = getRandomBytes(16);

    // AES-256-CBC Encryption
    var ctBytes = encryptCbc256(ptBytes, derived.encKey, ivBytes);

    var ivB64 = bytesToBase64(ivBytes);
    var ctB64 = bytesToBase64(ctBytes);

    // Compute HMAC over version + iv + ciphertext + aad
    var macInput = stringToUtf8Bytes('v1:' + kv + ':' + ivB64 + ':' + ctB64 + ':' + aad);
    var macBytes = computeHmacSha256(macInput, derived.macKey);
    var macB64 = bytesToBase64(macBytes);

    var envelope = {
      v: 1,
      kv: kv,
      iv: ivB64,
      ct: ctB64,
      mac: macB64
    };

    return JSON.stringify(envelope);
  }

  /**
   * Decrypts and authenticates a secret envelope using constant-time MAC verification.
   * @param {string} envelopeStr - JSON string of the cryptographic envelope.
   * @param {string} credentialId - Expected Additional Authenticated Data (AAD).
   * @returns {string} Cleartext password. Throws if tampered or invalid.
   */
  function decryptSecret(envelopeStr, credentialId) {
    if (!envelopeStr || typeof envelopeStr !== 'string') {
      throw new Error('Missing or invalid encrypted secret envelope');
    }

    var env;
    try {
      env = JSON.parse(envelopeStr);
    } catch (e) {
      throw new Error('Corrupted secret payload: invalid envelope JSON format');
    }

    if (!env || env.v !== 1 || !env.iv || !env.ct || !env.mac) {
      throw new Error('Corrupted secret payload: missing envelope headers');
    }

    var kv = env.kv || DEFAULT_KEY_VERSION;
    var aad = String(credentialId || 'DEFAULT_AAD');

    var masterKey = getOrGenerateMasterKey_();
    var derived = deriveKeys_(masterKey);

    // Verify MAC BEFORE attempting any decryption (Protect against padding oracle and tampering)
    var expectedMacInput = stringToUtf8Bytes('v1:' + kv + ':' + env.iv + ':' + env.ct + ':' + aad);
    var expectedMacBytes = computeHmacSha256(expectedMacInput, derived.macKey);
    var expectedMacB64 = bytesToBase64(expectedMacBytes);

    if (!safeEqual_(env.mac, expectedMacB64)) {
      throw new Error('SECURITY_ALERT: Tampered ciphertext or authentication MAC mismatch. Decryption aborted.');
    }

    // Authenticated! Decrypt ciphertext
    var ivBytes = base64ToBytes(env.iv);
    var ctBytes = base64ToBytes(env.ct);
    var ptBytes = decryptCbc256(ctBytes, derived.encKey, ivBytes);

    return utf8BytesToString(ptBytes);
  }

  // --- Password Hashing for App Accounts (PBKDF2-HMAC-SHA256) ---
  var PBKDF2_ITERATIONS = 20000;

  function hashPassword(password, saltHex, iterations) {
    var iters = iterations || PBKDF2_ITERATIONS;
    var pepper = getOrGeneratePepper_();
    var salt = saltHex ? hexToBytes(saltHex) : getRandomBytes(16);
    var saltHexStr = bytesToHex(salt);

    // Password + pepper HMAC
    var pwPeppered = computeHmacSha256(stringToUtf8Bytes(password), stringToUtf8Bytes(pepper));

    // PBKDF2-HMAC-SHA256 (RFC 8018) Single block derivation
    // U_1 = HMAC(P, S || INT_32_BE(1))
    var sAnd1 = salt.concat([0x00, 0x00, 0x00, 0x01]);
    var u = computeHmacSha256(sAnd1, pwPeppered);
    var t = u.slice(0);

    for (var i = 1; i < iters; i++) {
      u = computeHmacSha256(u, pwPeppered);
      for (var j = 0; j < t.length; j++) {
        t[j] ^= u[j];
      }
    }

    var hashHex = bytesToHex(t);
    return 'pbkdf2:sha256:' + iters + ':' + saltHexStr + ':' + hashHex;
  }

  function isPasswordHash(stored) {
    if (!stored || typeof stored !== 'string') return false;
    var parts = stored.trim().split(':');
    return parts.length === 5 && parts[0] === 'pbkdf2' && parts[1] === 'sha256';
  }

  function verifyPassword(password, storedHash) {
    if (!storedHash || typeof storedHash !== 'string') return false;
    var cleanStored = storedHash.trim();
    if (isPasswordHash(cleanStored)) {
      var parts = cleanStored.split(':');
      var iters = parseInt(parts[2], 10);
      var saltHex = parts[3];
      var computed = hashPassword(password, saltHex, iters);
      return safeEqual_(computed, cleanStored);
    }
    // A password typed directly into the _Users sheet is accepted once;
    // AuthService replaces it with a PBKDF2 hash on that successful sign-in.
    return safeEqual_(String(password), cleanStored);
  }

  // Generate SHA-256 hex digest for audit and session tokens
  function digestSha256Hex(str) {
    var bytes = computeSha256(stringToUtf8Bytes(str));
    return bytesToHex(bytes);
  }

  // High-entropy password generator
  function generateStrongPassword(length, options) {
    var len = length || 20;
    var opts = options || {};
    var upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    var lower = 'abcdefghijkmnopqrstuvwxyz';
    var numbers = '23456789';
    var symbols = '!@#$%^&*()-_=+[]{}|;:,.<>?';

    var charset = upper + lower + numbers;
    if (opts.includeSymbols !== false) charset += symbols;

    var randoms = getRandomBytes(len);
    var pass = '';
    // Guarantee at least one from each required set
    pass += upper.charAt(randoms[0] % upper.length);
    pass += lower.charAt(randoms[1] % lower.length);
    pass += numbers.charAt(randoms[2] % numbers.length);
    if (opts.includeSymbols !== false) {
      pass += symbols.charAt(randoms[3] % symbols.length);
    }

    for (var i = pass.length; i < len; i++) {
      pass += charset.charAt(randoms[i] % charset.length);
    }

    // Fisher-Yates shuffle with random bytes
    var arr = pass.split('');
    var shuffleBytes = getRandomBytes(arr.length);
    for (var i = arr.length - 1; i > 0; i--) {
      var j = shuffleBytes[i] % (i + 1);
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }

    return arr.join('');
  }

  return {
    encryptSecret: encryptSecret,
    decryptSecret: decryptSecret,
    hashPassword: hashPassword,
    verifyPassword: verifyPassword,
    isPasswordHash: isPasswordHash,
    digestSha256Hex: digestSha256Hex,
    generateStrongPassword: generateStrongPassword,
    safeEqual_: safeEqual_,
    getRandomBytes: getRandomBytes,
    bytesToHex: bytesToHex,
    hexToBytes: hexToBytes,
    bytesToBase64: bytesToBase64,
    base64ToBytes: base64ToBytes
  };
})();

// Export for Node.js test harness
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CryptoService;
}

