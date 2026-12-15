(() => {
  'use strict';

  const urlParams = new URLSearchParams(location.search);
  const tableNoParam = (urlParams.get('table') || '').trim();
  const couponParam = (urlParams.get('coupon') || '').trim().toUpperCase();

  const state = {
    settings: {
      restaurantName: 'Digital Menu',
      tagline: '',
      whatsappNumber: '',
      currency: '₹',
      deliveryFee: 0,
      freeDeliveryAbove: 0
    },
    menu: [],
    cart: {}, // { itemId: qty }
    tableNo: tableNoParam,
    liveTable: null,
    activeCategory: 'All',
    vegOnly: false,
    searchQuery: '',
    capturedLat: null,
    capturedLng: null,
    appliedCoupon: null,
    isFirstOrder: true,
    deliveredCoupons: [],
    isBulkOrder: false
  };

  // DOM refs
  const el = {
    restaurantName: document.getElementById('restaurantName'),
    restaurantTagline: document.getElementById('restaurantTagline'),
    restaurantHours: document.getElementById('restaurantHours'),
    restaurantAddress: document.getElementById('restaurantAddress'),
    searchInput: document.getElementById('searchInput'),
    vegToggleBtn: document.getElementById('vegToggleBtn'),
    categoryPills: document.getElementById('categoryPills'),
    menuContainer: document.getElementById('menuContainer'),
    cartBarWrap: document.getElementById('cartBarWrap'),
    cartBar: document.getElementById('cartBar'),
    cartCountLabel: document.getElementById('cartCountLabel'),
    cartTotalLabel: document.getElementById('cartTotalLabel'),
    checkoutModal: document.getElementById('checkoutModal'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    modalTitle: document.getElementById('modalTitle'),
    checkoutStep: document.getElementById('checkoutStep'),
    confirmationStep: document.getElementById('confirmationStep'),
    cartItemsList: document.getElementById('cartItemsList'),
    billSummary: document.getElementById('billSummary'),
    checkoutForm: document.getElementById('checkoutForm'),
    custName: document.getElementById('custName'),
    custPhone: document.getElementById('custPhone'),
    custAddress: document.getElementById('custAddress'),
    custLocationUrl: document.getElementById('custLocationUrl'),
    custNotes: document.getElementById('custNotes'),
    captureLocationBtn: document.getElementById('captureLocationBtn'),
    locationStatus: document.getElementById('locationStatus'),
    placeOrderBtn: document.getElementById('placeOrderBtn'),
    confirmedOrderId: document.getElementById('confirmedOrderId'),
    reopenWhatsappLink: document.getElementById('reopenWhatsappLink'),
    newOrderBtn: document.getElementById('newOrderBtn'),
    toast: document.getElementById('toast')
  };

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.toast.classList.remove('show'), 2500);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatMoney(amount) {
    return `${state.settings.currency}${Number(amount).toFixed(0)}`;
  }

  function cleanPhone(num) {
    return String(num || '').replace(/[^\d]/g, '');
  }

  function getCartItems() {
    const items = [];
    for (const [id, qty] of Object.entries(state.cart)) {
      if (qty > 0) {
        const item = state.menu.find((m) => m.id === id);
        if (item) items.push({ ...item, qty });
      }
    }
    return items;
  }

  function getBill() {
    const items = getCartItems();
    const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const totalQty = items.reduce((sum, i) => sum + i.qty, 0);
    // Customer always sees FREE delivery (distance-based rider payout is shown in Rider App)
    return { items, totalQty, subtotal, deliveryFee: 0, total: subtotal };
  }

  function loadSavedCustomer() {
    try {
      const saved = JSON.parse(localStorage.getItem('qr_menu_customer') || '{}');
      if (saved.name) el.custName.value = saved.name;
      if (saved.phone) el.custPhone.value = saved.phone;
      if (saved.address) el.custAddress.value = saved.address;
    } catch (_) {}
  }

  function saveCustomerLocally() {
    try {
      localStorage.setItem(
        'qr_menu_customer',
        JSON.stringify({
          name: el.custName.value.trim(),
          phone: el.custPhone.value.trim(),
          address: el.custAddress.value.trim()
        })
      );
    } catch (_) {}
  }

  function renderHeader() {
    document.title = `${state.settings.restaurantName} • Digital Menu`;
    el.restaurantName.textContent = state.settings.restaurantName;
    el.restaurantTagline.textContent = state.settings.tagline || '';
    el.restaurantHours.textContent = state.settings.openHours ? `🕒 ${state.settings.openHours}` : '';
    el.restaurantAddress.textContent = state.settings.restaurantAddress ? `📍 ${state.settings.restaurantAddress}` : '';

    const isOnline = state.settings.isOnline !== false;
    const statusPill = document.querySelector('.status-pill');
    const offlineBanner = document.getElementById('offlineBanner');
    const offlineText = document.getElementById('offlineBannerText');

    if (statusPill) {
      if (!isOnline) {
        statusPill.innerHTML = `<span class="status-dot" style="background:#ef4444;box-shadow:0 0 0 3px rgba(239,68,68,0.35);"></span> Currently Offline`;
      } else if (state.tableNo) {
        statusPill.innerHTML = `<span class="status-dot"></span> 🪑 Dine-In: Table ${escapeHtml(state.tableNo)}`;
      } else {
        statusPill.innerHTML = `<span class="status-dot"></span> Online • Open for Orders`;
      }
    }

    const controlsBar = document.querySelector('.controls-bar');
    if (controlsBar) {
      controlsBar.style.display = isOnline ? '' : 'none';
    }
    if (el.menuContainer) {
      el.menuContainer.style.display = isOnline ? '' : 'none';
      if (!isOnline) el.menuContainer.innerHTML = '';
    }

    if (offlineBanner) {
      offlineBanner.style.display = isOnline ? 'none' : 'block';
      if (offlineText) {
        offlineText.textContent = state.settings.openHours
          ? `We are currently closed and not accepting orders right now. Operating Hours: ${state.settings.openHours}. Please check back soon!`
          : `We are currently closed and not accepting orders right now. Please check back soon!`;
      }
    }
  }

  function getOrderedCategories(itemsList) {
    const rawCats = [...new Set((itemsList || state.menu).map((m) => m.category))];
    const savedOrder = Array.isArray(state.settings.categoryOrder) ? state.settings.categoryOrder : [];
    if (savedOrder.length === 0) return rawCats;
    const rank = new Map(savedOrder.map((c, idx) => [c, idx]));
    return rawCats.sort((a, b) => {
      const ra = rank.has(a) ? rank.get(a) : 9999;
      const rb = rank.has(b) ? rank.get(b) : 9999;
      return ra - rb;
    });
  }

  const TAB_SPECIAL = '⭐ Special Dishes';
  const TAB_BULK = '🎉 Bulk Order';

  function renderCategories() {
    const specialTabs = state.tableNo ? ['All', TAB_SPECIAL] : ['All', TAB_SPECIAL, TAB_BULK];
    const regularCats = getOrderedCategories(state.menu).filter(
      (c) => c.toLowerCase() !== 'special dishes' && c.toLowerCase() !== 'bulk order'
    );
    const cats = [...specialTabs, ...regularCats];
    el.categoryPills.innerHTML = cats
      .map((cat) => {
        const isAct = state.activeCategory === cat;
        let extraStyle = '';
        if (!isAct && cat === TAB_SPECIAL) {
          extraStyle = 'border-color:#d4a02a;background:#fffbeb;color:#92400e;font-weight:800;';
        } else if (!isAct && cat === TAB_BULK) {
          extraStyle = 'border-color:#a855f7;background:#faf5ff;color:#6b21a8;font-weight:800;';
        }
        return `
      <button type="button" class="cat-pill ${isAct ? 'active' : ''}" data-cat="${escapeHtml(cat)}" style="${extraStyle}">
        ${escapeHtml(cat)}
      </button>
    `;
      })
      .join('');

    el.categoryPills.querySelectorAll('.cat-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeCategory = btn.dataset.cat;
        if (state.activeCategory === TAB_BULK) {
          setBulkOrderMode(true);
        } else {
          setBulkOrderMode(false);
        }
        renderCategories();
        renderMenu();
      });
    });
  }

  function renderMenu() {
    if (state.settings.isOnline === false) {
      el.menuContainer.style.display = 'none';
      el.menuContainer.innerHTML = '';
      return;
    }
    el.menuContainer.style.display = '';
    const q = state.searchQuery.trim().toLowerCase();
    const isSpecialTab = state.activeCategory === TAB_SPECIAL;
    const isBulkTab = state.activeCategory === TAB_BULK;

    const filtered = state.menu.filter((item) => {
      const catLower = String(item.category || '').trim().toLowerCase();
      if (isSpecialTab) {
        if (catLower !== 'special dishes') return false;
      } else if (isBulkTab) {
        if (catLower !== 'bulk order') return false;
      } else if (state.activeCategory !== 'All') {
        if (item.category !== state.activeCategory) return false;
      } else {
        // Under "All", show regular menu dishes (keep Bulk Order & Special Dishes in their dedicated tabs unless searched)
        if (!q && (catLower === 'bulk order' || catLower === 'special dishes')) return false;
      }
      if (state.vegOnly && !item.isVeg) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) return false;
      return true;
    });

    if (filtered.length === 0) {
      if (isBulkTab) {
        el.menuContainer.innerHTML = `
          <div class="card" style="background:linear-gradient(135deg,#faf5ff,#f3e8ff);border:2px solid #a855f7;color:#581c87;margin-bottom:14px;padding:18px 16px;text-align:center;">
            <div style="font-size:2rem;margin-bottom:6px;">🎉</div>
            <div style="font-size:1.05rem;font-weight:900;margin-bottom:4px;">Bulk / Party Order Menu</div>
            <div style="font-size:0.84rem;line-height:1.45;">
              Bulk &amp; Party packages are being updated! For immediate Christmas / New Year party inquiries, WhatsApp us at <strong>+91 96027 55557</strong>.<br/>
              <em>(4+ Hours Advance • 80% Advance • 20% on Delivery • FREE Delivery)</em>
            </div>
          </div>`;
        return;
      }
      if (isSpecialTab) {
        el.menuContainer.innerHTML = `
          <div class="card" style="background:linear-gradient(135deg,#fffbeb,#fef3c7);border:2px solid #d4a02a;color:#78350f;margin-bottom:14px;padding:18px 16px;text-align:center;">
            <div style="font-size:2rem;margin-bottom:6px;">⭐</div>
            <div style="font-size:1.05rem;font-weight:900;margin-bottom:4px;">Chef's Special Dishes</div>
            <div style="font-size:0.84rem;">Special Dishes are being updated — check back shortly!</div>
          </div>`;
        return;
      }
      el.menuContainer.innerHTML = `
        <div style="text-align:center;padding:48px 16px;color:var(--text-muted);">
          <div style="font-size:2.2rem;margin-bottom:8px;">🍽️</div>
          <p>No dishes match your filter.</p>
        </div>`;
      return;
    }

    // Group by category in Owner's custom category order, then pair "(Half)" & "(Full)" variants into single clean cards
    const orderedCats = getOrderedCategories(filtered);
    const grouped = new Map(orderedCats.map((c) => [c, []]));
    for (const item of filtered) {
      if (!grouped.has(item.category)) grouped.set(item.category, []);
      grouped.get(item.category).push(item);
    }

    function buildDisplayEntries(items) {
      const entries = [];
      const byBase = new Map();
      for (const item of items) {
        const m = item.name.match(/^(.+?)\s*\((Half|Full)\)$/i);
        if (m) {
          const baseName = m[1].trim();
          const variantLabel = m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase();
          if (!byBase.has(baseName)) {
            const entry = {
              type: 'variants',
              baseName,
              isVeg: item.isVeg,
              emoji: item.emoji,
              imageUrl: item.imageUrl,
              bestseller: Boolean(item.bestseller),
              variants: []
            };
            byBase.set(baseName, entry);
            entries.push(entry);
          }
          const entry = byBase.get(baseName);
          if (item.bestseller) entry.bestseller = true;
          entry.variants.push({ label: variantLabel, item });
        } else {
          entries.push({ type: 'single', item });
        }
      }
      // Ensure Half comes before Full
      for (const e of entries) {
        if (e.type === 'variants') {
          e.variants.sort((a, b) => (a.label === 'Half' ? -1 : 1));
        }
      }
      return entries;
    }

    let html = '';
    if (isBulkTab) {
      html += `
        <div class="card" style="background:linear-gradient(135deg,#faf5ff,#f3e8ff);border:2px solid #a855f7;color:#581c87;margin-bottom:14px;padding:14px 16px;">
          <div style="font-size:1rem;font-weight:900;margin-bottom:4px;">🎉 Bulk / Party Pre-Booking (Christmas, New Year &amp; Events)</div>
          <div style="font-size:0.82rem;line-height:1.45;">
            Add dishes &amp; quantities below (use <strong>+5</strong> for fast bulk entry), then open Cart to choose your <strong>Required Delivery Date &amp; Time</strong>.<br/>
            • <strong>⏰ 4+ Hours Advance</strong> required &nbsp;•&nbsp; <strong>💳 80% Advance</strong> to confirm (20% on delivery) &nbsp;•&nbsp; <strong>🛵 FREE Delivery</strong>
          </div>
        </div>`;
    } else if (isSpecialTab) {
      html += `
        <div class="card" style="background:linear-gradient(135deg,#fffbeb,#fef3c7);border:2px solid #d4a02a;color:#78350f;margin-bottom:14px;padding:12px 16px;">
          <div style="font-size:0.96rem;font-weight:900;">⭐ Chef's Royal Special Dishes &amp; Bestsellers</div>
          <div style="font-size:0.8rem;margin-top:2px;">Our most-loved Veg &amp; Non-Veg signature dishes at THE MARWAR RASOI!</div>
        </div>`;
    }

    for (const [cat, items] of grouped.entries()) {
      const entries = buildDisplayEntries(items);
      html += `
        <h2 class="category-heading">
          ${escapeHtml(cat)} <span class="category-count">${entries.length}</span>
        </h2>
        <div class="menu-grid">
          ${entries.map((entry) => (entry.type === 'variants' ? renderVariantCard(entry) : renderMenuCard(entry.item))).join('')}
        </div>
      `;
    }
    el.menuContainer.innerHTML = html;

    // Bind add / qty buttons
    el.menuContainer.querySelectorAll('[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => updateQty(btn.dataset.add, 1));
    });
    el.menuContainer.querySelectorAll('[data-add5]').forEach((btn) => {
      btn.addEventListener('click', () => updateQty(btn.dataset.add5, 5));
    });
    el.menuContainer.querySelectorAll('[data-dec]').forEach((btn) => {
      btn.addEventListener('click', () => updateQty(btn.dataset.dec, -1));
    });
  }

  function isTableLockedByWaiter() {
    return Boolean(
      state.tableNo &&
        state.liveTable &&
        (state.liveTable.status === 'occupied' || (state.liveTable.items && state.liveTable.items.length > 0))
    );
  }

  function renderActionControl(item, compact = false) {
    if (state.settings.isOnline === false) {
      return `<span style="font-size:0.76rem;color:var(--text-muted);font-weight:700;">Offline</span>`;
    }
    if (isTableLockedByWaiter()) {
      return `<span style="font-size:0.74rem;color:#c2410c;font-weight:700;">Ask Waiter</span>`;
    }
    const qty = state.cart[item.id] || 0;
    if (!item.available) {
      return `<span style="font-size:0.76rem;color:var(--nonveg);font-weight:700;">Sold Out</span>`;
    }
    const bulkPlus5 =
      state.activeCategory === TAB_BULK
        ? `<button type="button" data-add5="${escapeHtml(item.id)}" style="background:#7e22ce;color:#fff;border:none;border-radius:7px;padding:4px 7px;font-size:0.72rem;font-weight:800;cursor:pointer;margin-left:4px;">+5</button>`
        : '';
    if (qty === 0) {
      return `<div style="display:inline-flex;align-items:center;"><button type="button" class="btn-add ${compact ? 'btn-add-sm' : ''}" data-add="${escapeHtml(item.id)}">+ ADD</button>${bulkPlus5}</div>`;
    }
    return `
      <div style="display:inline-flex;align-items:center;">
        <div class="qty-stepper ${compact ? 'qty-stepper-sm' : ''}">
          <button type="button" data-dec="${escapeHtml(item.id)}">−</button>
          <span>${qty}</span>
          <button type="button" data-add="${escapeHtml(item.id)}">+</button>
        </div>
        ${bulkPlus5}
      </div>`;
  }

  function renderVariantCard(entry) {
    const thumbContent = entry.imageUrl
      ? `<img src="${escapeHtml(entry.imageUrl)}" alt="${escapeHtml(entry.baseName)}" loading="lazy" />`
      : `<span>${escapeHtml(entry.emoji || '🍽️')}</span>`;

    const rowsHtml = entry.variants
      .map(
        ({ label, item }) => `
      <div class="variant-row">
        <div class="variant-meta">
          <span class="variant-pill">${escapeHtml(label)}</span>
          <span class="variant-price">${formatMoney(item.price)}</span>
        </div>
        ${renderActionControl(item, true)}
      </div>`
      )
      .join('');

    return `
      <article class="menu-card menu-card-variant">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:10px;">
          <div style="flex:1;min-width:0;">
            <div class="diet-row">
              <span class="diet-icon ${entry.isVeg ? '' : 'nonveg'}" title="${entry.isVeg ? 'Veg' : 'Non-Veg'}"></span>
              ${entry.bestseller ? '<span class="badge-best">★ Bestseller</span>' : ''}
            </div>
            <h3>${escapeHtml(entry.baseName)}</h3>
          </div>
          <div class="food-thumb food-thumb-sm">${thumbContent}</div>
        </div>
        <div class="variant-list">
          ${rowsHtml}
        </div>
      </article>
    `;
  }

  function renderMenuCard(item) {
    const thumbContent = item.imageUrl
      ? `<img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.name)}" loading="lazy" />`
      : `<span>${escapeHtml(item.emoji || '🍽️')}</span>`;

    return `
      <article class="menu-card ${item.available ? '' : 'sold-out'}">
        <div class="menu-card-info">
          <div class="diet-row">
            <span class="diet-icon ${item.isVeg ? '' : 'nonveg'}" title="${item.isVeg ? 'Veg' : 'Non-Veg'}"></span>
            ${item.bestseller ? '<span class="badge-best">★ Bestseller</span>' : ''}
          </div>
          <h3>${escapeHtml(item.name)}</h3>
          <p class="menu-desc">${escapeHtml(item.description)}</p>
          <div class="menu-price">${formatMoney(item.price)}</div>
        </div>
        <div class="menu-card-media">
          <div class="food-thumb">${thumbContent}</div>
          ${renderActionControl(item, false)}
        </div>
      </article>
    `;
  }

  function updateQty(itemId, delta) {
    const next = (state.cart[itemId] || 0) + delta;
    if (next <= 0) delete state.cart[itemId];
    else state.cart[itemId] = next;
    renderMenu();
    renderCartBar();
    if (el.checkoutModal.classList.contains('open')) {
      renderCheckoutCart();
    }
  }

  function renderCartBar() {
    const bill = getBill();
    if (bill.totalQty > 0 && state.settings.isOnline !== false && !isTableLockedByWaiter()) {
      el.cartBarWrap.classList.add('visible');
      el.cartCountLabel.textContent = `${bill.totalQty} ${bill.totalQty === 1 ? 'item' : 'items'} added`;
      el.cartTotalLabel.textContent = formatMoney(bill.total);
    } else {
      el.cartBarWrap.classList.remove('visible');
    }
  }

  function renderCheckoutCart() {
    const bill = getBill();
    if (bill.items.length === 0) {
      closeModal();
      return;
    }

    el.cartItemsList.innerHTML = bill.items
      .map(
        (item) => `
      <div class="cart-item-row">
        <div>
          <div class="cart-item-name">${escapeHtml(item.name)}</div>
          <div class="cart-item-sub">${formatMoney(item.price)} × ${item.qty} = <strong>${formatMoney(item.price * item.qty)}</strong></div>
        </div>
        <div class="qty-stepper">
          <button type="button" data-mdec="${escapeHtml(item.id)}">−</button>
          <span>${item.qty}</span>
          <button type="button" data-madd="${escapeHtml(item.id)}">+</button>
          ${state.isBulkOrder ? `<button type="button" data-madd5="${escapeHtml(item.id)}" style="background:#7e22ce;color:#fff;font-size:0.74rem;padding:0 7px;margin-left:4px;border-radius:6px;">+5</button>` : ''}
        </div>
      </div>
    `
      )
      .join('');

    el.cartItemsList.querySelectorAll('[data-madd]').forEach((b) =>
      b.addEventListener('click', () => updateQty(b.dataset.madd, 1))
    );
    el.cartItemsList.querySelectorAll('[data-madd5]').forEach((b) =>
      b.addEventListener('click', () => updateQty(b.dataset.madd5, 5))
    );
    el.cartItemsList.querySelectorAll('[data-mdec]').forEach((b) =>
      b.addEventListener('click', () => updateQty(b.dataset.mdec, -1))
    );

    const freeAbove = Number(state.settings.freeDeliveryAbove || 0);
    const feeLabel =
      bill.deliveryFee === 0
        ? '<span style="color:var(--veg);font-weight:700;">FREE</span>'
        : formatMoney(bill.deliveryFee);

    const couponBox = document.getElementById('couponApplyBox');
    if (couponBox) {
      couponBox.style.display = state.tableNo || state.staticMode ? 'none' : 'block';
    }
    const couponInput = document.getElementById('couponCodeInput');
    if (couponInput && couponParam && !couponInput.value && !state.appliedCoupon) {
      couponInput.value = couponParam;
    }

    let discount = 0;
    let discountLabel = '';
    if (!state.tableNo && state.appliedCoupon) {
      discount = Number(state.appliedCoupon.discount || 0);
      discountLabel = `🎁 Coupon (${escapeHtml(state.appliedCoupon.code)} • excl. Mutton)`;
    } else if (!state.tableNo && !state.staticMode && state.isFirstOrder) {
      // Automatic 25% OFF for every 1st-time customer (excl. Mutton items)
      let eligibleSub = 0;
      bill.items.forEach((i) => {
        const nm = String(i.name || '').toLowerCase();
        const ct = String(i.category || '').toLowerCase();
        if (!nm.includes('mutton') && !ct.includes('mutton')) {
          eligibleSub += Number(i.price || 0) * Number(i.qty || 0);
        }
      });
      if (eligibleSub > 0) {
        discount = Math.round(eligibleSub * 0.25);
        discountLabel = `🎉 1st Order Welcome Offer (25% OFF • excl. Mutton)`;
      }
    }
    const grandTotal = Math.max(0, bill.subtotal + bill.deliveryFee - discount);
    const bulkToggleBox = document.getElementById('bulkModeToggleBox');
    const bulkScheduleBox = document.getElementById('bulkScheduleBox');
    if (bulkToggleBox) bulkToggleBox.style.display = state.tableNo ? 'none' : 'grid';
    if (bulkScheduleBox) bulkScheduleBox.style.display = !state.tableNo && state.isBulkOrder ? 'block' : 'none';

    const advAmt = state.isBulkOrder ? Math.ceil(grandTotal * 0.8) : grandTotal;
    const balAmt = state.isBulkOrder ? Math.max(0, grandTotal - advAmt) : 0;

    el.billSummary.innerHTML = `
      <div class="bill-row"><span>Item Subtotal</span><span>${formatMoney(bill.subtotal)}</span></div>
      <div class="bill-row">
        <span>Delivery Charge</span>
        <span>${feeLabel}</span>
      </div>
      ${
        discount > 0
          ? `<div class="bill-row" style="color:#15803d;font-weight:700;">
              <span>${discountLabel}</span>
              <span>−${formatMoney(discount)}</span>
            </div>`
          : ''
      }
      <div class="bill-row total"><span>Grand Total</span><span>${formatMoney(grandTotal)}</span></div>
      ${
        state.isBulkOrder
          ? `<div class="bill-row" style="color:#6b21a8;font-weight:900;background:#faf5ff;padding:8px 10px;border-radius:8px;margin-top:6px;">
              <span>💳 80% Advance Payable Now</span>
              <span>${formatMoney(advAmt)}</span>
            </div>
            <div class="bill-row" style="color:var(--text-muted);font-size:0.84rem;padding:4px 10px 0;">
              <span>💵 20% Balance on Delivery</span>
              <span>${formatMoney(balAmt)}</span>
            </div>`
          : ''
      }
    `;
  }

  function formatLocalDatetimeInput(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function setBulkOrderMode(enabled) {
    state.isBulkOrder = Boolean(enabled);
    const regBtn = document.getElementById('modeRegularBtn');
    const bulkBtn = document.getElementById('modeBulkBtn');
    const dtInp = document.getElementById('bulkDeliveryTime');
    if (regBtn && bulkBtn) {
      regBtn.className = state.isBulkOrder ? 'btn-secondary' : 'btn-primary';
      bulkBtn.className = state.isBulkOrder ? 'btn-primary' : 'btn-secondary';
    }
    if (dtInp) {
      const minDate = new Date(Date.now() + 4 * 60 * 60 * 1000 + 5 * 60 * 1000);
      dtInp.min = formatLocalDatetimeInput(new Date(Date.now() + 4 * 60 * 60 * 1000));
      if (state.isBulkOrder && !dtInp.value) {
        dtInp.value = formatLocalDatetimeInput(minDate);
      }
    }
    if (el.placeOrderBtn) {
      el.placeOrderBtn.textContent = state.isBulkOrder
        ? '🎉 Confirm Bulk Booking (80% Advance)'
        : '💬 Place Order via WhatsApp';
    }
    renderCheckoutCart();
  }

  document.getElementById('modeRegularBtn')?.addEventListener('click', () => setBulkOrderMode(false));
  document.getElementById('modeBulkBtn')?.addEventListener('click', () => setBulkOrderMode(true));

  function renderCustomerRewardBar() {
    const bar = document.getElementById('customerRewardBar');
    if (!bar) return;
    if (state.tableNo || state.staticMode || state.settings.isOnline === false) {
      bar.style.display = 'none';
      return;
    }
    if (state.deliveredCoupons && state.deliveredCoupons.length > 0) {
      const c = state.deliveredCoupons[0];
      const url = `./scratch.html?code=${encodeURIComponent(c.code)}`;
      bar.style.display = 'block';
      bar.innerHTML = `
        <div class="card" style="background:linear-gradient(135deg,#24160c,#3b2210);border:2px solid #f5b041;color:#fff;margin-bottom:0;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="font-size:0.86rem;font-weight:900;color:#fde68a;">🎁 Your Scratch Card Coupon is Ready! (${escapeHtml(c.code)})</div>
            <div style="font-size:0.76rem;color:#e7d5bc;margin-top:2px;">Unlocked from your delivered order • Valid on ₹${c.minOrder || 499}+ (excl. Mutton)</div>
          </div>
          <a href="${url}" class="btn-primary" style="background:linear-gradient(135deg,#f5b041,#d4891a);color:#1a120b;font-weight:900;padding:8px 14px;font-size:0.82rem;">
            ${c.scratched ? '🎟️ View / Apply Coupon →' : '✨ Scratch Now →'}
          </a>
        </div>`;
      return;
    }
    if (state.isFirstOrder) {
      bar.style.display = 'block';
      bar.innerHTML = `
        <div class="card" style="background:#f0fdf4;border:1.5px solid #4ade80;color:#166534;margin-bottom:0;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div style="font-size:0.84rem;font-weight:800;">
            🎉 <strong>1st Order Welcome Offer:</strong> Get <strong>25% OFF</strong> automatically at checkout + <strong>FREE Delivery!</strong>
            <span style="font-weight:500;font-size:0.76rem;">(Excl. Mutton items • Unlock Scratch Card after delivery)</span>
          </div>
        </div>`;
      return;
    }
    bar.style.display = 'none';
  }

  let offerCheckTimer = null;
  async function refreshCustomerOfferStatus(rawPhone) {
    if (state.tableNo || state.staticMode) return;
    const digits = cleanPhone(rawPhone);
    if (digits.length < 10) {
      state.isFirstOrder = true;
      state.deliveredCoupons = [];
      renderCustomerRewardBar();
      return;
    }
    try {
      const r = await fetch(`/api/customers/offer-status?phone=${encodeURIComponent(digits)}&_t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      state.isFirstOrder = Boolean(d.isFirstOrder);
      state.deliveredCoupons = Array.isArray(d.activeCoupons) ? d.activeCoupons : [];
      renderCustomerRewardBar();
      if (el.checkoutModal.classList.contains('open')) {
        renderCheckoutCart();
      }
    } catch (_) {}
  }

  el.custPhone?.addEventListener('input', () => {
    clearTimeout(offerCheckTimer);
    offerCheckTimer = setTimeout(() => refreshCustomerOfferStatus(el.custPhone.value), 350);
  });

  document.getElementById('applyCouponBtn')?.addEventListener('click', async () => {
    const inp = document.getElementById('couponCodeInput');
    const msgEl = document.getElementById('couponStatusMsg');
    const rmBtn = document.getElementById('removeCouponBtn');
    const code = (inp?.value || '').trim().toUpperCase();
    if (!code) {
      if (msgEl) msgEl.innerHTML = '<span style="color:#dc2626;">Please enter a coupon code.</span>';
      return;
    }
    const bill = getBill();
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          items: bill.items.map((i) => ({ id: i.id, name: i.name, category: i.category, price: i.price, qty: i.qty })),
          customerPhone: el.custPhone?.value?.trim() || ''
        })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Invalid coupon');
      state.appliedCoupon = {
        code: data.coupon.code,
        title: data.coupon.title,
        discount: Number(data.discount || 0),
        note: data.note || ''
      };
      if (msgEl) {
        msgEl.innerHTML = `<span style="color:#15803d;font-weight:700;">✅ ${escapeHtml(data.coupon.title)} applied (−${formatMoney(data.discount)})! ${escapeHtml(data.note || '')}</span>`;
      }
      if (rmBtn) rmBtn.style.display = 'inline-block';
      renderCheckoutCart();
      renderCartBar();
      showToast(`Coupon ${code} applied!`);
    } catch (err) {
      state.appliedCoupon = null;
      if (msgEl) msgEl.innerHTML = `<span style="color:#dc2626;font-weight:700;">❌ ${escapeHtml(err.message)}</span>`;
      if (rmBtn) rmBtn.style.display = 'none';
      renderCheckoutCart();
    }
  });

  document.getElementById('removeCouponBtn')?.addEventListener('click', () => {
    state.appliedCoupon = null;
    const inp = document.getElementById('couponCodeInput');
    const msgEl = document.getElementById('couponStatusMsg');
    const rmBtn = document.getElementById('removeCouponBtn');
    if (inp) inp.value = '';
    if (msgEl) msgEl.textContent = '';
    if (rmBtn) rmBtn.style.display = 'none';
    renderCheckoutCart();
    renderCartBar();
  });

  function openModal() {
    el.modalTitle.textContent = 'Review Order & Send on WhatsApp';
    el.checkoutStep.style.display = 'block';
    el.confirmationStep.style.display = 'none';
    renderCheckoutCart();
    el.checkoutModal.classList.add('open');
  }

  function closeModal() {
    el.checkoutModal.classList.remove('open');
  }

  function buildWhatsAppMessage(order) {
    const lines = [
      `🍽️ *NEW ORDER — ${state.settings.restaurantName}*`,
      `🆔 *Order ID:* ${order.id}`,
      `🕒 *Time:* ${new Date(order.createdAt).toLocaleString()}`,
      ``,
      `📋 *ORDER ITEMS:*`
    ];

    order.items.forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item.name} × ${item.qty} — ${formatMoney(item.price * item.qty)}`);
    });

    lines.push(``);
    lines.push(`Subtotal: ${formatMoney(order.subtotal)}`);
    lines.push(`Delivery: ${order.deliveryFee === 0 ? 'FREE' : formatMoney(order.deliveryFee)}`);
    if (order.discount > 0 && order.appliedCoupon) {
      lines.push(`🎁 Discount (${order.appliedCoupon.code}): −${formatMoney(order.discount)}`);
    }
    lines.push(`💰 *GRAND TOTAL: ${formatMoney(order.total)}*`);
    if (order.isBulkOrder) {
      lines.unshift(`🎉 *BULK / PARTY PRE-BOOKING*`);
      if (order.scheduledDeliveryAt) {
        lines.push(`📅 *Required Delivery Time:* ${new Date(order.scheduledDeliveryAt).toLocaleString('en-IN')}`);
      }
      lines.push(`💳 *80% Advance Payable Now:* ${formatMoney(order.advanceAmount)}`);
      lines.push(`💵 *20% Balance on Delivery:* ${formatMoney(order.balanceAmount)}`);
    }
    lines.push(``);
    lines.push(`👤 *CUSTOMER DETAILS:*`);
    lines.push(`• *Name:* ${order.customer.name}`);
    lines.push(`• *Contact No:* ${order.customer.phone}`);
    lines.push(`• *Address:* ${order.customer.address}`);
    if (order.customer.locationUrl) {
      lines.push(`• *Live Location:* ${order.customer.locationUrl}`);
    } else {
      lines.push(`• *Live Location:* (Customer can attach WhatsApp location pin)`);
    }
    if (order.customer.notes) {
      lines.push(`• *Notes:* ${order.customer.notes}`);
    }
    lines.push(``);
    lines.push(`✅ Please share your *Payment QR Code* here to confirm my order.`);

    return lines.join('\n');
  }

  function calcDistanceKm(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function getDeliveryRadiusCheck(lat, lng) {
    const radiusKm = Number(state.settings.deliveryRadiusKm || 0);
    const restLat = Number(state.settings.restaurantLat);
    const restLng = Number(state.settings.restaurantLng);
    if (!Number.isFinite(restLat) || !Number.isFinite(restLng) || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      return { checked: false, allowed: true, distanceKm: null, radiusKm };
    }
    const distanceKm = Number(calcDistanceKm(restLat, restLng, lat, lng).toFixed(2));
    return {
      checked: true,
      allowed: radiusKm <= 0 || distanceKm <= radiusKm,
      distanceKm,
      radiusKm
    };
  }

  // Geolocation capture
  el.captureLocationBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      el.locationStatus.textContent = 'Geolocation is not supported on this browser. Please paste your Google Maps link below.';
      return;
    }
    el.captureLocationBtn.disabled = true;
    el.captureLocationBtn.textContent = '📡 Detecting your GPS location...';
    el.locationStatus.textContent = 'Please allow location permission when prompted...';

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        state.capturedLat = Number(lat);
        state.capturedLng = Number(lng);
        const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
        el.custLocationUrl.value = mapsUrl;
        const radCheck = getDeliveryRadiusCheck(state.capturedLat, state.capturedLng);
        if (radCheck.checked && !radCheck.allowed) {
          el.locationStatus.innerHTML = `<span style="color:#dc2626;font-weight:700;">❌ Sorry! You are ${radCheck.distanceKm.toFixed(1)} km away. We currently deliver within ${radCheck.radiusKm} km.</span>`;
          showToast(`Outside ${radCheck.radiusKm} km delivery radius`);
        } else if (radCheck.checked && radCheck.radiusKm > 0) {
          el.locationStatus.innerHTML = `<span style="color:#15803d;font-weight:700;">✅ Location captured (${radCheck.distanceKm.toFixed(1)} km away — within ${radCheck.radiusKm} km delivery zone)!</span> <a href="${mapsUrl}" target="_blank" rel="noopener">Preview</a>`;
          showToast('Live location attached!');
        } else {
          el.locationStatus.innerHTML = `✅ Location captured! <a href="${mapsUrl}" target="_blank" rel="noopener">Preview on Google Maps</a>`;
          showToast('Live location attached!');
        }
        el.captureLocationBtn.disabled = false;
        el.captureLocationBtn.textContent = '📍 Update My Live GPS Location';
      },
      (err) => {
        el.captureLocationBtn.disabled = false;
        el.captureLocationBtn.textContent = '📍 Share My Live GPS Location';
        el.locationStatus.textContent =
          `Could not auto-detect GPS (${err.message}). Note: GPS works on HTTPS or localhost. You can paste your Google Maps link below or share live location directly in WhatsApp.`;
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  });

  // Submit order -> save on server -> open WhatsApp
  el.checkoutForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bill = getBill();
    if (bill.items.length === 0) return;

    const restaurantPhone = cleanPhone(state.settings.whatsappNumber);
    if (!restaurantPhone) {
      alert('Restaurant WhatsApp number is not configured yet. Please set it in the Owner Panel.');
      return;
    }

    // Check Delivery Radius on client before submitting (for online delivery orders)
    if (!state.tableNo) {
      let checkLat = state.capturedLat;
      let checkLng = state.capturedLng;
      const locUrl = el.custLocationUrl.value.trim();
      if ((checkLat == null || checkLng == null) && locUrl) {
        const m = locUrl.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
        if (m) {
          checkLat = Number(m[1]);
          checkLng = Number(m[2]);
        }
      }
      if (checkLat != null && checkLng != null) {
        const radCheck = getDeliveryRadiusCheck(checkLat, checkLng);
        if (radCheck.checked && !radCheck.allowed) {
          alert(
            `Sorry! Your location is ${radCheck.distanceKm.toFixed(1)} km away. ${state.settings.restaurantName || 'We'} currently deliver within ${radCheck.radiusKm} km.`
          );
          return;
        }
      }
    }

    saveCustomerLocally();

    let scheduledDeliveryAt = '';
    if (!state.tableNo && state.isBulkOrder) {
      const dtVal = document.getElementById('bulkDeliveryTime')?.value || '';
      const dt = new Date(dtVal);
      if (!dtVal || Number.isNaN(dt.getTime())) {
        alert('Please select your Required Delivery Date & Time for bulk booking.');
        return;
      }
      if (dt.getTime() < Date.now() + 4 * 60 * 60 * 1000 - 60 * 1000) {
        alert('Bulk orders must be booked at least 4 hours before the required delivery time.');
        return;
      }
      scheduledDeliveryAt = dt.toISOString();
    }

    const payload = {
      items: bill.items.map((i) => ({ id: i.id, name: i.name, category: i.category, price: i.price, qty: i.qty })),
      couponCode: state.appliedCoupon ? state.appliedCoupon.code : '',
      isBulkOrder: !state.tableNo && state.isBulkOrder,
      scheduledDeliveryAt,
      customer: {
        name: el.custName.value.trim(),
        phone: el.custPhone.value.trim(),
        address: el.custAddress.value.trim(),
        locationUrl: el.custLocationUrl.value.trim(),
        lat: state.capturedLat,
        lng: state.capturedLng,
        notes: el.custNotes.value.trim()
      }
    };

    el.placeOrderBtn.disabled = true;
    el.placeOrderBtn.textContent = '⏳ Preparing WhatsApp Order...';

    try {
      let order;
      if (state.staticMode) {
        order = {
          id: 'ORD-' + Math.floor(1000 + Math.random() * 9000),
          createdAt: new Date().toISOString(),
          items: payload.items,
          subtotal: bill.subtotal,
          deliveryFee: bill.deliveryFee,
          total: bill.total,
          customer: payload.customer
        };
      } else if (state.tableNo) {
        const resp = await fetch(`/api/tables/${encodeURIComponent(state.tableNo)}/customer-order`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to add to table order');
        order = data.order;
        state.liveTable = data.table;
        renderLiveTableBanner();
      } else {
        const resp = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to place order');
        order = data.order;
      }

      const msg = buildWhatsAppMessage(order);
      const waUrl = `https://wa.me/${restaurantPhone}?text=${encodeURIComponent(msg)}`;

      // Render Automatic Payment Scanner QR right after placing order!
      state.appliedCoupon = null;
      const couponInp = document.getElementById('couponCodeInput');
      const couponMsg = document.getElementById('couponStatusMsg');
      const couponRm = document.getElementById('removeCouponBtn');
      if (couponInp) couponInp.value = '';
      if (couponMsg) couponMsg.textContent = '';
      if (couponRm) couponRm.style.display = 'none';

      const scratchBanner = document.getElementById('rewardScratchBanner');
      if (scratchBanner) {
        scratchBanner.style.display = !state.tableNo && state.settings.scratchCouponsEnabled !== false ? 'block' : 'none';
      }
      // Refresh customer offer status (1st order now used)
      refreshCustomerOfferStatus(payload.customer.phone);

      const payNowAmount = order.isBulkOrder ? Number(order.advanceAmount || order.total) : Number(order.total);
      el.confirmedOrderId.textContent = order.id;
      const amtEl = document.getElementById('confirmedOrderAmount');
      if (amtEl) {
        amtEl.textContent = order.isBulkOrder
          ? `${formatMoney(payNowAmount)} (80% Advance of ${formatMoney(order.total)})`
          : formatMoney(order.total);
      }

      const qrBox = document.getElementById('autoPayQrBox');
      const qrHolder = document.getElementById('autoPayQrHolder');
      const upiTextEl = document.getElementById('autoPayUpiText');
      const copyUpiBtn = document.getElementById('copyCustUpiBtn');
      const dlBtn = document.getElementById('downloadCustPayQrBtn');

      const upiId = String(state.settings.upiId || '').trim();
      const payQrName = String(state.settings.paymentQrName || state.settings.restaurantName || 'THE MARWAR RASOI').trim();
      const payQrNote = String(state.settings.paymentQrNote || '').trim();
      // Static UPI QR without pre-filled am=/tn= avoids NPCI "security reason" blocks on personal UPI IDs
      const upiUri = upiId
        ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payQrName)}&cu=INR`
        : '';

      let savedQrDataUrl = '';
      if (qrHolder) {
        qrHolder.innerHTML = '';
        if (state.settings.paymentQrDataUrl) {
          savedQrDataUrl = state.settings.paymentQrDataUrl;
          const img = document.createElement('img');
          img.src = savedQrDataUrl;
          img.alt = 'Payment QR Code';
          img.style.maxWidth = '220px';
          img.style.borderRadius = '12px';
          img.style.border = '2px solid var(--gold)';
          img.style.padding = '8px';
          img.style.background = '#fff';
          qrHolder.appendChild(img);
        } else if (upiUri && window.QRCodeGen) {
          const canvas = document.createElement('canvas');
          window.QRCodeGen.renderToCanvas(canvas, upiUri, { size: 220, margin: 4 });
          canvas.style.borderRadius = '12px';
          canvas.style.border = '2px solid var(--gold)';
          canvas.style.padding = '8px';
          canvas.style.background = '#fff';
          qrHolder.appendChild(canvas);
          savedQrDataUrl = canvas.toDataURL('image/png');
        }
      }

      if (qrBox) qrBox.style.display = savedQrDataUrl || upiId ? 'block' : 'none';
      if (upiTextEl) {
        const parts = [];
        if (payQrName) parts.push(`<strong>${escapeHtml(payQrName)}</strong>`);
        if (upiId) parts.push(`UPI: <code>${escapeHtml(upiId)}</code>`);
        parts.push(
          order.isBulkOrder
            ? `80% Advance to Pay Now: <strong>${formatMoney(payNowAmount)}</strong> (Balance ${formatMoney(order.balanceAmount)} on delivery)`
            : `Amount to Pay: <strong>${formatMoney(order.total)}</strong>`
        );
        upiTextEl.innerHTML =
          parts.join(' • ') +
          (payQrNote ? `<div style="font-size:0.76rem;color:var(--text-muted);font-weight:500;margin-top:4px;">${escapeHtml(payQrNote)}</div>` : '');
      }
      if (copyUpiBtn) {
        if (upiId) {
          copyUpiBtn.style.display = 'inline-flex';
          copyUpiBtn.textContent = `📋 Copy UPI ID (${upiId})`;
          copyUpiBtn.onclick = async () => {
            try {
              await navigator.clipboard.writeText(upiId);
            } catch (_) {
              const ta = document.createElement('textarea');
              ta.value = upiId;
              document.body.appendChild(ta);
              ta.select();
              document.execCommand('copy');
              document.body.removeChild(ta);
            }
            copyUpiBtn.textContent = '✅ UPI ID Copied! Open GPay / PhonePe';
            showToast(`UPI ID copied: ${upiId}`);
          };
        } else {
          copyUpiBtn.style.display = 'none';
        }
      }
      if (dlBtn) {
        dlBtn.style.display = savedQrDataUrl ? 'inline-flex' : 'none';
        dlBtn.onclick = () => {
          if (!savedQrDataUrl) return;
          const a = document.createElement('a');
          a.href = savedQrDataUrl;
          a.download = `payment-qr-${order.id}.png`;
          a.click();
        };
      }

      // Show confirmation & Payment Scanner screen immediately
      el.reopenWhatsappLink.href = waUrl;
      el.reopenWhatsappLink.textContent = `💬 Send Order & Payment Proof on WhatsApp`;
      el.modalTitle.textContent = 'Scan & Pay to Confirm Order';
      el.checkoutStep.style.display = 'none';
      el.confirmationStep.style.display = 'block';

      // Clear cart
      state.cart = {};
      renderMenu();
      renderCartBar();
      showToast(`Order ${order.id} placed! Scan Payment QR to confirm.`);
    } catch (err) {
      alert(err.message || 'Could not place order. Please try again.');
    } finally {
      el.placeOrderBtn.disabled = false;
      el.placeOrderBtn.textContent = '💬 Place Order via WhatsApp';
    }
  });

  // UI Event bindings
  el.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderMenu();
  });

  el.vegToggleBtn.addEventListener('click', () => {
    state.vegOnly = !state.vegOnly;
    el.vegToggleBtn.classList.toggle('active', state.vegOnly);
    renderMenu();
  });

  el.cartBar.addEventListener('click', openModal);
  el.closeModalBtn.addEventListener('click', closeModal);
  el.checkoutModal.addEventListener('click', (e) => {
    if (e.target === el.checkoutModal) closeModal();
  });
  el.newOrderBtn.addEventListener('click', closeModal);

  // Live Synced Table Banner (syncs Waiter manual additions/removals & Customer QR orders every 5s)
  function renderLiveTableBanner() {
    const box = document.getElementById('liveTableBanner');
    if (!box || !state.tableNo) return;
    box.style.display = 'block';
    const tbl = state.liveTable;
    if (!tbl || !tbl.items || tbl.items.length === 0) {
      box.innerHTML = `
        <div class="card" style="background:#fff7ed;border:1.5px solid #fdba74;margin-bottom:0;padding:12px 14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong>🪑 Dine-In: Table ${escapeHtml(state.tableNo)}</strong>
            <span style="font-size:0.78rem;color:var(--veg);font-weight:700;">🟢 Live Synced with Waiter</span>
          </div>
          <p style="font-size:0.82rem;color:var(--text-muted);margin-top:4px;">
            Items you order here OR items your waiter adds/removes for Table ${escapeHtml(state.tableNo)} will automatically appear in your live table bill.
          </p>
        </div>`;
      return;
    }

    const itemsHtml = tbl.items
      .map(
        (i) => `
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.86rem;padding:4px 0;border-bottom:1px dashed #fed7aa;">
        <span>
          ${escapeHtml(i.name)} × <strong>${i.qty}</strong>
          <span style="font-size:0.72rem;background:#fff;border:1px solid #fdba74;border-radius:999px;padding:1px 6px;margin-left:4px;color:#9a3412;">
            ${i.addedBy === 'waiter' ? 'Waiter' : 'QR'}
          </span>
        </span>
        <strong>${formatMoney(i.price * i.qty)}</strong>
      </div>`
      )
      .join('');

    box.innerHTML = `
      <div class="card" style="background:#fff7ed;border:2px solid #ea580c;margin-bottom:0;padding:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <strong style="font-size:1rem;">🪑 Table ${escapeHtml(state.tableNo)} — Active Order</strong>
          <span style="font-size:0.76rem;color:#c2410c;font-weight:800;">🔒 Bill Not Settled Yet</span>
        </div>
        <div style="background:#ffedd5;color:#9a3412;border-radius:8px;padding:8px 10px;font-size:0.8rem;font-weight:600;margin-bottom:10px;">
          Your table is currently active. Please ask your <strong>waiter</strong> to add more items or settle the bill. Self-ordering unlocks automatically once the waiter settles the bill.
        </div>
        ${itemsHtml}
        <div style="display:flex;justify-content:space-between;font-weight:900;font-size:1rem;margin-top:8px;color:var(--primary);">
          <span>Current Table Total</span>
          <span>${formatMoney(tbl.subtotal)}</span>
        </div>
      </div>`;
  }

  async function syncLiveTable() {
    if (!state.tableNo || state.staticMode) return;
    try {
      const resp = await fetch(`/api/tables/${encodeURIComponent(state.tableNo)}?_t=${Date.now()}`, { cache: 'no-store' });
      if (resp.ok) {
        const data = await resp.json();
        const wasLocked = isTableLockedByWaiter();
        state.liveTable = data.table;
        const nowLocked = isTableLockedByWaiter();
        renderLiveTableBanner();
        if (wasLocked !== nowLocked) {
          if (nowLocked) state.cart = {};
          renderMenu();
          renderCartBar();
        }
      }
    } catch (_) {}
  }

  // Init
  async function init() {
    loadSavedCustomer();
    if (state.tableNo) {
      el.custAddress.value = `Dine-In — Table ${state.tableNo}`;
      const locBox = document.querySelector('.location-box');
      if (locBox) locBox.style.display = 'none';
      const statusPill = document.querySelector('.status-pill');
      if (statusPill) statusPill.innerHTML = `<span class="status-dot"></span> 🪑 Dine-In: Table ${escapeHtml(state.tableNo)}`;
    }
    try {
      let data = null;
      try {
        const resp = await fetch('/api/config');
        if (resp.ok) {
          data = await resp.json();
          state.staticMode = false;
        }
      } catch (_) {}

      if (!data) {
        const staticResp = await fetch('./menu-data.json');
        if (!staticResp.ok) throw new Error('Menu data not found');
        data = await staticResp.json();
        state.staticMode = true;
        const adminLink = document.querySelector('.admin-link');
        if (adminLink) adminLink.style.display = 'none';
      }

      state.settings = data.settings;
      state.menu = data.menu || [];
      renderHeader();
      renderCategories();
      renderMenu();
      renderCartBar();
      renderCustomerRewardBar();
      if (el.custPhone && el.custPhone.value) {
        refreshCustomerOfferStatus(el.custPhone.value);
      }

      if (state.tableNo && !state.staticMode) {
        await syncLiveTable();
        setInterval(syncLiveTable, 5000);
      }

      // Live-check Restaurant Online/Offline status every 15s
      if (!state.staticMode) {
        setInterval(async () => {
          try {
            const r = await fetch(`/api/config?_t=${Date.now()}`, { cache: 'no-store' });
            if (!r.ok) return;
            const d = await r.json();
            const prevOnline = state.settings.isOnline !== false;
            const nextOnline = d.settings.isOnline !== false;
            state.settings = d.settings;
            if (prevOnline !== nextOnline) {
              renderHeader();
              renderMenu();
              renderCartBar();
              renderCustomerRewardBar();
            }
          } catch (_) {}
        }, 15000);
      }
    } catch (err) {
      el.menuContainer.innerHTML = `<p style="text-align:center;color:var(--nonveg);padding:40px;">Failed to load menu. Is the server running?</p>`;
    }
  }

  init();
})();
