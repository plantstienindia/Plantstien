/* ===========================================================
   Plantstien — Cart Engine
   Handles: product catalog, localStorage cart, toasts,
   nav cart count, slide-out drawer, Add to Cart / Buy Now.
   Loaded on every page (index.html + checkout.html).
   =========================================================== */

(function () {
  'use strict';

  // ---- Product catalog (single source of truth for prices/images) ----
  // Keep prices in rupees (not paise) here; convert to paise only
  // right before sending to the Razorpay order-creation endpoint.
  const PRODUCTS = {
    'manure-1kg': {
      id: 'manure-1kg',
      name: 'Premium Organic Manure 1kg',
      meta: '1 KG · Chemical-free · All-purpose feed',
      price: 70,
      mrp: 120,
      image: 'data:image/webp;base64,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'
    },
    'manure-5kg': {
      id: 'manure-5kg',
      name: 'Premium Organic Manure 5kg',
      meta: '5 KG · Best for beds & larger gardens',
      price: 300,
      mrp: 500,
      image: 'data:image/webp;base64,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'
    }
  };

  const CART_KEY = 'plantstien_cart';
  const BUYNOW_KEY = 'plantstien_buynow';

  // ---- Storage helpers ----
  function getCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.warn('Cart read failed, resetting cart.', e);
      return [];
    }
  }

  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartCount();
  }

  function cartCount(cart) {
    return (cart || getCart()).reduce((sum, item) => sum + item.qty, 0);
  }

  function cartTotal(cart) {
    return (cart || getCart()).reduce((sum, item) => {
      const p = PRODUCTS[item.id];
      return sum + (p ? p.price * item.qty : 0);
    }, 0);
  }

  // ---- Public cart mutation API ----
  function addToCart(id, qty) {
    qty = Math.max(1, parseInt(qty, 10) || 1);
    const cart = getCart();
    const existing = cart.find(i => i.id === id);
    if (existing) {
      existing.qty += qty; // prevent duplicate line items — bump quantity instead
    } else {
      cart.push({ id, qty });
    }
    saveCart(cart);
    renderDrawer();
    showToast('Added to Cart Successfully');
  }

  function updateQty(id, delta) {
    const cart = getCart();
    const item = cart.find(i => i.id === id);
    if (!item) return;
    item.qty += delta;
    if (item.qty < 1) {
      return removeFromCart(id);
    }
    saveCart(cart);
    renderDrawer();
  }

  function removeFromCart(id) {
    let cart = getCart();
    cart = cart.filter(i => i.id !== id);
    saveCart(cart);
    renderDrawer();
  }

  function emptyCart() {
    saveCart([]);
    renderDrawer();
  }

  function buyNow(id, qty) {
    qty = Math.max(1, parseInt(qty, 10) || 1);
    sessionStorage.setItem(BUYNOW_KEY, JSON.stringify({ id, qty }));
    window.location.href = 'checkout.html?mode=buynow';
  }

  // ---- Nav cart count badge ----
  function updateCartCount() {
    const count = cartCount();
    document.querySelectorAll('.cart-count').forEach(el => {
      el.textContent = count;
      el.style.display = count > 0 ? 'flex' : 'none';
    });
  }

  // ---- Toast notification ----
  let toastTimer = null;
  function showToast(message) {
    let toast = document.getElementById('cartToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'cartToast';
      toast.className = 'cart-toast';
      document.body.appendChild(toast);
    }
    toast.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>
      <span>${message}</span>
    `;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2600);
  }

  // ---- Slide-out drawer ----
  function ensureDrawer() {
    if (document.getElementById('cartDrawer')) return;

    const overlay = document.createElement('div');
    overlay.className = 'cart-overlay';
    overlay.id = 'cartOverlay';
    overlay.addEventListener('click', closeDrawer);

    const drawer = document.createElement('aside');
    drawer.className = 'cart-drawer';
    drawer.id = 'cartDrawer';
    drawer.setAttribute('aria-hidden', 'true');
    drawer.innerHTML = `
      <div class="cart-drawer-head">
        <h3>Your Cart</h3>
        <button class="cart-drawer-close" id="cartDrawerClose" aria-label="Close cart">&times;</button>
      </div>
      <div class="cart-drawer-body" id="cartDrawerBody"></div>
      <div class="cart-drawer-foot" id="cartDrawerFoot"></div>
    `;

    document.body.appendChild(overlay);
    document.body.appendChild(drawer);
    document.getElementById('cartDrawerClose').addEventListener('click', closeDrawer);
  }

  function renderDrawer() {
    ensureDrawer();
    const cart = getCart();
    const body = document.getElementById('cartDrawerBody');
    const foot = document.getElementById('cartDrawerFoot');

    if (cart.length === 0) {
      body.innerHTML = `
        <div class="cart-empty">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
          <p>Your cart is empty.</p>
        </div>`;
      foot.innerHTML = `<a href="#shop" class="btn-continue" onclick="PlantstienCart.close()">Continue Shopping</a>`;
      return;
    }

    body.innerHTML = cart.map(item => {
      const p = PRODUCTS[item.id];
      if (!p) return '';
      return `
        <div class="cart-line" data-id="${p.id}">
          <img src="${p.image}" alt="${p.name}" class="cart-line-img">
          <div class="cart-line-info">
            <p class="cart-line-name">${p.name}</p>
            <p class="cart-line-price">₹${p.price}</p>
            <div class="cart-line-qty">
              <button aria-label="Decrease quantity" onclick="PlantstienCart.updateQty('${p.id}',-1)">−</button>
              <span>${item.qty}</span>
              <button aria-label="Increase quantity" onclick="PlantstienCart.updateQty('${p.id}',1)">+</button>
            </div>
          </div>
          <button class="cart-line-remove" aria-label="Remove item" onclick="PlantstienCart.remove('${p.id}')">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
          </button>
        </div>`;
    }).join('');

    const total = cartTotal(cart);
    foot.innerHTML = `
      <div class="cart-drawer-total">
        <span>Grand Total</span>
        <span>₹${total}</span>
      </div>
      <a href="checkout.html" class="submit-btn cart-checkout-btn">Proceed to Checkout</a>
      <div class="cart-drawer-links">
        <button class="btn-text" onclick="PlantstienCart.empty()">Empty Cart</button>
        <button class="btn-text" onclick="PlantstienCart.close()">Continue Shopping</button>
      </div>
    `;
  }

  function openDrawer() {
    ensureDrawer();
    renderDrawer();
    document.getElementById('cartDrawer').classList.add('is-open');
    document.getElementById('cartOverlay').classList.add('is-open');
    document.getElementById('cartDrawer').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeDrawer() {
    const drawer = document.getElementById('cartDrawer');
    const overlay = document.getElementById('cartOverlay');
    if (drawer) { drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); }
    if (overlay) overlay.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  // ---- Wire up existing product card buttons (Add to Cart / Buy Now) ----
  function wireProductCards() {
    document.querySelectorAll('.product-card[data-product-id]').forEach(card => {
      const id = card.getAttribute('data-product-id');
      const addBtn = card.querySelector('.add-cart');
      const buyBtn = card.querySelector('.buy-now');
      const qtyEl = card.querySelector('.qty-stepper span');

      if (addBtn) {
        addBtn.addEventListener('click', () => {
          const qty = qtyEl ? qtyEl.textContent : 1;
          addToCart(id, qty);
        });
      }
      if (buyBtn) {
        buyBtn.addEventListener('click', () => {
          const qty = qtyEl ? qtyEl.textContent : 1;
          buyNow(id, qty);
        });
      }
    });

    // Nav cart icon opens the drawer instead of navigating
    document.querySelectorAll('.icon-btn[aria-label="Cart"]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        openDrawer();
      });
      // add count badge element if not already present
      if (!link.querySelector('.cart-count')) {
        const badge = document.createElement('span');
        badge.className = 'cart-count';
        badge.textContent = '0';
        badge.style.display = 'none';
        link.appendChild(badge);
      }
    });
  }

  // ---- Expose a small public API used by inline onclick handlers ----
  window.PlantstienCart = {
    add: addToCart,
    buyNow: buyNow,
    updateQty: updateQty,
    remove: removeFromCart,
    empty: emptyCart,
    open: openDrawer,
    close: closeDrawer,
    getCart: getCart,
    getProducts: () => PRODUCTS,
    total: cartTotal,
    count: cartCount
  };

  document.addEventListener('DOMContentLoaded', () => {
    ensureDrawer();
    wireProductCards();
    updateCartCount();
  });
})();
