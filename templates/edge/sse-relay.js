/**
 * sse-relay.js — Zero-dependency Server-Sent Events (SSE) & Real-Time Relay for Google Apps Script.
 *
 * Runs on Cloudflare Workers, Vercel Edge, and Node.js Edge Runtimes.
 *
 * Why an SSE Relay is needed:
 *   Google Apps Script Web Apps run in 6-minute execution sandboxes and cannot maintain
 *   persistent open HTTP connections (WebSockets or long-lived SSE streams).
 *   This Edge Relay holds open SSE streams to connected browser tabs, allowing Google Apps Script
 *   to publish real-time notifications with sub-50ms latency using a simple HTTP POST.
 */

// In-memory channel registry of active streams
const channels = new Map();

function getChannel(name) {
  if (!channels.has(name)) {
    channels.set(name, new Set());
  }
  return channels.get(name);
}

/**
 * Handles incoming SSE subscriptions and publish dispatches.
 */
export async function handleSseRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const channelName = url.searchParams.get('channel') || 'default';

  // 1. Client Subscription: GET /subscribe?channel=...
  if (request.method === 'GET' && (path === '/subscribe' || path === '/events')) {
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    const encoder = new TextEncoder();

    const client = {
      id: crypto.randomUUID(),
      send: (text) => writer.write(encoder.encode(text)),
      close: () => writer.close()
    };

    const subscribers = getChannel(channelName);
    subscribers.add(client);

    // Initial connection event
    client.send(`: connected to channel ${channelName}\n\n`);

    // Clean up when client disconnects
    request.signal.addEventListener('abort', () => {
      subscribers.delete(client);
      try { client.close(); } catch (_) {}
    });

    return new Response(readable, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }

  // 2. Publish Event: POST /publish?channel=...
  if (request.method === 'POST' && path === '/publish') {
    // Secret authentication check
    const secretKey = (env && env.RELAY_SECRET) || '';
    const providedKey = request.headers.get('x-relay-secret') || url.searchParams.get('secret');

    if (secretKey && providedKey !== secretKey) {
      return new Response(JSON.stringify({ error: 'Unauthorized relay access' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const payloadText = await request.text();
    const eventName = url.searchParams.get('event') || 'message';
    const sseMessage = `event: ${eventName}\ndata: ${payloadText}\n\n`;

    const subscribers = getChannel(channelName);
    let delivered = 0;
    const deadClients = [];

    for (const client of subscribers) {
      try {
        client.send(sseMessage);
        delivered++;
      } catch (_) {
        deadClients.push(client);
      }
    }

    for (const dead of deadClients) {
      subscribers.delete(dead);
    }

    return new Response(JSON.stringify({ ok: true, channel: channelName, delivered: delivered }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }

  // 3. CORS Preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Relay-Secret'
      }
    });
  }

  return new Response(JSON.stringify({ service: 'gas-sse-relay', channelsActive: channels.size }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

/**
 * Drop-in client helper for frontend HTML pages.
 */
export const SseClientSnippet = `
function connectLiveSync(relayUrl, channel, onMessage) {
  if (!window.EventSource) return null;
  const es = new EventSource(relayUrl + '/subscribe?channel=' + encodeURIComponent(channel));
  es.onmessage = function(e) {
    try { onMessage(JSON.parse(e.data)); } catch(_) { onMessage(e.data); }
  };
  return es;
}
`;

export default {
  fetch: handleSseRequest
};

