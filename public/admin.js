(() => {
  'use strict';

  let adminPin = sessionStorage.getItem('qr_menu_admin_pin') || '';
  let currentSettings = {};
  let currentMenu = [];
  let currentOrders = [];
  let currentSales = null;
  let currentCustomers = [];
  let pendingQrDataUrl = null; // tracks uploaded Payment QR in settings
  let activePayQrDataUrl = ''; // tracks current order payment QR for download

  // ===== CONTINUOUS LOUD ORDER ALARM ENGINE =====
  let alarmEnabled = true;
  let audioCtx = null;
  let alarmInterval = null;
  let titleFlashInterval = null;
  let pollInterval = null;
  let knownOrderIds = new Set();
  let unseenOrders = [];
  const baseTitle = document.title;

  function ensureAudioCtx() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  // Unlock browser audio on first user interaction
  ['click', 'touchstart', 'keydown'].forEach((evt) => {
    window.addEventListener(evt, () => ensureAudioCtx(), { once: true, passive: true });
  });

  function playLoudOrderSiren() {
    if (!alarmEnabled) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Distinct loud 4-beep kitchen bell / siren burst (impossible to miss)
    const pattern = [
      { f: 987.77, t: 0.0, d: 0.18 },   // B5
      { f: 1318.51, t: 0.2, d: 0.18 },  // E6
      { f: 1567.98, t: 0.4, d: 0.22 },  // G6
      { f: 1318.51, t: 0.66, d: 0.18 }, // E6
      { f: 1567.98, t: 0.88, d: 0.32 }  // G6 long
    ];

    pattern.forEach(({ f, t, d }) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc1.frequency.setValueAtTime(f, now + t);
      osc2.frequency.setValueAtTime(f * 1.5, now + t);

      gain.gain.setValueAtTime(0.001, now + t);
      gain.gain.linearRampToValueAtTime(0.32, now + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now + t);
      osc2.start(now + t);
      osc1.stop(now + t + d + 0.02);
      osc2.stop(now + t + d + 0.02);
    });

    if (navigator.vibrate) {
      try {
        navigator.vibrate([350, 150, 350, 150, 500]);
      } catch (_) {}
    }
  }

  function startContinuousAlarm(newOrdersList) {
    unseenOrders = [...newOrdersList, ...unseenOrders.filter((u) => !newOrdersList.some((n) => n.id === u.id))];
    const banner = document.getElementById('newOrderBanner');
    const bannerText = document.getElementById('newOrderBannerText');
    if (banner && bannerText) {
      const latest = unseenOrders[0];
      bannerText.textContent =
        unseenOrders.length === 1
          ? `${latest.id} — ${latest.customer.name} (${latest.customer.phone}) • ${formatMoney(latest.total)}`
          : `${unseenOrders.length} Unseen Orders! Latest: ${latest.id} — ${latest.customer.name} • ${formatMoney(latest.total)}`;
      banner.style.display = 'block';
    }

    playLoudOrderSiren();
    if (!alarmInterval) {
      alarmInterval = setInterval(() => {
        playLoudOrderSiren();
        if (banner) {
          banner.style.background = banner.style.background === 'rgb(234, 88, 12)' ? '#dc2626' : '#ea580c';
        }
      }, 2200);
    }

    if (!titleFlashInterval) {
      let toggle = false;
      titleFlashInterval = setInterval(() => {
        toggle = !toggle;
        document.title = toggle ? `🚨 NEW ORDER (${unseenOrders.length})!` : baseTitle;
      }, 900);
    }

    // Browser push notification if allowed
    if ('Notification' in window && Notification.permission === 'granted' && newOrdersList[0]) {
      const o = newOrdersList[0];
      try {
        new Notification(`🚨 New Order ${o.id} — ${currentSettings.restaurantName || 'Restaurant'}`, {
          body: `${o.customer.name} (${o.customer.phone}) • ${formatMoney(o.total)}`
        });
      } catch (_) {}
    }
  }

  function stopContinuousAlarm() {
    unseenOrders = [];
    if (alarmInterval) {
      clearInterval(alarmInterval);
      alarmInterval = null;
    }
    if (titleFlashInterval) {
      clearInterval(titleFlashInterval);
      titleFlashInterval = null;
    }
    document.title = baseTitle;
    const banner = document.getElementById('newOrderBanner');
    if (banner) banner.style.display = 'none';
  }

  function startOrderPolling() {
    if (pollInterval) clearInterval(pollInterval);
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    pollInterval = setInterval(async () => {
      if (!adminPin) return;
      try {
        const res = await api('/api/orders');
        const latestOrders = res.orders || [];
        const newlyArrived = latestOrders.filter((o) => !knownOrderIds.has(o.id));
        if (newlyArrived.length > 0) {
          newlyArrived.forEach((o) => knownOrderIds.add(o.id));
          currentOrders = latestOrders;
          renderOrders();
          startContinuousAlarm(newlyArrived);
          // Also refresh sales & customers in background
          Promise.all([
            api('/api/sales').then((r) => { currentSales = r.sales; renderSales(); }),
            api('/api/customers').then((r) => { currentCustomers = r.customers; renderCustomers(); })
          ]).catch(() => {});
        }
      } catch (_) {}
    }, 5000);
  }

  const STATUS_LABELS = {
    pending_payment: '⏳ Pending Payment',
    payment_qr_sent: '📲 Payment QR Sent',
    paid: '✅ Paid & Confirmed',
    preparing: '👨‍🍳 Preparing',
    delivered: '🛵 Delivered',
    cancelled: '❌ Cancelled'
  };

  function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.remove('show'), 2500);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cleanPhone(num) {
    return String(num || '').replace(/[^\d]/g, '');
  }

  function formatMoney(amount) {
    return `${currentSettings.currency || '₹'}${Number(amount || 0).toFixed(0)}`;
  }

  async function api(url, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'X-Admin-Pin': adminPin,
      ...(options.headers || {})
    };
    const resp = await fetch(url, { ...options, headers });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `Request failed (${resp.status})`);
    return data;
  }

  // Login handling
  const loginScreen = document.getElementById('loginScreen');
  const dashboardApp = document.getElementById('dashboardApp');
  const loginForm = document.getElementById('loginForm');
  const pinInput = document.getElementById('pinInput');
  const loginError = document.getElementById('loginError');

  async function tryUnlock(pin) {
    const resp = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    });
    if (!resp.ok) {
      const data = await resp.json().catch(() => ({}));
      throw new Error(data.error || 'Invalid PIN');
    }
    adminPin = pin;
    sessionStorage.setItem('qr_menu_admin_pin', pin);
    loginScreen.style.display = 'none';
    dashboardApp.style.display = 'block';
    await loadAllData();
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.textContent = '';
    try {
      await tryUnlock(pinInput.value.trim());
    } catch (err) {
      loginError.textContent = err.message;
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', () => {
    stopContinuousAlarm();
    if (pollInterval) clearInterval(pollInterval);
    sessionStorage.removeItem('qr_menu_admin_pin');
    adminPin = '';
    dashboardApp.style.display = 'none';
    loginScreen.style.display = 'flex';
    pinInput.value = '';
  });

  document.getElementById('soundToggleBtn').addEventListener('click', (e) => {
    alarmEnabled = !alarmEnabled;
    e.target.textContent = alarmEnabled ? '🔊 Alarm: ON' : '🔇 Alarm: OFF';
    if (alarmEnabled) {
      ensureAudioCtx();
      showToast('Loud new-order alarm enabled!');
    } else {
      stopContinuousAlarm();
      showToast('Order alarm muted');
    }
  });

  document.getElementById('testAlarmBtn').addEventListener('click', () => {
    alarmEnabled = true;
    document.getElementById('soundToggleBtn').textContent = '🔊 Alarm: ON';
    ensureAudioCtx();
    startContinuousAlarm([
      {
        id: 'TEST-ORDER',
        total: 499,
        customer: { name: 'Test Customer', phone: '+91 9876543210' }
      }
    ]);
    showToast('Testing continuous alarm — click "Mark Seen & Stop Alarm" to silence');
  });

  document.getElementById('ackOrderBtn').addEventListener('click', () => {
    stopContinuousAlarm();
    // Switch to Orders tab automatically
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => (p.style.display = 'none'));
    const ordTab = document.querySelector('.tab-btn[data-tab="orders"]');
    if (ordTab) ordTab.classList.add('active');
    const ordPanel = document.getElementById('tab-orders');
    if (ordPanel) ordPanel.style.display = 'block';
    showToast('Order marked as seen — alarm stopped');
  });

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => (p.style.display = 'none'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).style.display = 'block';
      if (btn.dataset.tab === 'qr') renderMenuQr();
    });
  });

  // Load config + orders + sales + customers + network info
  async function loadAllData() {
    const [cfg, ordRes, salesRes, custRes, netInfo] = await Promise.all([
      api('/api/config'),
      api('/api/orders'),
      api('/api/sales').catch(() => ({ sales: null })),
      api('/api/customers').catch(() => ({ customers: [] })),
      fetch('/api/network-info').then((r) => r.json()).catch(() => ({}))
    ]);

    currentSettings = cfg.settings || {};
    currentMenu = cfg.menu || [];
    currentOrders = ordRes.orders || [];
    currentSales = salesRes.sales || null;
    currentCustomers = custRes.customers || [];

    const dbBadge = document.getElementById('dbStatusBadge');
    if (dbBadge && cfg.dbStatus) {
      if (cfg.dbStatus.mode === 'mongodb') {
        dbBadge.innerHTML = `<span class="status-dot" style="background:#4ade80;"></span> MongoDB Atlas (${escapeHtml(cfg.dbStatus.dbName)})`;
      } else {
        dbBadge.innerHTML = `<span class="status-dot" style="background:#facc15;"></span> Local Storage (Add MONGODB_URI for Atlas)`;
      }
    }

    document.getElementById('dashRestName').textContent = currentSettings.restaurantName || 'Restaurant';
    document.getElementById('standeeRestName').textContent = currentSettings.restaurantName || 'Restaurant';
    document.getElementById('standeeTagline').textContent = currentSettings.tagline || 'Scan for Digital Menu & WhatsApp Order';

    // Default QR URL (prefer saved publicMenuUrl, then public origin, then LAN IP)
    const qrInput = document.getElementById('qrUrlInput');
    if (!qrInput.value) {
      const isLocalhost = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
      if (currentSettings.publicMenuUrl) {
        qrInput.value = currentSettings.publicMenuUrl;
      } else {
        qrInput.value = isLocalhost && netInfo.suggestedLanUrl ? netInfo.suggestedLanUrl : location.origin;
      }
    }
    const lanHint = document.getElementById('lanHint');
    if (netInfo.suggestedLanUrl && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      lanHint.textContent = `Local Wi-Fi test URL: ${netInfo.suggestedLanUrl}`;
    } else {
      lanHint.textContent = `Live origin: ${location.origin}`;
    }

    populateSettingsForm();
    renderOrders();
    renderSales();
    renderCustomers();
    renderAdminMenu();
    renderMenuQr();

    // Seed known orders and start 5-second live polling for continuous alarm
    knownOrderIds = new Set(currentOrders.map((o) => o.id));
    startOrderPolling();
  }

  // ===== ORDERS =====
  function renderOrders() {
    const container = document.getElementById('ordersList');
    document.getElementById('orderCountBadge').textContent = currentOrders.length;

    if (currentOrders.length === 0) {
      container.innerHTML = `
        <div class="card" style="text-align:center;padding:42px 20px;color:var(--text-muted);">
          <div style="font-size:2.4rem;margin-bottom:8px;">📭</div>
          <h3>No orders yet</h3>
          <p style="font-size:0.88rem;margin-top:4px;">When customers scan your QR code and place orders via WhatsApp, they will appear here with their contact no, address &amp; location.</p>
        </div>`;
      return;
    }

    container.innerHTML = currentOrders
      .map((order) => {
        const itemsHtml = order.items
          .map(
            (i) =>
              `<div style="display:flex;justify-content:space-between;font-size:0.88rem;padding:3px 0;">
                <span>${escapeHtml(i.name)} × <strong>${i.qty}</strong></span>
                <span>${formatMoney(i.price * i.qty)}</span>
              </div>`
          )
          .join('');

        const locHtml = order.customer.locationUrl
          ? `<a href="${escapeHtml(order.customer.locationUrl)}" target="_blank" rel="noopener" style="font-weight:700;color:#0284c7;">📍 Open Live Location in Google Maps ↗</a>`
          : `<span style="color:var(--text-muted);">Not shared in form (check WhatsApp chat)</span>`;

        const statusOptions = Object.entries(STATUS_LABELS)
          .map(
            ([val, label]) =>
              `<option value="${val}" ${order.status === val ? 'selected' : ''}>${label}</option>`
          )
          .join('');

        return `
          <div class="card">
            <div class="order-card-header">
              <div>
                <strong style="font-size:1.05rem;">${escapeHtml(order.id)}</strong>
                <span class="status-badge status-${escapeHtml(order.status)}" style="margin-left:8px;">
                  ${STATUS_LABELS[order.status] || order.status}
                </span>
                <div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">
                  ${new Date(order.createdAt).toLocaleString()}
                </div>
              </div>
              <div style="font-size:1.2rem;font-weight:900;color:var(--primary);">
                ${formatMoney(order.total)}
              </div>
            </div>

            <div class="customer-detail-grid">
              <div><strong>👤 Customer:</strong> ${escapeHtml(order.customer.name)}</div>
              <div>
                <strong>📞 Contact No:</strong>
                <a href="tel:${escapeHtml(order.customer.phone)}" style="font-weight:700;">${escapeHtml(order.customer.phone)}</a>
              </div>
              <div style="grid-column:1 / -1;">
                <strong>🏠 Address:</strong> ${escapeHtml(order.customer.address)}
              </div>
              <div style="grid-column:1 / -1;">
                <strong>🗺️ Location:</strong> ${locHtml}
              </div>
              ${
                order.customer.notes
                  ? `<div style="grid-column:1 / -1;"><strong>📝 Notes:</strong> ${escapeHtml(order.customer.notes)}</div>`
                  : ''
              }
            </div>

            <div style="margin-bottom:14px;padding:0 4px;">
              ${itemsHtml}
              <div style="display:flex;justify-content:space-between;font-size:0.84rem;color:var(--text-muted);margin-top:4px;border-top:1px dashed var(--border);padding-top:6px;">
                <span>Delivery Charge</span>
                <span>${order.deliveryFee === 0 ? 'FREE' : formatMoney(order.deliveryFee)}</span>
              </div>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">
              <button type="button" class="btn-whatsapp" style="width:auto;padding:9px 14px;font-size:0.86rem;" data-payqr="${escapeHtml(order.id)}">
                💳 Share Payment QR on WhatsApp
              </button>
              <div style="display:flex;align-items:center;gap:8px;">
                <label style="font-size:0.8rem;font-weight:700;color:var(--text-muted);white-space:nowrap;">Status:</label>
                <select style="width:auto;padding:7px 10px;font-size:0.84rem;" data-status-order="${escapeHtml(order.id)}">
                  ${statusOptions}
                </select>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('[data-status-order]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const id = sel.dataset.statusOrder;
        try {
          await api(`/api/orders/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: sel.value })
          });
          const ord = currentOrders.find((o) => o.id === id);
          if (ord) ord.status = sel.value;
          renderOrders();
          showToast(`Order ${id} updated`);
        } catch (err) {
          alert(err.message);
        }
      });
    });

    container.querySelectorAll('[data-payqr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const order = currentOrders.find((o) => o.id === btn.dataset.payqr);
        if (order) openPaymentQrModal(order);
      });
    });
  }

  // Payment QR Modal
  const paymentModal = document.getElementById('paymentModal');
  document.getElementById('closePayModalBtn').addEventListener('click', () => paymentModal.classList.remove('open'));
  paymentModal.addEventListener('click', (e) => {
    if (e.target === paymentModal) paymentModal.classList.remove('open');
  });

  function openPaymentQrModal(order) {
    document.getElementById('payModalSubtitle').innerHTML =
      `Order <strong>${escapeHtml(order.id)}</strong> for <strong>${escapeHtml(order.customer.name)}</strong> • Total: <strong>${formatMoney(order.total)}</strong>`;

    const display = document.getElementById('payQrDisplay');
    display.innerHTML = '';

    const upiId = (currentSettings.upiId || '').trim();
    const upiUri = upiId
      ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(currentSettings.restaurantName || 'Restaurant')}&am=${encodeURIComponent(order.total)}&cu=INR&tn=${encodeURIComponent('Order ' + order.id)}`
      : '';

    if (currentSettings.paymentQrDataUrl) {
      activePayQrDataUrl = currentSettings.paymentQrDataUrl;
      const img = document.createElement('img');
      img.src = activePayQrDataUrl;
      img.alt = 'Restaurant Payment QR';
      img.style.maxWidth = '220px';
      img.style.borderRadius = '12px';
      img.style.border = '1px solid var(--border)';
      img.style.padding = '8px';
      display.appendChild(img);
    } else if (upiUri) {
      const canvas = document.createElement('canvas');
      window.QRCodeGen.renderToCanvas(canvas, upiUri, { size: 220 });
      canvas.style.borderRadius = '12px';
      canvas.style.border = '1px solid var(--border)';
      canvas.style.padding = '8px';
      display.appendChild(canvas);
      activePayQrDataUrl = canvas.toDataURL('image/png');
      const cap = document.createElement('small');
      cap.style.color = 'var(--text-muted)';
      cap.textContent = `Auto-generated UPI QR for ${formatMoney(order.total)} (${upiId})`;
      display.appendChild(cap);
    } else {
      activePayQrDataUrl = '';
      display.innerHTML = `<p style="color:var(--nonveg);font-size:0.86rem;">No UPI ID or Payment QR image configured yet. Go to Settings to add one.</p>`;
    }

    const msgLines = [
      `🙏 Thank you for ordering from *${currentSettings.restaurantName}*!`,
      ``,
      `🆔 *Order ID:* ${order.id}`,
      `💰 *Total Amount:* ${formatMoney(order.total)}`,
      ``
    ];
    if (upiId) {
      msgLines.push(`💳 *UPI ID:* ${upiId}`);
      msgLines.push(`⚡ *Quick Pay Link:* ${upiUri}`);
      msgLines.push(``);
    }
    msgLines.push(`📲 Please scan our *Payment QR* and share the payment screenshot here to confirm your order!`);

    let custPhone = cleanPhone(order.customer.phone);
    if (custPhone.length === 10) custPhone = '91' + custPhone;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const waUrl = isMobile
      ? `https://api.whatsapp.com/send?phone=${custPhone}&text=${encodeURIComponent(msgLines.join('\n'))}`
      : `https://web.whatsapp.com/send?phone=${custPhone}&text=${encodeURIComponent(msgLines.join('\n'))}`;
    const sendBtn = document.getElementById('sendPayWaBtn');
    sendBtn.href = waUrl;
    sendBtn.onclick = async () => {
      if (order.status === 'pending_payment') {
        try {
          await api(`/api/orders/${encodeURIComponent(order.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'payment_qr_sent' })
          });
          order.status = 'payment_qr_sent';
          renderOrders();
        } catch (_) {}
      }
    };

    document.getElementById('downloadOrderPayQrBtn').style.display = activePayQrDataUrl ? 'inline-block' : 'none';
    paymentModal.classList.add('open');
  }

  document.getElementById('downloadOrderPayQrBtn').addEventListener('click', () => {
    if (!activePayQrDataUrl) return;
    const a = document.createElement('a');
    a.href = activePayQrDataUrl;
    a.download = 'restaurant-payment-qr.png';
    a.click();
  });

  document.getElementById('refreshOrdersBtn').addEventListener('click', async () => {
    try {
      const [ordRes, salesRes, custRes] = await Promise.all([
        api('/api/orders'),
        api('/api/sales').catch(() => ({ sales: currentSales })),
        api('/api/customers').catch(() => ({ customers: currentCustomers }))
      ]);
      currentOrders = ordRes.orders || [];
      currentSales = salesRes.sales || currentSales;
      currentCustomers = custRes.customers || currentCustomers;
      renderOrders();
      renderSales();
      renderCustomers();
      showToast('Orders refreshed');
    } catch (err) {
      alert(err.message);
    }
  });

  // ===== DAILY SALES =====
  function downloadCsv(filename, rows) {
    const csv = rows
      .map((r) =>
        r
          .map((cell) => {
            const s = String(cell ?? '').replace(/"/g, '""');
            return /[",\n]/.test(s) ? `"${s}"` : s;
          })
          .join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  }

  function renderSales() {
    const kpiGrid = document.getElementById('salesKpiGrid');
    const tbody = document.getElementById('dailySalesTableBody');
    if (!kpiGrid || !tbody || !currentSales) return;

    const { today, allTime, daily } = currentSales;
    kpiGrid.innerHTML = `
      <div class="card" style="margin-bottom:0;">
        <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">TODAY'S SALES (${escapeHtml(today.date)})</div>
        <div style="font-size:1.55rem;font-weight:900;color:var(--primary);margin-top:4px;">${formatMoney(today.totalSales)}</div>
        <div style="font-size:0.78rem;color:var(--veg);font-weight:600;">Paid: ${formatMoney(today.paidSales)}</div>
      </div>
      <div class="card" style="margin-bottom:0;">
        <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">TODAY'S ORDERS</div>
        <div style="font-size:1.55rem;font-weight:900;margin-top:4px;">${today.ordersCount}</div>
        <div style="font-size:0.78rem;color:var(--text-muted);">Paid Orders: ${today.paidOrders}</div>
      </div>
      <div class="card" style="margin-bottom:0;">
        <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">ALL-TIME SALES</div>
        <div style="font-size:1.55rem;font-weight:900;margin-top:4px;">${formatMoney(allTime.totalSales)}</div>
        <div style="font-size:0.78rem;color:var(--text-muted);">Total Orders: ${allTime.ordersCount}</div>
      </div>
      <div class="card" style="margin-bottom:0;">
        <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">SAVED CUSTOMERS</div>
        <div style="font-size:1.55rem;font-weight:900;margin-top:4px;">${allTime.customersCount}</div>
        <div style="font-size:0.78rem;color:var(--text-muted);">Unique Mobile Numbers</div>
      </div>
    `;

    if (!daily || daily.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="padding:20px;text-align:center;color:var(--text-muted);">No sales recorded yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = daily
      .map(
        (d) => `
      <tr style="border-bottom:1px solid var(--border);">
        <td style="padding:10px 6px;font-weight:700;">${escapeHtml(d.date)}</td>
        <td style="padding:10px 6px;">${d.ordersCount}</td>
        <td style="padding:10px 6px;color:var(--veg);font-weight:700;">${formatMoney(d.paidSales)}</td>
        <td style="padding:10px 6px;color:#b45309;">${formatMoney(d.pendingSales)}</td>
        <td style="padding:10px 6px;font-weight:800;">${formatMoney(d.totalSales)}</td>
      </tr>
    `
      )
      .join('');
  }

  document.getElementById('refreshSalesBtn').addEventListener('click', async () => {
    try {
      const res = await api('/api/sales');
      currentSales = res.sales;
      renderSales();
      showToast('Daily sales refreshed');
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('exportSalesCsvBtn').addEventListener('click', () => {
    if (!currentSales || !currentSales.daily.length) return showToast('No sales to export');
    const rows = [
      ['Date (IST)', 'Total Orders', 'Paid Orders', 'Paid Sales', 'Pending Payment', 'Total Sales'],
      ...currentSales.daily.map((d) => [d.date, d.ordersCount, d.paidOrders, d.paidSales, d.pendingSales, d.totalSales])
    ];
    downloadCsv('the-marwad-rasoi-daily-sales.csv', rows);
  });

  // ===== CUSTOMERS DIRECTORY =====
  function renderCustomers() {
    const badge = document.getElementById('customerCountBadge');
    const list = document.getElementById('customersList');
    if (badge) badge.textContent = currentCustomers.length;
    if (!list) return;

    const q = (document.getElementById('customerSearchInput')?.value || '').trim().toLowerCase();
    const filtered = currentCustomers.filter((c) => {
      if (!q) return true;
      return (
        String(c.name || '').toLowerCase().includes(q) ||
        String(c.phone || '').toLowerCase().includes(q) ||
        String(c.address || '').toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      list.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);padding:32px;">No customers found.</div>`;
      return;
    }

    list.innerHTML = filtered
      .map((c) => {
        let waPhone = cleanPhone(c.phone);
        if (waPhone.length === 10) waPhone = '91' + waPhone;
        const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
        const waLink = isMobile ? `https://api.whatsapp.com/send?phone=${waPhone}` : `https://web.whatsapp.com/send?phone=${waPhone}`;
        return `
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:8px;">
              <div>
                <h3 style="font-size:1.02rem;font-weight:800;">👤 ${escapeHtml(c.name)}</h3>
                <div style="font-size:0.86rem;margin-top:2px;">
                  📞 <a href="tel:${escapeHtml(c.phone)}" style="font-weight:700;">${escapeHtml(c.phone)}</a>
                  &nbsp;•&nbsp;
                  <a href="${waLink}" target="_blank" rel="noopener" style="color:var(--wa-dark);font-weight:700;">💬 WhatsApp</a>
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-weight:900;color:var(--primary);font-size:1.05rem;">${formatMoney(c.totalSpent)}</div>
                <div style="font-size:0.78rem;color:var(--text-muted);">${c.orderCount} ${c.orderCount === 1 ? 'order' : 'orders'}</div>
              </div>
            </div>
            <div style="font-size:0.86rem;background:var(--surface-muted);padding:10px 12px;border-radius:10px;">
              <div><strong>🏠 Address:</strong> ${escapeHtml(c.address)}</div>
              ${
                c.locationUrl
                  ? `<div style="margin-top:4px;"><strong>📍 Location:</strong> <a href="${escapeHtml(c.locationUrl)}" target="_blank" rel="noopener" style="color:#0284c7;font-weight:700;">Open in Google Maps ↗</a></div>`
                  : ''
              }
              <div style="font-size:0.76rem;color:var(--text-muted);margin-top:4px;">
                Last Order: ${c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleString() : '-'} ${c.lastOrderId ? `(${escapeHtml(c.lastOrderId)})` : ''}
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  document.getElementById('customerSearchInput').addEventListener('input', renderCustomers);

  document.getElementById('refreshCustomersBtn').addEventListener('click', async () => {
    try {
      const res = await api('/api/customers');
      currentCustomers = res.customers || [];
      renderCustomers();
      showToast('Customers refreshed');
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('exportCustomersCsvBtn').addEventListener('click', () => {
    if (!currentCustomers.length) return showToast('No customers to export');
    const rows = [
      ['Customer Name', 'Mobile No', 'Address', 'Google Maps Location', 'Total Orders', 'Total Spent', 'Last Order Date'],
      ...currentCustomers.map((c) => [
        c.name,
        c.phone,
        c.address,
        c.locationUrl || '',
        c.orderCount || 0,
        c.totalSpent || 0,
        c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleString() : ''
      ])
    ];
    downloadCsv('the-marwad-rasoi-customers.csv', rows);
  });

  // ===== MENU QR CODE =====
  function isLocalOrPrivateUrl(rawUrl) {
    try {
      const u = new URL(rawUrl);
      const h = u.hostname.toLowerCase();
      if (h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h.endsWith('.local')) return true;
      if (/^192\.168\./.test(h) || /^10\./.test(h) || /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
      return false;
    } catch (_) {
      return true;
    }
  }

  function renderMenuQr() {
    const url = document.getElementById('qrUrlInput').value.trim() || location.origin;
    const canvas = document.getElementById('menuQrCanvas');
    const alertBox = document.getElementById('qrAccessAlert');

    if (isLocalOrPrivateUrl(url)) {
      alertBox.innerHTML = `
        <div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;border-radius:10px;padding:10px 12px;font-size:0.83rem;">
          ⚠️ <strong>Wi-Fi Only URL:</strong> Customers <strong>outside your restaurant</strong> (on 4G/5G mobile data) cannot open <code>${escapeHtml(url)}</code>.<br/>
          <strong>To make it work anywhere in the world (FREE):</strong> Drag &amp; drop the <code>public</code> folder onto <a href="https://app.netlify.com/drop" target="_blank" rel="noopener" style="font-weight:700;text-decoration:underline;">app.netlify.com/drop</a> (or deploy to Render.com), then paste your <code>https://...</code> URL above and click <strong>Save &amp; Update QR</strong>!
        </div>`;
    } else if (!url.startsWith('https://')) {
      alertBox.innerHTML = `
        <div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;border-radius:10px;padding:10px 12px;font-size:0.83rem;">
          ⚠️ <strong>Use HTTPS:</strong> Mobile browsers require <code>https://</code> for automatic GPS location capture.
        </div>`;
    } else {
      alertBox.innerHTML = `
        <div style="background:#f0fdf4;border:1px solid #86efac;color:#166534;border-radius:10px;padding:10px 12px;font-size:0.83rem;">
          🌐 <strong>Public HTTPS QR Ready!</strong> Anyone can scan this QR code from anywhere (inside or outside the restaurant on 4G/5G) and share their live GPS location.
        </div>`;
    }

    try {
      window.QRCodeGen.renderToCanvas(canvas, url, { size: 250, margin: 4 });
      document.getElementById('standeeUrlText').textContent = url;
    } catch (err) {
      showToast('URL too long for QR code');
    }
  }

  document.getElementById('regenerateQrBtn').addEventListener('click', async () => {
    const url = document.getElementById('qrUrlInput').value.trim();
    renderMenuQr();
    if (url && !isLocalOrPrivateUrl(url)) {
      try {
        await api('/api/settings', {
          method: 'PUT',
          body: JSON.stringify({ publicMenuUrl: url })
        });
        currentSettings.publicMenuUrl = url;
        showToast('Public Menu QR URL saved!');
        return;
      } catch (_) {}
    }
    showToast('Menu QR updated');
  });

  document.getElementById('downloadMenuQrBtn').addEventListener('click', () => {
    const canvas = document.getElementById('menuQrCanvas');
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'restaurant-menu-qr.png';
    a.click();
  });

  document.getElementById('printStandeeBtn').addEventListener('click', () => {
    window.print();
  });

  // ===== MENU MANAGER =====
  function renderAdminMenu() {
    const list = document.getElementById('adminMenuList');
    if (currentMenu.length === 0) {
      list.innerHTML = '<p style="color:var(--text-muted);">No dishes yet. Add one above!</p>';
      return;
    }

    list.innerHTML = currentMenu
      .map(
        (item) => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--border);flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:10px;min-width:200px;flex:1;">
          <span style="font-size:1.5rem;">${escapeHtml(item.emoji || '🍽️')}</span>
          <div>
            <div style="font-weight:700;display:flex;align-items:center;gap:6px;">
              <span class="diet-icon ${item.isVeg ? '' : 'nonveg'}"></span>
              ${escapeHtml(item.name)}
              <span style="font-size:0.75rem;color:var(--text-muted);font-weight:500;">(${escapeHtml(item.category)})</span>
            </div>
            <div style="font-size:0.84rem;color:var(--text-muted);">${formatMoney(item.price)}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button type="button" class="btn-secondary" style="padding:6px 10px;font-size:0.8rem;" data-toggle-avail="${escapeHtml(item.id)}">
            ${item.available ? '✅ In Stock' : '🚫 Sold Out'}
          </button>
          <button type="button" class="btn-danger" data-del-item="${escapeHtml(item.id)}">Delete</button>
        </div>
      </div>
    `
      )
      .join('');

    list.querySelectorAll('[data-toggle-avail]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const item = currentMenu.find((m) => m.id === btn.dataset.toggleAvail);
        if (!item) return;
        try {
          const res = await api(`/api/menu/${encodeURIComponent(item.id)}`, {
            method: 'PUT',
            body: JSON.stringify({ available: !item.available })
          });
          item.available = res.item.available;
          renderAdminMenu();
          showToast(`${item.name} marked ${item.available ? 'In Stock' : 'Sold Out'}`);
        } catch (err) {
          alert(err.message);
        }
      });
    });

    list.querySelectorAll('[data-del-item]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.delItem;
        if (!confirm('Delete this dish from the menu?')) return;
        try {
          await api(`/api/menu/${encodeURIComponent(id)}`, { method: 'DELETE' });
          currentMenu = currentMenu.filter((m) => m.id !== id);
          renderAdminMenu();
          showToast('Dish deleted');
        } catch (err) {
          alert(err.message);
        }
      });
    });
  }

  document.getElementById('addMenuForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: document.getElementById('mName').value.trim(),
        category: document.getElementById('mCategory').value.trim(),
        price: Number(document.getElementById('mPrice').value),
        isVeg: document.getElementById('mVeg').value === 'true',
        emoji: document.getElementById('mEmoji').value.trim() || '🍽️',
        imageUrl: document.getElementById('mImageUrl').value.trim(),
        description: document.getElementById('mDesc').value.trim()
      };
      const res = await api('/api/menu', { method: 'POST', body: JSON.stringify(payload) });
      currentMenu.push(res.item);
      e.target.reset();
      document.getElementById('mCategory').value = payload.category;
      document.getElementById('mEmoji').value = '🍛';
      renderAdminMenu();
      showToast('Dish added to menu!');
    } catch (err) {
      alert(err.message);
    }
  });

  // ===== SETTINGS =====
  function populateSettingsForm() {
    document.getElementById('sName').value = currentSettings.restaurantName || '';
    document.getElementById('sWhatsapp').value = currentSettings.whatsappNumber || '';
    document.getElementById('sTagline').value = currentSettings.tagline || '';
    document.getElementById('sHours').value = currentSettings.openHours || '';
    document.getElementById('sAddress').value = currentSettings.restaurantAddress || '';
    document.getElementById('sCurrency').value = currentSettings.currency || '₹';
    document.getElementById('sDeliveryFee').value = currentSettings.deliveryFee ?? 0;
    document.getElementById('sFreeAbove').value = currentSettings.freeDeliveryAbove ?? 0;
    document.getElementById('sUpiId').value = currentSettings.upiId || '';
    pendingQrDataUrl = currentSettings.paymentQrDataUrl || '';
    updateQrPreviewUI();
  }

  function updateQrPreviewUI() {
    const wrap = document.getElementById('uploadedQrPreviewWrap');
    const img = document.getElementById('uploadedQrPreview');
    if (pendingQrDataUrl) {
      img.src = pendingQrDataUrl;
      wrap.style.display = 'block';
    } else {
      wrap.style.display = 'none';
    }
  }

  document.getElementById('sQrFile').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      pendingQrDataUrl = reader.result;
      updateQrPreviewUI();
      showToast('Payment QR loaded — click Save Settings');
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('clearQrBtn').addEventListener('click', () => {
    pendingQrDataUrl = '';
    document.getElementById('sQrFile').value = '';
    updateQrPreviewUI();
  });

  document.getElementById('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const newPin = document.getElementById('sNewPin').value.trim();
      const payload = {
        restaurantName: document.getElementById('sName').value.trim(),
        whatsappNumber: cleanPhone(document.getElementById('sWhatsapp').value),
        tagline: document.getElementById('sTagline').value.trim(),
        openHours: document.getElementById('sHours').value.trim(),
        restaurantAddress: document.getElementById('sAddress').value.trim(),
        currency: document.getElementById('sCurrency').value.trim() || '₹',
        deliveryFee: Number(document.getElementById('sDeliveryFee').value) || 0,
        freeDeliveryAbove: Number(document.getElementById('sFreeAbove').value) || 0,
        upiId: document.getElementById('sUpiId').value.trim(),
        paymentQrDataUrl: pendingQrDataUrl
      };
      if (newPin) payload.newAdminPin = newPin;

      const res = await api('/api/settings', { method: 'PUT', body: JSON.stringify(payload) });
      currentSettings = res.settings;
      if (newPin) {
        adminPin = newPin;
        sessionStorage.setItem('qr_menu_admin_pin', newPin);
        document.getElementById('sNewPin').value = '';
      }
      document.getElementById('dashRestName').textContent = currentSettings.restaurantName;
      document.getElementById('standeeRestName').textContent = currentSettings.restaurantName;
      document.getElementById('standeeTagline').textContent = currentSettings.tagline;
      showToast('Settings saved!');
    } catch (err) {
      alert(err.message);
    }
  });

  // Auto-unlock if already logged in this session
  if (adminPin) {
    tryUnlock(adminPin).catch(() => {
      sessionStorage.removeItem('qr_menu_admin_pin');
      adminPin = '';
    });
  }
})();
