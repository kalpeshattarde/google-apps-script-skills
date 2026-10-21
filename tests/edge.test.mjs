import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { handleRequest } from '../templates/edge/worker.js';

test('Edge Proxy: health check returns 200 JSON', async () => {
  const req = new Request('https://edge.example.com/health', { method: 'GET' });
  const res = await handleRequest(req, {});
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, 'healthy');
  assert.equal(data.service, 'gas-edge-webhook-proxy');
});

test('Edge Proxy: Slack url_verification fast-path', async () => {
  const payload = JSON.stringify({ type: 'url_verification', challenge: 'test_challenge_abc123' });
  const req = new Request('https://edge.example.com/?source=slack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload
  });
  const res = await handleRequest(req, {});
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.challenge, 'test_challenge_abc123');
});

test('Edge Proxy: Stripe HMAC verification and forwarding', async () => {
  const secret = 'whsec_test_secret_123';
  const body = JSON.stringify({ id: 'evt_101', type: 'payment_intent.succeeded' });
  const timestamp = Math.floor(Date.now() / 1000);
  const hmac = crypto.createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
  const signatureHeader = `t=${timestamp},v1=${hmac}`;

  let forwardedUrl = '';
  let forwardedHeaders = {};
  const mockFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    forwardedUrl = url;
    forwardedHeaders = opts.headers;
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  try {
    // 1. Valid Stripe signature
    const validReq = new Request('https://edge.example.com/?source=stripe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Stripe-Signature': signatureHeader
      },
      body: body
    });

    const env = {
      GAS_WEBAPP_URL: 'https://script.google.com/macros/s/AKfycbx_fake/exec',
      STRIPE_WEBHOOK_SECRET: secret,
      RELAY_SECRET: 'relay_pass_9988'
    };

    const res = await handleRequest(validReq, env);
    assert.equal(res.status, 200);
    assert.match(forwardedUrl, /verified=true/);
    assert.match(forwardedUrl, /relayKey=relay_pass_9988/);
    assert.equal(forwardedHeaders['X-Signature-Verified'], 'true');

    // 2. Tampered / invalid signature returns 401
    const invalidReq = new Request('https://edge.example.com/?source=stripe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Stripe-Signature': `t=${timestamp},v1=tampered_signature`
      },
      body: body
    });

    const failRes = await handleRequest(invalidReq, env);
    assert.equal(failRes.status, 401);
  } finally {
    globalThis.fetch = mockFetch;
  }
});

test('Edge Proxy: Shopify Base64 HMAC verification', async () => {
  const secret = 'shopify_shh_456';
  const body = JSON.stringify({ id: 987654321, total_price: '150.00' });
  const hmacBase64 = crypto.createHmac('sha256', secret).update(body).digest('base64');

  let forwardedUrl = '';
  const mockFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    forwardedUrl = url;
    return new Response('{}', { status: 200 });
  };

  try {
    const env = {
      GAS_WEBAPP_URL: 'https://script.google.com/macros/s/AKfycbx_fake/exec',
      SHOPIFY_WEBHOOK_SECRET: secret
    };

    const req = new Request('https://edge.example.com/?source=shopify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Hmac-Sha256': hmacBase64
      },
      body: body
    });

    const res = await handleRequest(req, env);
    assert.equal(res.status, 200);
    assert.match(forwardedUrl, /verified=true/);
  } finally {
    globalThis.fetch = mockFetch;
  }
});

