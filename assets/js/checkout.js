/* ===========================================================
   Plantstien — Checkout & Razorpay
   Reads either the cart (localStorage) or a single Buy Now
   item (sessionStorage) and renders the checkout page.
   Talks to two Cloudflare Pages Functions:
     POST /api/create-order    -> creates a Razorpay order (server-side, uses secret key)
     POST /api/verify-payment  -> verifies the payment signature (server-side)
   =========================================================== */

(function () {
  'use strict';

  // =========================================================
  // 1) REPLACE THIS with your Razorpay PUBLIC Key ID only.
  //    Test keys start with "rzp_test_", live keys with "rzp_live_".
  //    NEVER put your Key Secret here — it stays server-side
  //    as a Cloudflare Pages environment variable (see functions/api/).
  // =========================================================
  const RAZORPAY_KEY_ID = 'rzp_test_YOUR_KEY_ID';

  const BUYNOW_KEY = 'plantstien_buynow';
  const main = document.getElementById('checkoutMain');

  // ---- Determine what we're checking out ----
  function getCheckoutItems() {
    const params = new URLSearchParams(window.location.search);
    const products = window.PlantstienCart.getProducts();

    if (params.get('mode') === 'buynow') {
      const raw = sessionStorage.getItem(BUYNOW_KEY);
      if (!raw) return [];
      const item = JSON.parse(raw);
      return products[item.id] ? [{ id: item.id, qty: item.qty }] : [];
    }
    return window.PlantstienCart.getCart();
  }

  function isBuyNowMode() {
    return new URLSearchParams(window.location.search).get('mode') === 'buynow';
  }

  // ---- Render ----
  function renderCheckout() {
    const items = getCheckoutItems();
    const products = window.PlantstienCart.getProducts();

    if (items.length === 0) {
      main.innerHTML = `
        <div class="empty-cart-note">
          <p>Your cart is empty. <a href="index.html#shop">Browse products</a> to get started.</p>
        </div>`;
      return;
    }

    const subtotal = items.reduce((sum, item) => {
      const p = products[item.id];
      return sum + (p ? p.price * item.qty : 0);
    }, 0);
    const shipping = 0; // free shipping — adjust here if you introduce shipping fees
    const total = subtotal + shipping;

    const summaryLines = items.map(item => {
      const p = products[item.id];
      if (!p) return '';
      return `
        <div class="summary-line">
          <img src="${p.image}" alt="${p.name}">
          <div class="summary-line-info">
            <p>${p.name}</p>
            <p class="sl-qty">Qty ${item.qty} &times; ₹${p.price}</p>
          </div>
          <div class="summary-line-price">₹${p.price * item.qty}</div>
        </div>`;
    }).join('');

    main.innerHTML = `
      <div class="checkout-grid">
        <div>
          <div class="checkout-section">
            <h2>Shipping Details</h2>
            <form id="shippingForm" novalidate>
              <div class="form-row">
                <div class="form-field"><label for="fullName">Full Name *</label><input id="fullName" type="text" required></div>
                <div class="form-field"><label for="email">Email *</label><input id="email" type="email" required></div>
              </div>
              <div class="form-row">
                <div class="form-field"><label for="phone">Phone Number *</label><input id="phone" type="tel" pattern="^\\+?[0-9\\s\\-()]{7,20}$" required></div>
                <div class="form-field"><label for="postal">Postal Code *</label><input id="postal" type="text" required></div>
              </div>
              <div class="form-row" style="grid-template-columns:1fr;">
                <div class="form-field"><label for="address">Address *</label><input id="address" type="text" required></div>
              </div>
              <div class="form-row">
                <div class="form-field"><label for="city">City *</label><input id="city" type="text" required></div>
                <div class="form-field"><label for="state">State *</label><input id="state" type="text" required></div>
              </div>
              <div class="form-row" style="grid-template-columns:1fr;">
                <div class="form-field"><label for="country">Country *</label><input id="country" type="text" value="India" required></div>
              </div>
            </form>
          </div>
        </div>

        <div class="summary-card">
          <h3>Order Summary</h3>
          <div id="summaryLines">${summaryLines}</div>
          <div class="summary-totals">
            <div class="summary-totals-row"><span>Subtotal</span><span>₹${subtotal}</span></div>
            <div class="summary-totals-row"><span>Shipping</span><span>${shipping === 0 ? 'Free' : '₹' + shipping}</span></div>
            <div class="summary-totals-row grand"><span>Total</span><span>₹${total}</span></div>
          </div>
          <button class="pay-btn" id="payBtn" type="button">
            <span class="btn-spinner"></span>
            <span class="btn-label">Pay ₹${total} with Razorpay</span>
          </button>
          <div class="checkout-status" id="checkoutStatus" role="status" aria-live="polite"></div>
        </div>
      </div>
    `;

    document.getElementById('payBtn').addEventListener('click', () => startPayment(items, products, total));
  }

  // ---- Validate the shipping form; returns the data object or null ----
  function validateForm() {
    const form = document.getElementById('shippingForm');
    if (!form.checkValidity()) {
      form.reportValidity();
      return null;
    }
    return {
      fullName: document.getElementById('fullName').value.trim(),
      email: document.getElementById('email').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      address: document.getElementById('address').value.trim(),
      city: document.getElementById('city').value.trim(),
      state: document.getElementById('state').value.trim(),
      country: document.getElementById('country').value.trim(),
      postal: document.getElementById('postal').value.trim()
    };
  }

  function setStatus(message, type) {
    const status = document.getElementById('checkoutStatus');
    if (!status) return;
    status.textContent = message;
    status.className = 'checkout-status is-visible is-' + type;
  }

  function clearStatus() {
    const status = document.getElementById('checkoutStatus');
    if (status) { status.className = 'checkout-status'; status.textContent = ''; }
  }

  // ---- Payment flow ----
  async function startPayment(items, products, total) {
    const shipping = validateForm();
    if (!shipping) return;

    const btn = document.getElementById('payBtn');
    const btnLabel = btn.querySelector('.btn-label');
    clearStatus();
    btn.disabled = true;
    btn.classList.add('is-loading');
    const originalLabel = btnLabel.textContent;
    btnLabel.textContent = 'Preparing payment...';

    try {
      // 1) Ask our Cloudflare Pages Function to create a Razorpay order.
      //    The amount is sent in rupees; the function converts to paise
      //    and talks to Razorpay using the SECRET key (never exposed here).
      const orderRes = await fetch('/api/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: total,
          currency: 'INR',
          receipt: 'rcpt_' + Date.now()
        })
      });

      if (!orderRes.ok) throw new Error('Could not create order');
      const order = await orderRes.json();

      btn.classList.remove('is-loading');
      btnLabel.textContent = originalLabel;
      btn.disabled = false;

      // 2) Open Razorpay Checkout with the order id we just created.
      const rzp = new Razorpay({
        key: RAZORPAY_KEY_ID,
        amount: order.amount,       // in paise, as returned by Razorpay
        currency: order.currency,
        name: 'Plantstien',
        description: 'Premium Organic Manure — Order',
        order_id: order.id,
        prefill: {
          name: shipping.fullName,
          email: shipping.email,
          contact: shipping.phone
        },
        theme: { color: '#1F3027' },
        handler: function (response) {
          verifyPayment(response, items, products, total, shipping);
        },
        modal: {
          ondismiss: function () {
            setStatus('Payment cancelled. You can try again whenever you\u2019re ready.', 'error');
          }
        }
      });

      rzp.on('payment.failed', function (response) {
        setStatus('⚠️ Payment failed: ' + (response.error && response.error.description ? response.error.description : 'please try again.'), 'error');
      });

      rzp.open();
    } catch (err) {
      btn.disabled = false;
      btn.classList.remove('is-loading');
      btnLabel.textContent = originalLabel;
      setStatus('⚠️ Something went wrong while starting payment. Please check your connection and try again.', 'error');
    }
  }

  async function verifyPayment(response, items, products, total, shipping) {
    setStatus('Verifying your payment...', 'info');
    try {
      const verifyRes = await fetch('/api/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature
        })
      });
      const result = await verifyRes.json();

      if (result.verified) {
        // Clear the cart only for normal checkout — a Buy Now purchase
        // never touched the cart, so leave it untouched.
        if (!isBuyNowMode()) {
          window.PlantstienCart.empty();
        } else {
          sessionStorage.removeItem(BUYNOW_KEY);
        }
        renderConfirmation(response, items, products, total, shipping);
      } else {
        setStatus('⚠️ We could not verify this payment. If money was deducted, contact us with your payment ID: ' + response.razorpay_payment_id, 'error');
      }
    } catch (err) {
      setStatus('⚠️ Payment succeeded but verification failed due to a network error. Please contact us with payment ID: ' + response.razorpay_payment_id, 'error');
    }
  }

  function renderConfirmation(response, items, products, total, shipping) {
    const lines = items.map(item => {
      const p = products[item.id];
      return p ? `<div class="confirm-row"><span>${p.name} &times; ${item.qty}</span><span>₹${p.price * item.qty}</span></div>` : '';
    }).join('');

    main.innerHTML = `
      <div class="confirm-panel">
        <div class="confirm-check">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>
        </div>
        <h1>Thank you for your order.</h1>
        <p class="sub">A confirmation has been noted for ${shipping.fullName}. We'll be in touch at ${shipping.email} with shipping updates.</p>
        <div class="confirm-details">
          <div class="confirm-row"><span>Order Number</span><span>${response.razorpay_order_id}</span></div>
          <div class="confirm-row"><span>Customer Name</span><span>${shipping.fullName}</span></div>
          ${lines}
          <div class="confirm-row"><span>Amount Paid</span><span>₹${total}</span></div>
          <div class="confirm-row"><span>Payment Status</span><span>Paid</span></div>
          <div class="confirm-row"><span>Payment ID</span><span>${response.razorpay_payment_id}</span></div>
        </div>
        <a href="index.html" class="confirm-back">Back to Home</a>
      </div>
    `;
  }

  document.addEventListener('DOMContentLoaded', renderCheckout);
})();
