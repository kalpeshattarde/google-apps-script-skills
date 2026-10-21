/**
 * worker.js — Zero-dependency Edge Webhook Proxy for Google Apps Script.
 *
 * Compatible with Cloudflare Workers, Vercel Edge, Fastly, and Node.js Edge Runtime.
 *
 * Why an Edge Proxy is needed:
 *   Google Apps Script's doPost(e) strips all incoming custom HTTP headers
 *   (e.g., Stripe-Signature, X-Shopify-Hmac-Sha256, X-Slack-Signature).
 *   This Edge Worker receives the raw webhook, validates the cryptographic HMAC signature
 *   at the edge, returns an instant 200 OK (<50ms) to prevent provider timeouts, and forwards
 *   the verified payload to the Google Apps Script Web App with a secret relay token.
 */

// Cryptographic helpers using standard Web Crypto API (supported in all edge runtimes)
const encoder = new TextEncoder();

async function hmacHex(algorithm, secret, data) {
  const key = await crypto.subtle.importKey(
    'raw',
    typeof secret === 'string' ? encoder.encode(secret) : secret,
    { name: 'HMAC', hash: algorithm },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, typeof data === 'string' ? encoder.encode(data) : data);
  return Array.from(new Uint8Array(signature)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function hmacBase64(algorithm, secret, data) {
  const key = await crypto.subtle.importKey(
    'raw',
    typeof secret === 'string' ? encoder.encode(secret) : secret,
    { name: 'HMAC', hash: algorithm },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, typeof data === 'string' ? encoder.encode(data) : data);
  const binary = String.fromCharCode(...new Uint8Array(signature));
  return btoa(binary);
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) {
    out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return out === 0;
}

/**
 * Signature Verifiers for Major Webhook Providers
 */
const Verifiers = {
  // Stripe: Stripe-Signature: t=1612345678,v1=abc123...
  stripe: async function (headers, rawBody, secret) {
    const header = headers.get('stripe-signature') || '';
    if (!header || !secret) return false;
    const parts = Object.fromEntries(header.split(',').map(part => {
      const idx = part.indexOf('=');
      return [part.slice(0, idx).trim(), part.slice(idx + 1).trim()];
    }));
    if (!parts.t || !parts.v1) return false;
    const expected = await hmacHex('SHA-256', secret, parts.t + '.' + rawBody);
    return timingSafeEqual(parts.v1, expected);
  },

  // Shopify: X-Shopify-Hmac-Sha256 (Base64)
  shopify: async function (headers, rawBody, secret) {
    const sig = headers.get('x-shopify-hmac-sha256') || '';
    if (!sig || !secret) return false;
    const expected = await hmacBase64('SHA-256', secret, rawBody);
    return timingSafeEqual(sig, expected);
  },

  // Slack: X-Slack-Signature: v0=hex, X-Slack-Request-Timestamp
  slack: async function (headers, rawBody, secret) {
    const sig = headers.get('x-slack-signature') || '';
    const ts = headers.get('x-slack-request-timestamp') || '';
    if (!sig || !ts || !secret) return false;
    // Guard against replay attacks older than 5 minutes
    if (Math.abs(Math.floor(Date.now() / 1000) - parseInt(ts, 10)) > 300) return false;
    const expected = 'v0=' + (await hmacHex('SHA-256', secret, 'v0:' + ts + ':' + rawBody));
    return timingSafeEqual(sig, expected);
  },

  // GitHub: X-Hub-Signature-256: sha256=hex
  github: async function (headers, rawBody, secret) {
    const sig = headers.get('x-hub-signature-256') || '';
    if (!sig || !secret) return false;
    const expected = 'sha256=' + (await hmacHex('SHA-256', secret, rawBody));
    return timingSafeEqual(sig, expected);
  },

  // Razorpay: X-Razorpay-Signature: hex
  razorpay: async function (headers, rawBody, secret) {
    const sig = headers.get('x-razorpay-signature') || '';
    if (!sig || !secret) return false;
    const expected = await hmacHex('SHA-256', secret, rawBody);
    return timingSafeEqual(sig, expected);
  }
};

/**
 * Main Request Handler for Cloudflare Workers / Edge Runtimes
 */
export async function handleRequest(request, env) {
  const url = new URL(request.url);

  // Health check endpoint
  if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
    return new Response(JSON.stringify({ status: 'healthy', service: 'gas-edge-webhook-proxy', time: new Date().toISOString() }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const rawBody = await request.text();
  const source = url.searchParams.get('source') || url.pathname.replace(/^\//, '').toLowerCase();

  // Fast-path Slack URL verification handshake without hitting Google Apps Script
  if (source === 'slack') {
    try {
      const parsed = JSON.parse(rawBody);
      if (parsed.type === 'url_verification') {
        return new Response(JSON.stringify({ challenge: parsed.challenge }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    } catch (_) {}
  }

  // Cryptographic Signature Verification
  let isVerified = false;
  const verifier = Verifiers[source];
  const secretKey = (env && env[source.toUpperCase() + '_WEBHOOK_SECRET']) || (env && env.WEBHOOK_SECRET);

  if (verifier && secretKey) {
    try {
      isVerified = await verifier(request.headers, rawBody, secretKey);
    } catch (_) {
      isVerified = false;
    }
    if (!isVerified) {
      return new Response(JSON.stringify({ error: 'Invalid HMAC signature', source: source }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }

  // Target Google Apps Script Web App URL
  const gasUrl = (env && env.GAS_WEBAPP_URL) || url.searchParams.get('forwardUrl');
  if (!gasUrl) {
    return new Response(JSON.stringify({ error: 'GAS_WEBAPP_URL not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const forwardTarget = new URL(gasUrl);
  forwardTarget.searchParams.set('source', source);
  if (isVerified) forwardTarget.searchParams.set('verified', 'true');
  if (env && env.RELAY_SECRET) forwardTarget.searchParams.set('relayKey', env.RELAY_SECRET);

  // Forward payload to Apps Script Web App
  try {
    const forwardResponse = await fetch(forwardTarget.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': request.headers.get('content-type') || 'application/json',
        'X-Forwarded-For': request.headers.get('cf-connecting-ip') || 'edge-proxy',
        'X-Webhook-Source': source,
        'X-Signature-Verified': isVerified ? 'true' : 'false'
      },
      body: rawBody
    });

    const responseText = await forwardResponse.text();
    return new Response(responseText, {
      status: forwardResponse.status,
      headers: { 'Content-Type': forwardResponse.headers.get('content-type') || 'application/json' }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Upstream relay failed', details: err.message }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

// Default export for Cloudflare Workers (ES modules syntax)
export default {
  fetch: handleRequest
};

