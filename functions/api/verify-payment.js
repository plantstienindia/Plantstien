/**
 * Cloudflare Pages Function
 * POST /api/verify-payment
 *
 * Verifies a Razorpay payment signature server-side. Razorpay's
 * Checkout handler on the frontend receives razorpay_order_id,
 * razorpay_payment_id, and razorpay_signature — but a signature can
 * only be trusted once it's been checked against your secret key,
 * which must never live in the browser. This function does that
 * check using the Web Crypto API (built into Cloudflare Workers).
 *
 * Required environment variable:
 *   RAZORPAY_KEY_SECRET
 *
 * Razorpay's documented verification rule:
 *   expected_signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret)
 *   valid if expected_signature === razorpay_signature
 */

export async function onRequestPost(context) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await context.request.json();

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return jsonResponse({ verified: false, error: 'Missing payment fields' }, 400);
    }

    const secret = context.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return jsonResponse({ verified: false, error: 'Razorpay secret not configured on the server' }, 500);
    }

    const payload = `${razorpay_order_id}|${razorpay_payment_id}`;
    const generatedSignature = await hmacSha256Hex(secret, payload);

    const verified = timingSafeEqual(generatedSignature, razorpay_signature);

    return jsonResponse({ verified }, 200);
  } catch (err) {
    return jsonResponse({ verified: false, error: 'Server error during verification' }, 500);
  }
}

// HMAC-SHA256 using the Web Crypto API available in the Workers runtime
// (no external libraries needed — keeps this function fast and lightweight).
async function hmacSha256Hex(secret, message) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(signatureBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

// Constant-time string comparison to avoid leaking timing information
// about how much of the signature matched.
function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
