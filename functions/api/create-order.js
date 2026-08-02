/**
 * Cloudflare Pages Function
 * POST /api/create-order
 *
 * Creates a Razorpay order server-side, using the SECRET key which
 * lives only in Cloudflare's environment variables — never in the
 * frontend JS. The frontend calls this, gets back an order id, and
 * hands that to Razorpay Checkout.
 *
 * Required environment variables (set in Cloudflare Pages dashboard
 * -> your project -> Settings -> Environment variables):
 *   RAZORPAY_KEY_ID      (same public key used in assets/js/checkout.js)
 *   RAZORPAY_KEY_SECRET  (secret key — NEVER put this in frontend code)
 *
 * Set separate values for "Production" and "Preview" environments so
 * you can keep test keys on preview deployments and live keys on
 * production.
 */

export async function onRequestPost(context) {
  try {
    const { amount, currency, receipt } = await context.request.json();

    // Basic server-side validation — never trust amounts from the client
    // blindly in a real production system; for a static-site + Functions
    // setup like this, at minimum sanity-check the shape and range here.
    if (typeof amount !== 'number' || amount <= 0) {
      return jsonResponse({ error: 'Invalid amount' }, 400);
    }

    const keyId = context.env.RAZORPAY_KEY_ID;
    const keySecret = context.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return jsonResponse({ error: 'Razorpay keys are not configured on the server' }, 500);
    }

    const auth = btoa(`${keyId}:${keySecret}`);

    const razorpayRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: Math.round(amount * 100),   // Razorpay expects paise, not rupees
        currency: currency || 'INR',
        receipt: receipt || `rcpt_${Date.now()}`,
        payment_capture: 1
      })
    });

    const data = await razorpayRes.json();

    if (!razorpayRes.ok) {
      return jsonResponse({ error: data.error?.description || 'Failed to create Razorpay order' }, 502);
    }

    return jsonResponse(data, 200);
  } catch (err) {
    return jsonResponse({ error: 'Server error while creating order' }, 500);
  }
}

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
