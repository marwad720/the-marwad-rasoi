(() => {
  'use strict';

  let adminPin = localStorage.getItem('qr_menu_admin_pin') || sessionStorage.getItem('qr_menu_admin_pin') || '';
  if (adminPin) {
    try { localStorage.setItem('qr_menu_admin_pin', adminPin); } catch (_) {}
  }

  function getISTDateKey(dateInput) {
    try {
      const d = dateInput ? new Date(dateInput) : new Date();
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(d);
    } catch (_) {
      return new Date().toISOString().slice(0, 10);
    }
  }
  let lastRenderedDateKey = getISTDateKey();
  let currentSettings = {};
  let currentMenu = [];
  let currentOrders = [];
  let currentSales = null;
  let currentCustomers = [];
  let currentRiders = [];
  let currentExpenses = [];
  let currentExpenseSummary = null;
  let currentTables = [];
  let selectedTableNo = '';
  let waiterMenuSearch = '';
  let waiterMenuCat = 'All';
  let pendingQrDataUrl = null; // tracks uploaded Payment QR in settings
  let activePayQrDataUrl = ''; // tracks current order payment QR for download

  // ===== CONTINUOUS LOUD ORDER ALARM ENGINE =====
  let alarmEnabled = true;
  let audioCtx = null;
  let alarmInterval = null;
  let timerInterval = null;
  let titleFlashInterval = null;
  let pollInterval = null;
  let alarmStartedAt = 0;
  let ringCount = 0;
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

  // Swiggy / Zomato Partner style bright rapid trilling order ringtone
  function playLoudOrderSiren() {
    if (!alarmEnabled) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Rapid energetic Swiggy/Zomato Partner dual-chime trill (bright bell + urgent ring)
    const notes = [
      { f: 1174.66, t: 0.00, d: 0.10 }, // D6
      { f: 1567.98, t: 0.11, d: 0.10 }, // G6
      { f: 1975.53, t: 0.22, d: 0.14 }, // B6
      { f: 1567.98, t: 0.37, d: 0.09 }, // G6
      { f: 1975.53, t: 0.47, d: 0.20 }, // B6
      // Second rapid double-ring burst
      { f: 1318.51, t: 0.74, d: 0.10 }, // E6
      { f: 1760.00, t: 0.85, d: 0.10 }, // A6
      { f: 2093.00, t: 0.96, d: 0.28 }  // C7 resonant bell
    ];

    notes.forEach(({ f, t, d }) => {
      const oscMain = ctx.createOscillator();
      const oscHarm = ctx.createOscillator();
      const gain = ctx.createGain();

      oscMain.type = 'triangle';
      oscHarm.type = 'sawtooth';
      oscMain.frequency.setValueAtTime(f, now + t);
      oscHarm.frequency.setValueAtTime(f * 2, now + t);

      gain.gain.setValueAtTime(0.001, now + t);
      gain.gain.linearRampToValueAtTime(0.42, now + t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);

      const harmGain = ctx.createGain();
      harmGain.gain.setValueAtTime(0.18, now + t);

      oscMain.connect(gain);
      oscHarm.connect(harmGain);
      harmGain.connect(gain);
      gain.connect(ctx.destination);

      oscMain.start(now + t);
      oscHarm.start(now + t);
      oscMain.stop(now + t + d + 0.02);
      oscHarm.stop(now + t + d + 0.02);
    });

    // Speak voice alert on 1st ring and every 4th ring (like partner tablets)
    ringCount += 1;
    if ((ringCount === 1 || ringCount % 4 === 0) && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(
          `New order received at ${currentSettings.restaurantName || 'restaurant'}`
        );
        utter.rate = 1.05;
        utter.volume = 1.0;
        window.speechSynthesis.speak(utter);
      } catch (_) {}
    }

    if (navigator.vibrate) {
      try {
        navigator.vibrate([300, 100, 300, 100, 450]);
      } catch (_) {}
    }
  }

  function renderSwiggyOverlay() {
    const overlay = document.getElementById('swiggyAlertOverlay');
    if (!overlay || unseenOrders.length === 0) return;
    const latest = unseenOrders[0];
    document.getElementById('swiggyOrderId').textContent =
      unseenOrders.length > 1 ? `${latest.id} (+${unseenOrders.length - 1} more)` : latest.id;
    document.getElementById('swiggyOrderTotal').textContent = formatMoney(latest.total);
    document.getElementById('swiggyCustomerInfo').innerHTML = `
      <div><strong>👤 ${escapeHtml(latest.customer.name)}</strong> • 📞 ${escapeHtml(latest.customer.phone)}</div>
      <div style="color:var(--text-muted);margin-top:3px;">🏠 ${escapeHtml(latest.customer.address || '')}</div>
    `;
    const items = Array.isArray(latest.items) ? latest.items : [];
    document.getElementById('swiggyItemsList').innerHTML = items.length
      ? items.map((i) => `<div style="display:flex;justify-content:space-between;padding:2px 0;"><span>${escapeHtml(i.name)} × <strong>${i.qty}</strong></span><span>${formatMoney(i.price * i.qty)}</span></div>`).join('')
      : `<div style="color:var(--text-muted);">Tap Accept below to view full order details.</div>`;
    overlay.style.display = 'flex';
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

    renderSwiggyOverlay();

    if (!alarmStartedAt) alarmStartedAt = Date.now();
    ringCount = 0;
    playLoudOrderSiren();

    if (!alarmInterval) {
      const header = document.getElementById('swiggyAlertHeader');
      let pulse = false;
      alarmInterval = setInterval(() => {
        playLoudOrderSiren();
        pulse = !pulse;
        if (banner) banner.style.background = pulse ? '#ea580c' : '#dc2626';
        if (header) {
          header.style.background = pulse
            ? 'linear-gradient(135deg,#fc8019,#e23744)'
            : 'linear-gradient(135deg,#e23744,#fc8019)';
        }
      }, 1700);
    }

    if (!timerInterval) {
      timerInterval = setInterval(() => {
        const secs = Math.floor((Date.now() - alarmStartedAt) / 1000);
        const mm = String(Math.floor(secs / 60)).padStart(2, '0');
        const ss = String(secs % 60).padStart(2, '0');
        const tEl = document.getElementById('swiggyAlertTimer');
        if (tEl) tEl.textContent = `⏱️ Ringing: ${mm}:${ss}`;
      }, 1000);
    }

    if (!titleFlashInterval) {
      let toggle = false;
      titleFlashInterval = setInterval(() => {
        toggle = !toggle;
        document.title = toggle ? `🔔 NEW ORDER (${unseenOrders.length})!` : baseTitle;
      }, 800);
    }

    // Persistent OS/Screen Notification (pops up on screen even when browser is minimized!)
    if ('Notification' in window && Notification.permission === 'granted' && newOrdersList[0]) {
      const o = newOrdersList[0];
      try {
        const notif = new Notification(`🔔 NEW ORDER ${o.id} — ${currentSettings.restaurantName || 'THE MARWAD RASOI'}`, {
          body: `${o.customer.name} (${o.customer.phone}) • ${formatMoney(o.total)}\nTap to open & accept order!`,
          requireInteraction: true,
          renotify: true,
          tag: 'marwad-new-order'
        });
        notif.onclick = () => {
          window.focus();
          notif.close();
        };
      } catch (_) {}
    }
  }

  function stopContinuousAlarm() {
    unseenOrders = [];
    alarmStartedAt = 0;
    ringCount = 0;
    if (alarmInterval) {
      clearInterval(alarmInterval);
      alarmInterval = null;
    }
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    if (titleFlashInterval) {
      clearInterval(titleFlashInterval);
      titleFlashInterval = null;
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    document.title = baseTitle;
    const banner = document.getElementById('newOrderBanner');
    if (banner) banner.style.display = 'none';
    const overlay = document.getElementById('swiggyAlertOverlay');
    if (overlay) overlay.style.display = 'none';
  }

  let isPolling = false;
  let lastOrdersSignature = '';

  async function pollOrdersNow() {
    if (!adminPin || isPolling) return;
    isPolling = true;
    const syncEl = document.getElementById('liveSyncStatus');
    try {
      const res = await api(`/api/orders?_t=${Date.now()}`, { cache: 'no-store' });
      const latestOrders = res.orders || [];
      const newlyArrived = latestOrders.filter((o) => !knownOrderIds.has(o.id));
      const newSig = JSON.stringify(latestOrders);

      if (syncEl) {
        syncEl.style.color = 'var(--veg)';
        syncEl.textContent = `🟢 Auto-Refresh Every 5s • Last synced: ${new Date().toLocaleTimeString()}`;
      }

      const currentDayKey = getISTDateKey();
      const dayChanged = currentDayKey !== lastRenderedDateKey;
      if (dayChanged) lastRenderedDateKey = currentDayKey;

      if (newlyArrived.length > 0) {
        newlyArrived.forEach((o) => knownOrderIds.add(o.id));
        currentOrders = latestOrders;
        lastOrdersSignature = newSig;
        renderOrders();
        startContinuousAlarm(newlyArrived);
        // Also refresh sales, customers, riders & tables in background
        Promise.all([
          api(`/api/sales?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => { currentSales = r.sales; renderSales(); }),
          api(`/api/customers?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => { currentCustomers = r.customers; renderCustomers(); }),
          api(`/api/riders?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => { currentRiders = r.riders; renderRiders(); }),
          api(`/api/tables?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => { currentTables = r.tables || []; renderTables(); })
        ]).catch(() => {});
      } else if (newSig !== lastOrdersSignature || dayChanged) {
        // Only re-render if owner is not currently interacting with a dropdown inside ordersList
        const activeTag = document.activeElement && document.activeElement.tagName;
        const editingDropdown = activeTag === 'SELECT' && document.getElementById('ordersList')?.contains(document.activeElement);
        currentOrders = latestOrders;
        lastOrdersSignature = newSig;
        if (!editingDropdown) renderOrders();
        api(`/api/riders?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => { currentRiders = r.riders; renderRiders(); }).catch(() => {});
      }
    } catch (_) {
      if (syncEl) {
        syncEl.style.color = '#b45309';
        syncEl.textContent = `🟡 Reconnecting... (retrying in 5s)`;
      }
    } finally {
      isPolling = false;
    }
  }

  function startOrderPolling() {
    if (pollInterval) clearInterval(pollInterval);
    lastOrdersSignature = JSON.stringify(currentOrders);
    const syncEl = document.getElementById('liveSyncStatus');
    if (syncEl) {
      syncEl.textContent = `🟢 Auto-Refresh Every 5s • Last synced: ${new Date().toLocaleTimeString()}`;
    }
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    if ('wakeLock' in navigator) {
      navigator.wakeLock.request('screen').catch(() => {});
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.setAdminPin === 'function') {
      try { window.AndroidBridge.setAdminPin(adminPin); } catch (_) {}
    }
    pollInterval = setInterval(pollOrdersNow, 5000);
  }

  // Immediately check for new orders when owner switches back from WhatsApp or wakes phone
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && adminPin) pollOrdersNow();
  });
  window.addEventListener('focus', () => {
    if (adminPin) pollOrdersNow();
  });

  const STATUS_LABELS = {
    pending_payment: '⏳ Pending Payment',
    payment_qr_sent: '📲 Payment QR Sent',
    paid: '✅ Paid & Confirmed',
    preparing: '👨‍🍳 Preparing',
    out_for_delivery: '🛵 Out for Delivery',
    delivered: '✅ Delivered',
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
      const err = new Error(data.error || 'Invalid PIN');
      err.statusCode = resp.status;
      throw err;
    }
    adminPin = pin;
    try { localStorage.setItem('qr_menu_admin_pin', pin); } catch (_) {}
    try { sessionStorage.setItem('qr_menu_admin_pin', pin); } catch (_) {}
    if (window.AndroidBridge && typeof window.AndroidBridge.setAdminPin === 'function') {
      try { window.AndroidBridge.setAdminPin(pin); } catch (_) {}
    }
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
    try { localStorage.removeItem('qr_menu_admin_pin'); } catch (_) {}
    try { sessionStorage.removeItem('qr_menu_admin_pin'); } catch (_) {}
    if (window.AndroidBridge && typeof window.AndroidBridge.setAdminPin === 'function') {
      try { window.AndroidBridge.setAdminPin(''); } catch (_) {}
    }
    adminPin = '';
    dashboardApp.style.display = 'none';
    loginScreen.style.display = 'flex';
    pinInput.value = '';
  });

  function updateOnlineToggleUI() {
    const btn = document.getElementById('onlineToggleBtn');
    if (!btn) return;
    const isOnline = currentSettings.isOnline !== false;
    if (isOnline) {
      btn.textContent = '🟢 Store: ONLINE';
      btn.style.background = '#15803d';
      btn.style.borderColor = '#4ade80';
      btn.style.color = '#fff';
    } else {
      btn.textContent = '🔴 Store: OFFLINE';
      btn.style.background = '#b91c1c';
      btn.style.borderColor = '#f87171';
      btn.style.color = '#fff';
    }
  }

  document.getElementById('onlineToggleBtn')?.addEventListener('click', async () => {
    const nextOnline = currentSettings.isOnline === false;
    try {
      const res = await api('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ isOnline: nextOnline })
      });
      currentSettings = res.settings;
      updateOnlineToggleUI();
      showToast(nextOnline ? '🟢 Restaurant is now ONLINE for customers!' : '🔴 Restaurant is now OFFLINE — customers see Closed banner');
    } catch (err) {
      alert(err.message);
    }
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
        id: 'ORD-TEST',
        total: 538,
        items: [
          { name: 'Paneer Tikka Platter', qty: 1, price: 249 },
          { name: 'Butter Paneer Masala', qty: 1, price: 289 }
        ],
        customer: { name: 'Rahul Sharma', phone: '+91 9876543210', address: 'Near Rangoli Garden, Jaipur' }
      }
    ]);
  });

  function acknowledgeOrdersAndOpenTab() {
    stopContinuousAlarm();
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => (p.style.display = 'none'));
    const ordTab = document.querySelector('.tab-btn[data-tab="orders"]');
    if (ordTab) ordTab.classList.add('active');
    const ordPanel = document.getElementById('tab-orders');
    if (ordPanel) ordPanel.style.display = 'block';
    showToast('Order accepted — alarm stopped');
  }

  document.getElementById('ackOrderBtn').addEventListener('click', acknowledgeOrdersAndOpenTab);
  document.getElementById('swiggyAcceptBtn').addEventListener('click', acknowledgeOrdersAndOpenTab);

  // Tabs Slider
  const navTrack = document.getElementById('adminNavTrack');
  document.getElementById('tabSlideLeft')?.addEventListener('click', () => {
    if (navTrack) navTrack.scrollBy({ left: -240, behavior: 'smooth' });
  });
  document.getElementById('tabSlideRight')?.addEventListener('click', () => {
    if (navTrack) navTrack.scrollBy({ left: 240, behavior: 'smooth' });
  });
  if (navTrack) {
    navTrack.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        navTrack.scrollBy({ left: e.deltaY, behavior: 'smooth' });
      }
    }, { passive: false });
  }

  function openAdminSection(tabName, fromReport = false) {
    document.querySelectorAll('.tab-panel').forEach((p) => (p.style.display = 'none'));
    const targetPanel = document.getElementById(`tab-${tabName}`);
    if (targetPanel) targetPanel.style.display = 'block';

    const backBar = document.getElementById('reportBackBar');
    if (backBar) backBar.style.display = fromReport ? 'block' : 'none';

    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    const activeTabKey = fromReport ? 'report' : tabName;
    const tabBtn = document.querySelector(`.tab-btn[data-tab="${activeTabKey}"]`);
    if (tabBtn) {
      tabBtn.classList.add('active');
      tabBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }

    if (tabName === 'qr') renderMenuQr();
    if (tabName === 'broadcast') renderBroadcastStudio();
    if (tabName === 'tables') {
      selectedTableNo = '';
      renderTables();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => openAdminSection(btn.dataset.tab, false));
  });

  document.querySelectorAll('[data-report-nav]').forEach((cardBtn) => {
    cardBtn.addEventListener('click', () => openAdminSection(cardBtn.dataset.reportNav, true));
  });

  document.getElementById('backToReportBtn')?.addEventListener('click', () => {
    openAdminSection('report', false);
  });

  // Load config + orders + sales + customers + riders + expenses + tables + network info
  async function loadAllData() {
    const [cfg, ordRes, salesRes, custRes, ridersRes, expRes, tblRes, netInfo] = await Promise.all([
      api('/api/config'),
      api('/api/orders'),
      api('/api/sales').catch(() => ({ sales: null })),
      api('/api/customers').catch(() => ({ customers: [] })),
      api('/api/riders').catch(() => ({ riders: [] })),
      api('/api/expenses').catch(() => ({ expenses: [], summary: null })),
      api('/api/tables').catch(() => ({ tables: [] })),
      fetch('/api/network-info').then((r) => r.json()).catch(() => ({}))
    ]);

    currentSettings = cfg.settings || {};
    currentMenu = cfg.menu || [];
    currentOrders = ordRes.orders || [];
    currentSales = salesRes.sales || null;
    currentCustomers = custRes.customers || [];
    currentRiders = ridersRes.riders || [];
    currentExpenses = expRes.expenses || [];
    currentExpenseSummary = expRes.summary || null;
    currentTables = tblRes.tables || [];

    const eDateInput = document.getElementById('eDate');
    const todayIso = (currentExpenseSummary && currentExpenseSummary.todayKey) || new Date().toISOString().slice(0, 10);
    if (eDateInput && !eDateInput.value) {
      eDateInput.value = todayIso;
    }
    const eMonthInput = document.getElementById('expenseFilterMonth');
    if (eMonthInput && !eMonthInput.value) {
      eMonthInput.value = todayIso.slice(0, 7);
    }

    document.getElementById('dashRestName').textContent = currentSettings.restaurantName || 'Restaurant';
    updateOnlineToggleUI();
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
    renderTables();
    renderRiders();
    renderSales();
    renderExpenses();
    renderCustomers();
    renderAdminMenu();
    renderMenuQr();

    // Seed known orders and start 5-second live polling for continuous alarm
    knownOrderIds = new Set(currentOrders.map((o) => o.id));
    startOrderPolling();
  }

  // ===== ORDERS =====
  let orderQueueFilter = 'pending';

  function renderOrders() {
    const container = document.getElementById('ordersList');
    const ridersStrip = document.getElementById('activeRidersStrip');
    const filterBar = document.getElementById('orderQueueFilters');

    // Auto-clear daily: only show TODAY's (IST) orders in the live Orders tab;
    // all previous days' orders stay permanently recorded in Daily Sales, Customers & Rider Reports!
    const todayKey = getISTDateKey();
    lastRenderedDateKey = todayKey;
    const todayOrders = currentOrders.filter((o) => {
      const orderDay = o.dateKey || getISTDateKey(o.createdAt);
      if (orderDay === todayKey) return true;
      // Keep upcoming Bulk / Party Pre-Bookings visible until their scheduled delivery date passes!
      if (o.isBulkOrder && o.scheduledDeliveryAt && o.status !== 'delivered' && o.status !== 'cancelled') {
        const schedDay = getISTDateKey(o.scheduledDeliveryAt);
        if (schedDay >= todayKey) return true;
      }
      return false;
    });

    // 1. Live Multi-Rider Tracking Strip (track 5-10 active riders at a glance!)
    if (ridersStrip) {
      const activeDeliveries = todayOrders.filter(
        (o) => o.delivery && o.status !== 'delivered' && o.status !== 'cancelled' && o.delivery.trackingActive !== false
      );
      if (activeDeliveries.length > 0) {
        ridersStrip.style.display = 'block';
        ridersStrip.innerHTML = `
          <div class="card" style="background:#f0f9ff;border:1.5px solid #38bdf8;padding:12px 14px;margin-bottom:0;">
            <div style="font-size:0.78rem;font-weight:800;color:#0369a1;text-transform:uppercase;margin-bottom:8px;">
              🗺️ Live Active Riders (${activeDeliveries.length} on delivery)
            </div>
            <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:2px;">
              ${activeDeliveries
                .map((o) => {
                  const d = o.delivery;
                  const hasGps = d.riderLocation && d.riderLocation.lat;
                  const mapLink = hasGps
                    ? `https://maps.google.com/?q=${d.riderLocation.lat},${d.riderLocation.lng}`
                    : '';
                  return `
                    <div style="background:#fff;border:1px solid #bae6fd;border-radius:10px;padding:8px 10px;min-width:195px;flex-shrink:0;font-size:0.8rem;">
                      <div style="font-weight:800;color:var(--text);">🛵 ${escapeHtml(d.riderName)} • ${escapeHtml(o.id)}</div>
                      <div style="font-size:0.74rem;color:var(--text-muted);margin:2px 0 6px;">
                        ${d.pickedUpAt ? '🟢 Out for Drop' : '⏳ At Restaurant (Pickup)'}
                      </div>
                      <div style="display:flex;gap:6px;">
                        ${
                          hasGps
                            ? `<a href="${mapLink}" target="_blank" rel="noopener" class="btn-primary" style="padding:4px 8px;font-size:0.74rem;">📍 Track Live</a>`
                            : `<span style="font-size:0.72rem;color:#b45309;font-weight:700;">📡 Waiting GPS</span>`
                        }
                        <a href="tel:${escapeHtml(d.riderPhone)}" class="btn-secondary" style="padding:4px 8px;font-size:0.74rem;">📞 Call</a>
                      </div>
                    </div>`;
                })
                .join('')}
            </div>
          </div>`;
      } else {
        ridersStrip.style.display = 'none';
      }
    }

    // 2. Order Queue Filter Pills with Live Counts (Today Only)
    const counts = {
      pending: todayOrders.filter((o) => ['pending_payment', 'payment_qr_sent', 'paid'].includes(o.status)).length,
      kitchen: todayOrders.filter((o) => o.status === 'preparing').length,
      delivery: todayOrders.filter((o) => o.status === 'out_for_delivery').length,
      delivered: todayOrders.filter((o) => o.status === 'delivered').length,
      all: todayOrders.length
    };

    // Badge shows only active open orders (New + Kitchen + Out for Delivery)
    const activeOpenCount = counts.pending + counts.kitchen + counts.delivery;
    document.getElementById('orderCountBadge').textContent = activeOpenCount;

    if (filterBar) {
      const pills = [
        { k: 'pending', label: `🔴 New Orders (${counts.pending})` },
        { k: 'kitchen', label: `👨‍🍳 In Kitchen (${counts.kitchen})` },
        { k: 'delivery', label: `🛵 Out for Delivery (${counts.delivery})` },
        { k: 'delivered', label: `✅ Delivered (${counts.delivered})` },
        { k: 'all', label: `📋 All Today (${counts.all})` }
      ];
      filterBar.innerHTML =
        `<div style="width:100%;font-size:0.75rem;color:var(--text-muted);margin-bottom:6px;">
          📅 Today's Orders (<strong>${escapeHtml(todayKey)}</strong>) • Auto-clears every morning at 12:00 AM (past orders are saved in <strong>📊 Report → Daily Sales</strong>)
        </div>` +
        pills
          .map(
            (p) =>
              `<button type="button" class="cat-pill ${orderQueueFilter === p.k ? 'active' : ''}" data-oqueue="${p.k}">${p.label}</button>`
          )
          .join('');
      filterBar.querySelectorAll('[data-oqueue]').forEach((b) =>
        b.addEventListener('click', () => {
          orderQueueFilter = b.dataset.oqueue;
          renderOrders();
        })
      );
    }

    if (todayOrders.length === 0) {
      container.innerHTML = `
        <div class="card" style="text-align:center;padding:42px 20px;color:var(--text-muted);">
          <div style="font-size:2.4rem;margin-bottom:8px;">☀️</div>
          <h3>Fresh Day — No orders yet today (${escapeHtml(todayKey)})</h3>
          <p style="font-size:0.88rem;margin-top:4px;">New orders placed today will appear here automatically. Previous days' orders are permanently saved in <strong>📊 Report → Daily Sales</strong>.</p>
        </div>`;
      return;
    }

    const visibleOrders = todayOrders.filter((o) => {
      if (orderQueueFilter === 'pending') return ['pending_payment', 'payment_qr_sent', 'paid'].includes(o.status);
      if (orderQueueFilter === 'kitchen') return o.status === 'preparing';
      if (orderQueueFilter === 'delivery') return o.status === 'out_for_delivery';
      if (orderQueueFilter === 'delivered') return o.status === 'delivered';
      return true;
    });

    if (visibleOrders.length === 0) {
      const emptyMsg =
        orderQueueFilter === 'pending'
          ? '✅ All caught up! No new/pending orders right now.'
          : orderQueueFilter === 'kitchen'
            ? '👨‍🍳 No orders currently being prepared in kitchen.'
            : orderQueueFilter === 'delivery'
              ? '🛵 No orders currently out for delivery.'
              : orderQueueFilter === 'delivered'
                ? '📦 No delivered orders yet today.'
                : 'No orders in this queue right now.';
      container.innerHTML = `<div class="card" style="text-align:center;padding:28px 16px;color:var(--text-muted);">${emptyMsg}</div>`;
      return;
    }

    container.innerHTML = visibleOrders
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

        const isDineIn =
          order.orderType === 'dine_in' ||
          order.orderType === 'dine_in_kot' ||
          Boolean(order.tableNo) ||
          String(order.id || '').startsWith('KOT-') ||
          String(order.id || '').startsWith('TBL-') ||
          String(order.customer?.address || '').includes('DINE-IN');
        const isKot = order.orderType === 'dine_in_kot' || String(order.id || '').startsWith('KOT-');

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
                ${isDineIn ? `<span style="background:#ffedd5;color:#c2410c;padding:3px 9px;border-radius:999px;font-size:0.74rem;font-weight:800;margin-left:6px;">${isKot ? '👨‍🍳 Kitchen KOT' : '🪑 Dine-In'}</span>` : ''}
                <span class="status-badge status-${escapeHtml(order.status)}" style="margin-left:6px;">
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
              <div><strong>${isDineIn ? '🪑 Guest / Table:' : '👤 Customer:'}</strong> ${escapeHtml(order.customer.name)}</div>
              ${
                !isDineIn || (order.customer.phone && order.customer.phone !== 'Dine-In')
                  ? `<div><strong>📞 Contact No:</strong> <a href="tel:${escapeHtml(order.customer.phone)}" style="font-weight:700;">${escapeHtml(order.customer.phone)}</a></div>`
                  : ''
              }
              <div style="grid-column:1 / -1;">
                <strong>${isDineIn ? '🪑 Table:' : '🏠 Address:'}</strong> ${escapeHtml(order.customer.address)}
              </div>
              ${
                !isDineIn
                  ? `<div style="grid-column:1 / -1;"><strong>🗺️ Location:</strong> ${locHtml}</div>`
                  : ''
              }
              ${
                order.isBulkOrder
                  ? `<div style="grid-column:1 / -1;background:#faf5ff;border:1.5px solid #a855f7;border-radius:10px;padding:9px 12px;color:#581c87;margin-bottom:4px;">
                      <div style="font-weight:900;font-size:0.86rem;">🎉 BULK / PARTY PRE-BOOKING</div>
                      <div style="font-size:0.82rem;margin-top:3px;">
                        <strong>📅 Required Delivery:</strong> ${order.scheduledDeliveryAt ? new Date(order.scheduledDeliveryAt).toLocaleString('en-IN') : 'Scheduled'}
                      </div>
                      <div style="font-size:0.82rem;margin-top:2px;">
                        <strong>💳 80% Advance:</strong> ${formatMoney(order.advanceAmount)} &nbsp;•&nbsp; <strong>💵 20% Balance on Delivery:</strong> ${formatMoney(order.balanceAmount)}
                      </div>
                    </div>`
                  : ''
              }
              ${
                order.customer.notes
                  ? `<div style="grid-column:1 / -1;"><strong>📝 Notes:</strong> ${escapeHtml(order.customer.notes)}</div>`
                  : ''
              }
            </div>

            <div style="margin-bottom:14px;padding:0 4px;">
              ${itemsHtml}
              ${
                !isDineIn
                  ? `<div style="display:flex;justify-content:space-between;font-size:0.84rem;color:var(--text-muted);margin-top:4px;border-top:1px dashed var(--border);padding-top:6px;">
                      <span>Customer Delivery</span>
                      <span style="color:var(--veg);font-weight:700;">FREE</span>
                    </div>
                    <div style="display:flex;justify-content:space-between;font-size:0.82rem;color:#0369a1;font-weight:700;margin-top:3px;">
                      <span>🛵 Rider Delivery Charge ${order.customer.distanceKm != null ? `(${Number(order.customer.distanceKm).toFixed(1)} km)` : ''}</span>
                      <span>${formatMoney(order.delivery?.riderFee ?? order.riderPayout ?? 40)}</span>
                    </div>`
                  : ''
              }
              ${
                order.discount > 0 && order.appliedCoupon
                  ? `<div style="display:flex;justify-content:space-between;font-size:0.84rem;color:#15803d;font-weight:700;margin-top:4px;">
                      <span>🎁 Coupon (${escapeHtml(order.appliedCoupon.code)} • excl. Mutton)</span>
                      <span>−${formatMoney(order.discount)}</span>
                    </div>`
                  : ''
              }
            </div>

            ${isDineIn ? '' : renderOrderDeliveryBox(order)}

            <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                ${
                  ['pending_payment', 'payment_qr_sent', 'paid'].includes(order.status) && !isKot
                    ? `<button type="button" class="btn-primary" style="padding:9px 14px;font-size:0.86rem;" data-send-kitchen="${escapeHtml(order.id)}">
                        👨‍🍳 Send to Kitchen
                      </button>`
                    : ''
                }
                ${
                  isKot
                    ? `<span style="font-size:0.82rem;color:var(--text-muted);font-weight:700;">🍽️ Dine-In Kitchen Ticket — Settle bill in 🪑 Tables</span>`
                    : `<button type="button" class="btn-whatsapp" style="width:auto;padding:9px 14px;font-size:0.86rem;" data-payqr="${escapeHtml(order.id)}">
                        💳 Share Payment QR on WhatsApp
                      </button>`
                }
                ${
                  !isDineIn && order.status === 'delivered' && order.rewardCoupon && order.rewardCoupon.code
                    ? `<button type="button" class="btn-secondary" style="padding:9px 12px;font-size:0.82rem;background:#fffbeb;border-color:#d4a02a;color:#92400e;font-weight:800;" data-send-scratch="${escapeHtml(order.id)}">
                        🎁 Send Scratch Card (${escapeHtml(order.rewardCoupon.code)})
                      </button>`
                    : ''
                }
              </div>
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

    container.querySelectorAll('[data-send-scratch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const order = currentOrders.find((o) => o.id === btn.dataset.sendScratch);
        if (!order || !order.rewardCoupon || !order.rewardCoupon.code) return;
        const phone = normalizeWaPhone(order.customer.phone);
        const baseUrl = currentSettings.publicMenuUrl || window.location.origin;
        const scratchUrl = `${baseUrl.replace(/\/$/, '')}/scratch.html?code=${encodeURIComponent(order.rewardCoupon.code)}`;
        const msg =
          `🎁✨ *Thank you for ordering from ${currentSettings.restaurantName || 'THE MARWAR RASOI'}!*\n\n` +
          `Dear ${order.customer.name},\n\n` +
          `You've unlocked a *Royal Scratch Card Reward* for your next delivery order! 🎊\n\n` +
          `👉 *Tap to Scratch & Reveal Your Coupon:*\n${scratchUrl}\n\n` +
          `_(Valid on non-Mutton items • Min order ₹${order.rewardCoupon.minOrder || 499})_`;
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
      });
    });

    container.querySelectorAll('[data-send-kitchen]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const orderId = btn.dataset.sendKitchen;
        try {
          const res = await api(`/api/orders/${encodeURIComponent(orderId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'preparing' })
          });
          const idx = currentOrders.findIndex((o) => o.id === orderId);
          if (idx >= 0) currentOrders[idx] = res.order;
          renderOrders();
          showToast(`👨‍🍳 ${orderId} sent to Kitchen & riders alerted!`);
        } catch (err) {
          alert(err.message);
        }
      });
    });

    container.querySelectorAll('[data-goto-riders]').forEach((btn) => {
      btn.addEventListener('click', () => openAdminSection('riders', true));
    });

    container.querySelectorAll('[data-broadcast-btn]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const orderId = btn.dataset.broadcastBtn;
        const activeCount = currentRiders.filter((r) => r.active !== false).length;
        if (activeCount === 0) {
          if (confirm('No delivery riders are registered yet.\n\nTap OK to open Rider Registration and add your riders now!')) {
            openAdminSection('riders', true);
          }
          return;
        }
        try {
          const res = await api(`/api/orders/${encodeURIComponent(orderId)}/broadcast-riders`, { method: 'POST' });
          const idx = currentOrders.findIndex((o) => o.id === orderId);
          if (idx >= 0) currentOrders[idx] = res.order;
          renderOrders();
          showToast(`📢 Food Ready Alert sent to all ${activeCount} registered rider(s) for ${orderId}! First to accept gets the ride.`);
        } catch (err) {
          alert(err.message);
        }
      });
    });

    container.querySelectorAll('[data-assign-btn]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const orderId = btn.dataset.assignBtn;
        const sel = container.querySelector(`[data-rider-select="${orderId}"]`);
        const riderId = sel ? sel.value : '';
        if (!riderId) return showToast('Please select a rider first');
        try {
          const res = await api(`/api/orders/${encodeURIComponent(orderId)}/assign-rider`, {
            method: 'POST',
            body: JSON.stringify({ riderId })
          });
          const idx = currentOrders.findIndex((o) => o.id === orderId);
          if (idx >= 0) currentOrders[idx] = res.order;
          renderOrders();
          showToast(`Rider assigned to ${orderId} — OTPs generated!`);
        } catch (err) {
          alert(err.message);
        }
      });
    });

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

    container.querySelectorAll('[data-copy-rider]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const order = currentOrders.find((o) => o.id === btn.dataset.copyRider);
        if (!order || !order.delivery) return;
        const deliv = order.delivery;
        const baseUrl = (currentSettings.publicMenuUrl || location.origin).replace(/\/+$/, '');
        const riderPortalUrl = `${baseUrl}/rider.html?order=${encodeURIComponent(order.id)}`;
        const custLoc = order.customer.locationUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.customer.address)}`;
        const msg = [
          `🛵 *NEW DELIVERY — ${currentSettings.restaurantName || 'Restaurant'}*`,
          `🆔 *Order ID:* ${order.id}`,
          `💰 *Delivery Payout:* ${formatMoney(deliv.riderFee)}`,
          ``,
          `👤 *CUSTOMER DETAILS:*`,
          `• *Name:* ${order.customer.name}`,
          `• *Contact No:* ${order.customer.phone}`,
          `• *Address:* ${order.customer.address}`,
          `• *Customer Location:* ${custLoc}`,
          ``,
          `📍 *OPEN LIVE TRACKING & ENTER OTPs HERE:*`,
          riderPortalUrl
        ].join('\n');
        copyTextToClipboard(msg, 'Rider delivery details copied! Paste in WhatsApp.');
      });
    });

    container.querySelectorAll('[data-copy-otp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const order = currentOrders.find((o) => o.id === btn.dataset.copyOtp);
        if (!order || !order.delivery) return;
        const deliv = order.delivery;
        const msg = [
          `🛵 *Your Order ${order.id} from ${currentSettings.restaurantName || 'Restaurant'} is Confirmed!*`,
          `👤 *Delivery Rider:* ${deliv.riderName} (${deliv.riderPhone})`,
          `🔐 *Your 4-Digit Delivery OTP:* *${deliv.dropOtp}*`,
          `Please share this OTP with the rider ONLY when you receive your food.`
        ].join('\n');
        copyTextToClipboard(msg, 'Customer Drop OTP copied! Paste in WhatsApp.');
      });
    });
  }

  function normalizeWaPhone(raw) {
    let d = cleanPhone(raw);
    if (d.startsWith('00')) d = d.slice(2);
    if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    if (d.length === 13 && d.startsWith('910')) d = '91' + d.slice(3);
    if (d.length === 10) d = '91' + d;
    return d;
  }

  function buildWaHref(phone, text) {
    const p = normalizeWaPhone(phone);
    return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
  }

  function copyTextToClipboard(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(label || 'Copied to clipboard!')).catch(() => fallbackCopy(text, label));
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(label || 'Copied to clipboard!');
    } catch (_) {
      prompt('Copy message:', text);
    }
    document.body.removeChild(ta);
  }

  function renderOrderDeliveryBox(order) {
    const activeRiders = currentRiders.filter((r) => r.active !== false);
    const deliv = order.delivery;
    const baseUrl = (currentSettings.publicMenuUrl || location.origin).replace(/\/+$/, '');

    if (!deliv) {
      const isPreparing = order.status === 'preparing';
      const isBroadcasting = Boolean(order.riderBroadcast || order.status === 'paid' || order.status === 'preparing');
      const opts = activeRiders
        .map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)} (${escapeHtml(r.phone)} • ${formatMoney(r.feePerDelivery)}/del)</option>`)
        .join('');

      return `
        <div style="background:${isPreparing ? '#fff7ed' : '#f8fafc'};border:${isPreparing ? '1.5px solid #fb923c' : '1px solid var(--border)'};border-radius:10px;padding:11px 12px;margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <div style="font-size:0.83rem;font-weight:800;color:${isPreparing ? '#9a3412' : 'var(--text)'};">
              ${
                activeRiders.length === 0
                  ? '🛵 Dispatch to Delivery Riders (0 riders registered yet)'
                  : isBroadcasting
                    ? `📢 <span style="color:#c2410c;">Order Ready / Alerting All ${activeRiders.length} Registered Rider(s) — First to Accept Gets Ride!</span>`
                    : `🛵 Dispatch to All ${activeRiders.length} Registered Delivery Riders`
              }
            </div>
            <button type="button" class="btn-primary" style="padding:8px 14px;font-size:0.82rem;font-weight:800;" data-broadcast-btn="${escapeHtml(order.id)}">
              📢 ${isPreparing ? 'Send Alert to All Riders' : isBroadcasting ? 'Re-Alert All Riders' : 'Alert All Riders'} (${activeRiders.length})
            </button>
          </div>
          ${
            activeRiders.length === 0
              ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:0.8rem;color:#9a3412;">
                  <span>Add your delivery riders under <strong>📊 Report → 🛵 Rider Registration</strong> so they receive live alerts.</span>
                  <button type="button" class="btn-secondary" style="padding:5px 10px;font-size:0.78rem;" data-goto-riders="1">➕ Register Rider →</button>
                </div>`
              : `<div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <select data-rider-select="${escapeHtml(order.id)}" style="flex:1;min-width:170px;padding:7px 10px;font-size:0.84rem;">
                    <option value="">-- Or Manually Assign Specific Rider --</option>
                    ${opts}
                  </select>
                  <button type="button" class="btn-secondary" style="padding:7px 12px;font-size:0.82rem;" data-assign-btn="${escapeHtml(order.id)}">
                    Assign
                  </button>
                </div>`
          }
        </div>`;
    }

    const riderPortalUrl = `${baseUrl}/rider.html?order=${encodeURIComponent(order.id)}`;
    const custLoc = order.customer.locationUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.customer.address)}`;

    const riderWaMsg = [
      `🛵 *NEW DELIVERY — ${currentSettings.restaurantName || 'Restaurant'}*`,
      `🆔 *Order ID:* ${order.id}`,
      `💰 *Delivery Payout:* ${formatMoney(deliv.riderFee)}`,
      ``,
      `👤 *CUSTOMER DETAILS:*`,
      `• *Name:* ${order.customer.name}`,
      `• *Contact No:* ${order.customer.phone}`,
      `• *Address:* ${order.customer.address}`,
      `• *Customer Location:* ${custLoc}`,
      ``,
      `📍 *OPEN LIVE TRACKING & ENTER OTPs HERE:*`,
      riderPortalUrl,
      ``,
      `1️⃣ Collect food & enter *Pickup OTP* from restaurant.`,
      `2️⃣ Deliver to customer & enter *Customer Drop OTP* to close delivery.`
    ].join('\n');

    const custOtpWaMsg = [
      `🛵 *Your Order ${order.id} from ${currentSettings.restaurantName || 'Restaurant'} is Confirmed!*`,
      ``,
      `👤 *Delivery Rider:* ${deliv.riderName} (${deliv.riderPhone})`,
      `🔐 *Your 4-Digit Delivery OTP:* *${deliv.dropOtp}*`,
      ``,
      `Please share this OTP with the rider ONLY when you receive your food.`
    ].join('\n');

    let trackHtml = '';
    if (order.status === 'delivered' || deliv.deliveredAt || deliv.trackingActive === false) {
      trackHtml = `<span style="color:var(--veg);font-weight:800;">✅ Delivered &amp; Live Tracking Closed</span>`;
    } else if (deliv.riderLocation && deliv.riderLocation.lat) {
      const rMapUrl = `https://maps.google.com/?q=${deliv.riderLocation.lat},${deliv.riderLocation.lng}`;
      const ago = new Date(deliv.riderLocation.updatedAt).toLocaleTimeString();
      trackHtml = `
        <span style="color:#16a34a;font-weight:800;">🟢 Live Tracking Active (${ago})</span>
        &nbsp;•&nbsp;
        <a href="${rMapUrl}" target="_blank" rel="noopener" style="color:#0284c7;font-weight:800;text-decoration:underline;">📍 Track Rider Live on Map ↗</a>
      `;
    } else {
      trackHtml = `<span style="color:#b45309;font-weight:700;">📡 Waiting for rider to open tracking link &amp; share GPS</span>`;
    }

    const riderObj = currentRiders.find((r) => r.id === deliv.riderId);
    const vehicleStr = riderObj && riderObj.vehicleNo ? ` • 🏍️ ${escapeHtml(riderObj.vehicleNo)}` : '';
    const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');
    const isDelivered = order.status === 'delivered' || Boolean(deliv.deliveredAt);
    const isPickedUp = Boolean(deliv.pickedUpAt) || isDelivered;

    return `
      <div style="background:#f0f9ff;border:1.5px solid ${isDelivered ? '#86efac' : '#7dd3fc'};border-radius:12px;padding:12px;margin-bottom:12px;font-size:0.85rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          <div>
            <strong>🛵 Delivery Partner:</strong> ${escapeHtml(deliv.riderName)}
            (<a href="tel:${escapeHtml(deliv.riderPhone)}" style="font-weight:700;">📞 ${escapeHtml(deliv.riderPhone)}</a>)${vehicleStr}
            • Payout: <strong>${formatMoney(deliv.riderFee)}</strong>
          </div>
          <div>${trackHtml}</div>
        </div>

        <!-- Live 3-Step Delivery Timeline (Accepted -> Picked Up -> Delivered) -->
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px;text-align:center;">
          <div style="background:#dcfce7;border:1px solid #86efac;color:#166534;border-radius:8px;padding:6px 4px;font-size:0.74rem;">
            <div style="font-weight:800;">✅ 1. Accepted</div>
            <div>${fmtTime(deliv.assignedAt) || 'Done'}</div>
          </div>
          <div style="background:${isPickedUp ? '#dcfce7' : '#fff'};border:1px solid ${isPickedUp ? '#86efac' : '#bae6fd'};color:${isPickedUp ? '#166534' : '#64748b'};border-radius:8px;padding:6px 4px;font-size:0.74rem;">
            <div style="font-weight:800;">${isPickedUp ? '✅' : '⏳'} 2. Picked Up</div>
            <div>${deliv.pickedUpAt ? fmtTime(deliv.pickedUpAt) : isDelivered ? 'Done' : 'At Restaurant'}</div>
          </div>
          <div style="background:${isDelivered ? '#dcfce7' : '#fff'};border:1px solid ${isDelivered ? '#86efac' : '#bae6fd'};color:${isDelivered ? '#166534' : '#64748b'};border-radius:8px;padding:6px 4px;font-size:0.74rem;">
            <div style="font-weight:800;">${isDelivered ? '🎉' : '🛵'} 3. Delivered</div>
            <div>${deliv.deliveredAt ? fmtTime(deliv.deliveredAt) : isPickedUp ? 'On the way' : 'Pending'}</div>
          </div>
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <div style="background:#fff;border:1px solid #bae6fd;border-radius:8px;padding:6px 10px;">
            🔐 <strong>Pickup OTP (Restaurant):</strong>
            <span style="font-size:1rem;font-weight:900;color:var(--primary);letter-spacing:2px;">${escapeHtml(deliv.pickupOtp)}</span>
            ${deliv.pickedUpAt ? ' <span style="color:var(--veg);font-weight:700;">✓ Verified</span>' : ''}
          </div>
          <div style="background:#fff;border:1px solid #bae6fd;border-radius:8px;padding:6px 10px;">
            🔐 <strong>Drop OTP (Customer):</strong>
            <span style="font-size:1rem;font-weight:900;color:#0284c7;letter-spacing:2px;">${escapeHtml(deliv.dropOtp)}</span>
            ${deliv.deliveredAt ? ' <span style="color:var(--veg);font-weight:700;">✓ Verified</span>' : ''}
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a href="${buildWaHref(deliv.riderPhone, riderWaMsg)}" target="_blank" rel="noopener" class="btn-primary" style="padding:7px 12px;font-size:0.82rem;">
            📲 Send Order, Location &amp; Tracking Link to Rider
          </a>
          <button type="button" class="btn-secondary" style="padding:7px 12px;font-size:0.82rem;" data-copy-rider="${escapeHtml(order.id)}">
            📋 Copy Rider Details
          </button>
          <a href="${buildWaHref(order.customer.phone, custOtpWaMsg)}" target="_blank" rel="noopener" class="btn-secondary" style="padding:7px 12px;font-size:0.82rem;">
            🔐 Send Drop OTP to Customer
          </a>
          <button type="button" class="btn-secondary" style="padding:7px 12px;font-size:0.82rem;" data-copy-otp="${escapeHtml(order.id)}">
            📋 Copy Drop OTP
          </button>
        </div>
      </div>
    `;
  }

  // ===== SIMPLE WAITER TABLES POS (ONLY TABLES -> TAP TABLE -> SIMPLE MENU) =====
  function renderTables() {
    const gridView = document.getElementById('tablesGridView');
    const grid = document.getElementById('tablesGrid');
    const panel = document.getElementById('selectedTablePanel');
    const badge = document.getElementById('occupiedTablesBadge');
    if (!grid || !panel) return;

    const occupiedCount = currentTables.filter((t) => t.status === 'occupied' || (t.items && t.items.length > 0)).length;
    if (badge) badge.textContent = occupiedCount;

    // Screen 1: Show ONLY Tables Grid when no table is selected
    if (!selectedTableNo) {
      if (gridView) gridView.style.display = 'block';
      panel.style.display = 'none';
      grid.innerHTML = currentTables
        .map((t) => {
          const isOcc = t.status === 'occupied' || (t.items && t.items.length > 0);
          const qtySum = (t.items || []).reduce((s, i) => s + Number(i.qty || 0), 0);
          return `
            <button type="button" data-select-table="${escapeHtml(t.tableNo)}"
              style="text-align:center;padding:18px 12px;border-radius:16px;border:2px solid ${isOcc ? '#fb923c' : 'var(--border)'};background:${isOcc ? '#fff7ed' : '#fff'};box-shadow:var(--shadow-sm);">
              <div style="font-size:1.55rem;margin-bottom:4px;">🪑</div>
              <div style="font-weight:900;font-size:1.05rem;color:var(--text);">Table ${escapeHtml(t.tableNo)}</div>
              <div style="font-size:0.82rem;font-weight:800;margin-top:5px;color:${isOcc ? '#c2410c' : 'var(--veg)'};">
                ${isOcc ? formatMoney(t.subtotal) : 'Available'}
              </div>
              ${isOcc ? `<div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px;">${qtySum} items</div>` : ''}
            </button>`;
        })
        .join('');

      grid.querySelectorAll('[data-select-table]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedTableNo = btn.dataset.selectTable;
          waiterMenuSearch = '';
          waiterMenuCat = 'All';
          renderTables();
        });
      });
      return;
    }

    // Screen 2: Selected Table -> Simple Menu List + Live Synced Table Bill
    const activeTable = currentTables.find((t) => String(t.tableNo) === String(selectedTableNo));
    if (!activeTable) {
      selectedTableNo = '';
      renderTables();
      return;
    }

    if (gridView) gridView.style.display = 'none';
    panel.style.display = 'block';

    const qtyById = new Map();
    (activeTable.items || []).forEach((i) => qtyById.set(i.id, Number(i.qty || 0)));

    const availMenu = currentMenu.filter((m) => m.available !== false);
    const cats = ['All', ...new Set(availMenu.map((m) => m.category))];
    const q = waiterMenuSearch.trim().toLowerCase();
    const filteredMenu = availMenu.filter((m) => {
      if (waiterMenuCat !== 'All' && m.category !== waiterMenuCat) return false;
      if (q && !m.name.toLowerCase().includes(q)) return false;
      return true;
    });

    const catPillsHtml = cats
      .map(
        (c) =>
          `<button type="button" class="cat-pill ${waiterMenuCat === c ? 'active' : ''}" data-wcat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
      )
      .join('');

    const menuRowsHtml = filteredMenu.length
      ? filteredMenu
          .map((m) => {
            const qty = qtyById.get(m.id) || 0;
            const ctrl =
              qty === 0
                ? `<button type="button" class="btn-add btn-add-sm" data-w-add="${escapeHtml(m.id)}">+ ADD</button>`
                : `<div class="qty-stepper qty-stepper-sm">
                    <button type="button" data-w-dec="${escapeHtml(m.id)}">−</button>
                    <span>${qty}</span>
                    <button type="button" data-w-inc="${escapeHtml(m.id)}">+</button>
                  </div>`;
            return `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 4px;border-bottom:1px solid var(--border);">
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;align-items:center;gap:6px;font-weight:700;font-size:0.92rem;">
                    <span class="diet-icon ${m.isVeg ? '' : 'nonveg'}"></span>
                    <span>${escapeHtml(m.name)}</span>
                  </div>
                  <div style="font-size:0.84rem;font-weight:800;color:var(--primary);margin-top:2px;">${formatMoney(m.price)}</div>
                </div>
                ${ctrl}
              </div>`;
          })
          .join('')
      : `<p style="text-align:center;color:var(--text-muted);padding:24px 0;">No items found.</p>`;

    const unsentCount = (activeTable.items || []).reduce((s, i) => s + Math.max(0, Number(i.qty || 0) - Number(i.sentQty || 0)), 0);

    const orderedSummaryHtml =
      activeTable.items && activeTable.items.length > 0
        ? `
          <div class="card" style="background:var(--gold-soft);border:1.5px solid var(--gold);margin-bottom:12px;padding:12px 14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong style="font-size:0.92rem;">🧾 Table ${escapeHtml(activeTable.tableNo)} Order (${activeTable.items.reduce((s, i) => s + Number(i.qty || 0), 0)} items)</strong>
              <strong style="font-size:1.1rem;color:var(--primary);">${formatMoney(activeTable.subtotal)}</strong>
            </div>
            ${activeTable.items
              .map((i) => {
                const sent = Number(i.sentQty || 0);
                const pending = Math.max(0, Number(i.qty || 0) - sent);
                const statusTag =
                  pending === 0
                    ? `<span style="font-size:0.7rem;background:#dcfce7;color:#166534;padding:1px 6px;border-radius:999px;margin-left:5px;font-weight:700;">✓ Kitchen</span>`
                    : `<span style="font-size:0.7rem;background:#ffedd5;color:#c2410c;padding:1px 6px;border-radius:999px;margin-left:5px;font-weight:700;">+${pending} New</span>`;
                return `
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.84rem;padding:4px 0;border-bottom:1px dashed #e6cfa0;">
                <span>${escapeHtml(i.name)} × <strong>${i.qty}</strong>${statusTag}</span>
                <div style="display:flex;align-items:center;gap:8px;">
                  <strong>${formatMoney(i.price * i.qty)}</strong>
                  <button type="button" data-w-rem="${escapeHtml(i.id)}" style="color:var(--nonveg);font-weight:800;font-size:0.82rem;">✕</button>
                </div>
              </div>`;
              })
              .join('')}
            <div style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin-top:10px;flex-wrap:wrap;">
              <button type="button" id="sendKitchenBtn" class="btn-primary" style="padding:9px 14px;font-size:0.86rem;${unsentCount === 0 ? 'opacity:0.65;' : ''}">
                ${unsentCount > 0 ? `👨‍🍳 Send ${unsentCount} to Kitchen` : '✅ All Sent to Kitchen'}
              </button>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <select id="tablePayMode" style="width:auto;padding:7px 10px;font-size:0.84rem;">
                  <option value="Cash">💵 Cash</option>
                  <option value="UPI">📱 UPI</option>
                  <option value="Card">💳 Card</option>
                </select>
                <button type="button" id="settleTableBtn" class="btn-whatsapp" style="width:auto;padding:9px 15px;font-size:0.86rem;">
                  ✅ Settle Bill (${formatMoney(activeTable.subtotal)})
                </button>
              </div>
            </div>
          </div>`
        : '';

    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
        <button type="button" id="backToTablesBtn" class="btn-secondary" style="padding:8px 13px;">← Tables</button>
        <div style="font-weight:900;font-size:1.15rem;">🪑 Table ${escapeHtml(activeTable.tableNo)}</div>
        <div style="font-weight:900;font-size:1.05rem;color:var(--primary);">${formatMoney(activeTable.subtotal)}</div>
      </div>

      ${orderedSummaryHtml}

      <div class="card" style="padding:14px;">
        <input type="search" id="waiterMenuSearchInput" placeholder="Search dish..." value="${escapeHtml(waiterMenuSearch)}" style="margin-bottom:10px;" />
        <div class="category-pills" style="margin-bottom:10px;">${catPillsHtml}</div>
        <div>${menuRowsHtml}</div>
      </div>
    `;

    async function sendWaiterAction(body) {
      const res = await api(`/api/tables/${encodeURIComponent(activeTable.tableNo)}/waiter-update`, {
        method: 'POST',
        body: JSON.stringify(body)
      });
      const idx = currentTables.findIndex((t) => String(t.tableNo) === String(activeTable.tableNo));
      if (idx >= 0) currentTables[idx] = res.table;
      renderTables();
    }

    document.getElementById('backToTablesBtn')?.addEventListener('click', () => {
      selectedTableNo = '';
      renderTables();
    });

    const sInput = document.getElementById('waiterMenuSearchInput');
    if (sInput) {
      sInput.addEventListener('input', (e) => {
        waiterMenuSearch = e.target.value;
        renderTables();
        const fresh = document.getElementById('waiterMenuSearchInput');
        if (fresh) {
          fresh.focus();
          fresh.setSelectionRange(fresh.value.length, fresh.value.length);
        }
      });
    }

    panel.querySelectorAll('[data-wcat]').forEach((b) =>
      b.addEventListener('click', () => {
        waiterMenuCat = b.dataset.wcat;
        renderTables();
      })
    );

    panel.querySelectorAll('[data-w-add]').forEach((b) =>
      b.addEventListener('click', () => {
        const item = currentMenu.find((m) => m.id === b.dataset.wAdd);
        if (item) sendWaiterAction({ action: 'add', item: { id: item.id, name: item.name, price: item.price, qty: 1 } });
      })
    );
    panel.querySelectorAll('[data-w-inc]').forEach((b) =>
      b.addEventListener('click', () => sendWaiterAction({ action: 'delta', itemId: b.dataset.wInc, delta: 1 }))
    );
    panel.querySelectorAll('[data-w-dec]').forEach((b) =>
      b.addEventListener('click', () => sendWaiterAction({ action: 'delta', itemId: b.dataset.wDec, delta: -1 }))
    );
    panel.querySelectorAll('[data-w-rem]').forEach((b) =>
      b.addEventListener('click', () => sendWaiterAction({ action: 'remove', itemId: b.dataset.wRem }))
    );

    document.getElementById('sendKitchenBtn')?.addEventListener('click', async () => {
      try {
        const res = await api(`/api/tables/${encodeURIComponent(activeTable.tableNo)}/send-kitchen`, {
          method: 'POST',
          body: JSON.stringify({})
        });
        const idx = currentTables.findIndex((t) => String(t.tableNo) === String(activeTable.tableNo));
        if (idx >= 0) currentTables[idx] = res.table;
        renderTables();
        api(`/api/orders?_t=${Date.now()}`, { cache: 'no-store' })
          .then((r) => {
            currentOrders = r.orders || [];
            currentOrders.forEach((o) => knownOrderIds.add(o.id));
            renderOrders();
          })
          .catch(() => {});
        showToast(`👨‍🍳 Sent to Kitchen (${res.kotOrder.id})!`);
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById('settleTableBtn')?.addEventListener('click', async () => {
      const mode = document.getElementById('tablePayMode').value;
      if (!confirm(`Settle Table ${activeTable.tableNo} bill of ${formatMoney(activeTable.subtotal)} (${mode})?`)) return;
      try {
        const res = await api(`/api/tables/${encodeURIComponent(activeTable.tableNo)}/checkout`, {
          method: 'POST',
          body: JSON.stringify({ paymentMode: mode })
        });
        const idx = currentTables.findIndex((t) => String(t.tableNo) === String(activeTable.tableNo));
        if (idx >= 0) currentTables[idx] = res.table;
        selectedTableNo = '';
        renderTables();
        Promise.all([
          api(`/api/orders?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => { currentOrders = r.orders || []; renderOrders(); }),
          api(`/api/sales?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => { currentSales = r.sales; renderSales(); })
        ]).catch(() => {});
        showToast(`Table ${activeTable.tableNo} settled & added to Daily Sales!`);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  document.getElementById('refreshTablesBtn')?.addEventListener('click', async () => {
    try {
      const res = await api(`/api/tables?_t=${Date.now()}`, { cache: 'no-store' });
      currentTables = res.tables || [];
      renderTables();
      showToast('Tables synced');
    } catch (err) {
      alert(err.message);
    }
  });

  const RIDER_APK_URL = 'https://github.com/marwad720/the-marwad-rasoi/releases/download/v1.0-rider-apk/MarwadRasoiRider.apk';

  function buildRiderWelcomeWaUrl(rider) {
    const restName = currentSettings.restaurantName || 'THE MARWAR RASOI';
    const baseUrl = (currentSettings.publicMenuUrl || location.origin).replace(/\/+$/, '');
    const msg = [
      `🛵 *Welcome to ${restName} Delivery Team, ${rider.name}!*`,
      ``,
      `📱 *Download & Install Rider App (Android APK):*`,
      RIDER_APK_URL,
      ``,
      `🌐 *Or Open Directly in Mobile Browser:*`,
      `${baseUrl}/rider.html`,
      ``,
      `✅ *Your Registered Login No:* ${rider.phone}`,
      `💰 *Delivery Payout:* ${formatMoney(rider.feePerDelivery)} per delivery`,
      ``,
      `Install the app, allow GPS Location permission, and sign in with your mobile number to receive live delivery alerts!`
    ].join('\n');
    return buildWaHref(rider.phone, msg);
  }

  // ===== RIDERS TAB =====
  function renderRiders() {
    const badge = document.getElementById('riderCountBadge');
    const kpiGrid = document.getElementById('riderKpiGrid');
    const list = document.getElementById('ridersList');
    if (badge) badge.textContent = currentRiders.length;
    if (!list) return;

    const totalCompleted = currentRiders.reduce((s, r) => s + Number(r.completedDeliveries || 0), 0);
    const totalEarned = currentRiders.reduce((s, r) => s + Number(r.totalEarned || 0), 0);
    const totalBalanceDue = currentRiders.reduce((s, r) => s + Number(r.balanceDue || 0), 0);

    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <div class="card" style="margin-bottom:0;">
          <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">TOTAL RIDERS</div>
          <div style="font-size:1.5rem;font-weight:900;margin-top:4px;">${currentRiders.length}</div>
        </div>
        <div class="card" style="margin-bottom:0;">
          <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">DELIVERIES COMPLETED</div>
          <div style="font-size:1.5rem;font-weight:900;color:var(--veg);margin-top:4px;">${totalCompleted}</div>
        </div>
        <div class="card" style="margin-bottom:0;">
          <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">TOTAL RIDER PAYOUTS</div>
          <div style="font-size:1.5rem;font-weight:900;margin-top:4px;">${formatMoney(totalEarned)}</div>
        </div>
        <div class="card" style="margin-bottom:0;">
          <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">BALANCE TO PAY RIDERS</div>
          <div style="font-size:1.5rem;font-weight:900;color:var(--primary);margin-top:4px;">${formatMoney(totalBalanceDue)}</div>
        </div>
      `;
    }

    if (currentRiders.length === 0) {
      list.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);padding:32px;">No riders added yet. Add your first delivery rider above!</div>`;
      return;
    }

    list.innerHTML = currentRiders
      .map((r) => {
        const locHtml =
          r.lastLocation && r.lastLocation.lat
            ? `<a href="https://maps.google.com/?q=${r.lastLocation.lat},${r.lastLocation.lng}" target="_blank" rel="noopener" style="color:#0284c7;font-weight:700;">📍 Last GPS Pin (${new Date(r.lastLocation.updatedAt).toLocaleTimeString()}) ↗</a>`
            : `<span style="color:var(--text-muted);">No live location yet</span>`;

        return `
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
              <div>
                <h3 style="font-size:1.05rem;font-weight:800;">
                  🛵 ${escapeHtml(r.name)}
                  ${r.vehicleNo ? `<span style="font-size:0.78rem;color:var(--text-muted);font-weight:600;">(${escapeHtml(r.vehicleNo)})</span>` : ''}
                </h3>
                <div style="font-size:0.86rem;margin-top:2px;">
                  📞 <a href="tel:${escapeHtml(r.phone)}" style="font-weight:700;">${escapeHtml(r.phone)}</a>
                  &nbsp;•&nbsp; Rate: <strong>${formatMoney(r.feePerDelivery)}/delivery</strong>
                  &nbsp;•&nbsp; ${locHtml}
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:0.8rem;color:var(--text-muted);font-weight:700;">BALANCE TO PAY</div>
                <div style="font-size:1.3rem;font-weight:900;color:${r.balanceDue > 0 ? 'var(--primary)' : 'var(--veg)'};">
                  ${formatMoney(r.balanceDue)}
                </div>
              </div>
            </div>

            <div class="customer-detail-grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));margin-bottom:12px;">
              <div><strong>✅ Completed:</strong> ${r.completedDeliveries} deliveries</div>
              <div><strong>💰 Total Earned:</strong> ${formatMoney(r.totalEarned)}</div>
              <div><strong>✔️ Already Paid:</strong> ${formatMoney(r.totalPaid)}</div>
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <a href="${buildRiderWelcomeWaUrl(r)}" target="_blank" rel="noopener" class="btn-whatsapp" style="width:auto;padding:7px 12px;font-size:0.82rem;">
                📲 Send Rider APK
              </a>
              <button type="button" class="btn-primary" style="padding:7px 14px;font-size:0.84rem;" data-settle-rider="${escapeHtml(r.id)}" data-balance="${r.balanceDue}">
                💸 Mark Paid / Settle
              </button>
              <button type="button" class="btn-secondary" style="padding:7px 12px;font-size:0.82rem;" data-toggle-rider="${escapeHtml(r.id)}">
                ${r.active !== false ? '🟢 Active' : '⏸️ Inactive'}
              </button>
              <button type="button" class="btn-danger" data-del-rider="${escapeHtml(r.id)}">Delete</button>
            </div>
          </div>
        `;
      })
      .join('');

    list.querySelectorAll('[data-settle-rider]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const riderId = btn.dataset.settleRider;
        const defaultAmt = Number(btn.dataset.balance || 0);
        const raw = prompt(`Enter payout amount paid to rider (${currentSettings.currency || '₹'}):`, defaultAmt > 0 ? String(defaultAmt) : '');
        if (!raw) return;
        const amount = Number(raw);
        if (!(amount > 0)) return alert('Please enter a valid amount > 0');
        try {
          const res = await api(`/api/riders/${encodeURIComponent(riderId)}/settle`, {
            method: 'POST',
            body: JSON.stringify({ amount })
          });
          const idx = currentRiders.findIndex((x) => x.id === riderId);
          if (idx >= 0) currentRiders[idx] = res.rider;
          renderRiders();
          showToast(`Settled ${formatMoney(amount)} to rider!`);
        } catch (err) {
          alert(err.message);
        }
      });
    });

    list.querySelectorAll('[data-toggle-rider]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const r = currentRiders.find((x) => x.id === btn.dataset.toggleRider);
        if (!r) return;
        try {
          const res = await api(`/api/riders/${encodeURIComponent(r.id)}`, {
            method: 'PUT',
            body: JSON.stringify({ active: r.active === false })
          });
          const idx = currentRiders.findIndex((x) => x.id === r.id);
          if (idx >= 0) currentRiders[idx] = res.rider;
          renderRiders();
          renderOrders();
        } catch (err) {
          alert(err.message);
        }
      });
    });

    list.querySelectorAll('[data-del-rider]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.delRider;
        if (!confirm('Remove this rider?')) return;
        try {
          await api(`/api/riders/${encodeURIComponent(id)}`, { method: 'DELETE' });
          currentRiders = currentRiders.filter((x) => x.id !== id);
          renderRiders();
          renderOrders();
          showToast('Rider removed');
        } catch (err) {
          alert(err.message);
        }
      });
    });
  }

  document.getElementById('addRiderForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: document.getElementById('rName').value.trim(),
        phone: document.getElementById('rPhone').value.trim(),
        vehicleNo: document.getElementById('rVehicle').value.trim(),
        feePerDelivery: Number(document.getElementById('rFee').value) || 30
      };
      const res = await api('/api/riders', { method: 'POST', body: JSON.stringify(payload) });
      currentRiders.unshift(res.rider);
      e.target.reset();
      document.getElementById('rFee').value = '30';
      renderRiders();
      renderOrders();
      showToast(`Rider ${res.rider.name} added! Opening WhatsApp to send Rider APK link...`);

      // Automatically open WhatsApp with the Rider APK download link pre-filled for the new rider
      const waUrl = buildRiderWelcomeWaUrl(res.rider);
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (isMobile) {
        window.location.href = waUrl;
      } else {
        window.open(waUrl, '_blank', 'noopener');
      }
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('refreshRidersBtn').addEventListener('click', async () => {
    try {
      const res = await api('/api/riders');
      currentRiders = res.riders || [];
      renderRiders();
      showToast('Riders refreshed');
    } catch (err) {
      alert(err.message);
    }
  });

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
      ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(currentSettings.paymentQrName || currentSettings.restaurantName || 'Restaurant')}&cu=INR`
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

    const custPhone = normalizeWaPhone(order.customer.phone);
    const fullMsg = msgLines.join('\n');
    const phoneInput = document.getElementById('payModalPhoneInput');
    const sendBtn = document.getElementById('sendPayWaBtn');

    function syncPayWaHref(num) {
      const clean = normalizeWaPhone(num);
      sendBtn.href = `https://wa.me/${clean}?text=${encodeURIComponent(fullMsg)}`;
    }

    if (phoneInput) {
      phoneInput.value = custPhone;
      phoneInput.oninput = () => syncPayWaHref(phoneInput.value);
    }
    syncPayWaHref(custPhone);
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

  // ===== DAILY EXPENSES =====
  async function reloadExpenses() {
    const res = await api(`/api/expenses?_t=${Date.now()}`, { cache: 'no-store' });
    currentExpenses = res.expenses || [];
    currentExpenseSummary = res.summary || null;
    renderExpenses();
  }

  function getFilteredExpenses() {
    const filterMonth = document.getElementById('expenseFilterMonth')?.value || '';
    const filterCat = document.getElementById('expenseFilterCat')?.value || 'All';
    const filterDate = document.getElementById('expenseFilterDate')?.value || '';

    return currentExpenses.filter((e) => {
      if (filterDate) {
        if (e.date !== filterDate) return false;
      } else if (filterMonth) {
        if (!String(e.date || '').startsWith(filterMonth)) return false;
      }
      if (filterCat !== 'All' && e.category !== filterCat) return false;
      return true;
    });
  }

  function renderExpenses() {
    const kpiGrid = document.getElementById('expenseKpiGrid');
    const pillsEl = document.getElementById('expenseCategoryPills');
    const bannerEl = document.getElementById('expenseFilteredBanner');
    const listEl = document.getElementById('expensesList');
    if (!kpiGrid || !listEl) return;

    const sum = currentExpenseSummary || { todayKey: '', todayTotal: 0, monthTotal: 0, allTimeTotal: 0, byCategory: {} };
    const todaySales = (currentSales && currentSales.today && Number(currentSales.today.totalSales || 0)) || 0;
    const todayNet = todaySales - Number(sum.todayTotal || 0);

    kpiGrid.innerHTML = `
      <div class="card" style="margin-bottom:0;">
        <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">TODAY'S EXPENSES</div>
        <div style="font-size:1.5rem;font-weight:900;color:var(--nonveg);margin-top:4px;">${formatMoney(sum.todayTotal)}</div>
        <div style="font-size:0.76rem;color:var(--text-muted);">${escapeHtml(sum.todayKey)}</div>
      </div>
      <div class="card" style="margin-bottom:0;">
        <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">TODAY'S NET (SALES − EXP)</div>
        <div style="font-size:1.5rem;font-weight:900;color:${todayNet >= 0 ? 'var(--veg)' : 'var(--nonveg)'};margin-top:4px;">${todayNet < 0 ? '-' : ''}${formatMoney(Math.abs(todayNet))}</div>
        <div style="font-size:0.76rem;color:var(--text-muted);">Sales: ${formatMoney(todaySales)}</div>
      </div>
      <div class="card" style="margin-bottom:0;">
        <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">THIS MONTH EXPENSES</div>
        <div style="font-size:1.5rem;font-weight:900;margin-top:4px;">${formatMoney(sum.monthTotal)}</div>
      </div>
      <div class="card" style="margin-bottom:0;">
        <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">ALL-TIME EXPENSES</div>
        <div style="font-size:1.5rem;font-weight:900;margin-top:4px;">${formatMoney(sum.allTimeTotal)}</div>
      </div>
    `;

    const filterMonth = document.getElementById('expenseFilterMonth')?.value || '';
    const filterCat = document.getElementById('expenseFilterCat')?.value || 'All';
    const filterDate = document.getElementById('expenseFilterDate')?.value || '';

    // Compute category totals for the selected Month (or Date / All-Time)
    const periodExpenses = currentExpenses.filter((e) => {
      if (filterDate) return e.date === filterDate;
      if (filterMonth) return String(e.date || '').startsWith(filterMonth);
      return true;
    });
    const periodByCat = {};
    for (const e of periodExpenses) {
      const c = e.category || 'Other';
      periodByCat[c] = (periodByCat[c] || 0) + Number(e.amount || 0);
    }

    const filtered = getFilteredExpenses();
    const filteredTotal = filtered.reduce((s, e) => s + Number(e.amount || 0), 0);

    if (bannerEl) {
      const periodLabel = filterDate ? `Date: ${filterDate}` : filterMonth ? `Month: ${filterMonth}` : 'All Time';
      const catLabel = filterCat === 'All' ? 'All Categories' : filterCat;
      bannerEl.innerHTML = `
        <div>
          <div style="font-size:0.76rem;font-weight:800;color:#8a5a14;text-transform:uppercase;">
            ${escapeHtml(periodLabel)} • ${escapeHtml(catLabel)}
          </div>
          <div style="font-size:0.82rem;color:var(--text-muted);">${filtered.length} ${filtered.length === 1 ? 'entry' : 'entries'} found</div>
        </div>
        <div style="font-size:1.45rem;font-weight:900;color:var(--nonveg);">${formatMoney(filteredTotal)}</div>
      `;
    }

    if (pillsEl) {
      const keyCats = ['Staff', 'Vegetables', 'Grocery', ...Object.keys(periodByCat).filter((c) => !['Staff', 'Vegetables', 'Grocery'].includes(c))];
      pillsEl.innerHTML = keyCats
        .map((cat) => {
          const amt = periodByCat[cat] || 0;
          const isActive = filterCat === cat;
          return `<button type="button" data-quick-exp-cat="${escapeHtml(cat)}"
            style="background:${isActive ? '#1c1612' : 'var(--surface-muted)'};color:${isActive ? 'var(--gold-light)' : 'var(--text)'};border:1.5px solid ${isActive ? 'var(--gold)' : 'var(--border)'};border-radius:999px;padding:6px 12px;font-size:0.82rem;font-weight:700;">
            ${escapeHtml(cat)}: <span style="color:${isActive ? '#fde047' : 'var(--primary)'};">${formatMoney(amt)}</span>
          </button>`;
        })
        .join('');

      pillsEl.querySelectorAll('[data-quick-exp-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sel = document.getElementById('expenseFilterCat');
          if (!sel) return;
          sel.value = sel.value === btn.dataset.quickExpCat ? 'All' : btn.dataset.quickExpCat;
          renderExpenses();
        });
      });
    }

    if (filtered.length === 0) {
      listEl.innerHTML = `<p style="text-align:center;color:var(--text-muted);padding:24px 0;">No expenses recorded for this month / category.</p>`;
      return;
    }

    listEl.innerHTML = filtered
      .map(
        (e) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--border);flex-wrap:wrap;">
        <div style="flex:1;min-width:190px;">
          <div style="font-weight:700;font-size:0.95rem;">
            ${escapeHtml(e.title)}
            <span style="font-size:0.75rem;background:var(--primary-soft);color:var(--primary);padding:2px 8px;border-radius:999px;margin-left:6px;font-weight:700;">
              ${escapeHtml(e.category)}
            </span>
          </div>
          <div style="font-size:0.8rem;color:var(--text-muted);margin-top:2px;">
            📅 ${escapeHtml(e.date)} &nbsp;•&nbsp; ${escapeHtml(e.paymentMode || 'Cash')}
            ${e.notes ? `&nbsp;•&nbsp; ${escapeHtml(e.notes)}` : ''}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <strong style="font-size:1.05rem;color:var(--nonveg);">−${formatMoney(e.amount)}</strong>
          <button type="button" class="btn-danger" data-del-exp="${escapeHtml(e.id)}">Delete</button>
        </div>
      </div>
    `
      )
      .join('');

    listEl.querySelectorAll('[data-del-exp]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.delExp;
        if (!confirm('Delete this expense record?')) return;
        try {
          await api(`/api/expenses/${encodeURIComponent(id)}`, { method: 'DELETE' });
          await reloadExpenses();
          showToast('Expense deleted');
        } catch (err) {
          alert(err.message);
        }
      });
    });
  }

  document.getElementById('addExpenseForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const payload = {
        date: document.getElementById('eDate').value,
        category: document.getElementById('eCategory').value,
        title: document.getElementById('eTitle').value.trim(),
        amount: Number(document.getElementById('eAmount').value),
        paymentMode: document.getElementById('eMode').value,
        notes: document.getElementById('eNotes').value.trim()
      };
      await api('/api/expenses', { method: 'POST', body: JSON.stringify(payload) });
      document.getElementById('eTitle').value = '';
      document.getElementById('eAmount').value = '';
      document.getElementById('eNotes').value = '';
      await reloadExpenses();
      showToast('Expense saved!');
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('expenseFilterMonth')?.addEventListener('change', () => {
    const dEl = document.getElementById('expenseFilterDate');
    if (dEl) dEl.value = '';
    renderExpenses();
  });
  document.getElementById('expenseFilterCat').addEventListener('change', renderExpenses);
  document.getElementById('expenseFilterDate').addEventListener('change', renderExpenses);
  document.getElementById('clearExpFilterBtn').addEventListener('click', () => {
    const todayIso = (currentExpenseSummary && currentExpenseSummary.todayKey) || new Date().toISOString().slice(0, 10);
    const mEl = document.getElementById('expenseFilterMonth');
    if (mEl) mEl.value = todayIso.slice(0, 7);
    document.getElementById('expenseFilterCat').value = 'All';
    document.getElementById('expenseFilterDate').value = '';
    renderExpenses();
  });

  document.getElementById('refreshExpensesBtn').addEventListener('click', async () => {
    try {
      await reloadExpenses();
      showToast('Expenses refreshed');
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('exportExpensesCsvBtn').addEventListener('click', () => {
    const list = getFilteredExpenses();
    if (!list.length) return showToast('No expenses in current filter to export');
    const rows = [
      ['Date', 'Category', 'Description', 'Amount', 'Payment Mode', 'Notes'],
      ...list.map((e) => [e.date, e.category, e.title, e.amount, e.paymentMode || 'Cash', e.notes || ''])
    ];
    const m = document.getElementById('expenseFilterMonth')?.value || 'all';
    const c = document.getElementById('expenseFilterCat')?.value || 'all';
    downloadCsv(`the-marwad-rasoi-expenses-${m}-${c}.csv`, rows);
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
        const waPhone = normalizeWaPhone(c.phone);
        const waLink = `https://wa.me/${waPhone}`;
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
    const baseUrl = (document.getElementById('qrUrlInput').value.trim() || location.origin).replace(/\/+$/, '');
    const mode = document.getElementById('qrModeSelect')?.value || 'delivery';
    const isTableQr = mode !== 'delivery';
    const url = isTableQr ? `${baseUrl}/?table=${encodeURIComponent(mode)}` : baseUrl;

    const canvas = document.getElementById('menuQrCanvas');
    const alertBox = document.getElementById('qrAccessAlert');
    const standeeTagline = document.getElementById('standeeTagline');

    if (standeeTagline) {
      standeeTagline.innerHTML = isTableQr
        ? `<strong style="color:#fde68a;font-size:1rem;">🪑 TABLE ${escapeHtml(mode)} — SCAN FOR DINE-IN MENU</strong>`
        : escapeHtml(currentSettings.tagline || '🛵 Scan for Online Delivery Menu');
    }

    if (isLocalOrPrivateUrl(baseUrl)) {
      alertBox.innerHTML = `
        <div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;border-radius:10px;padding:10px 12px;font-size:0.83rem;">
          ⚠️ <strong>Wi-Fi Only URL:</strong> Customers <strong>outside your restaurant</strong> (on 4G/5G mobile data) cannot open <code>${escapeHtml(url)}</code>.<br/>
          <strong>To make it work anywhere in the world (FREE):</strong> Drag &amp; drop the <code>public</code> folder onto <a href="https://app.netlify.com/drop" target="_blank" rel="noopener" style="font-weight:700;text-decoration:underline;">app.netlify.com/drop</a> (or deploy to Render.com), then paste your <code>https://...</code> URL above and click <strong>Save &amp; Update QR</strong>!
        </div>`;
    } else if (!baseUrl.startsWith('https://')) {
      alertBox.innerHTML = `
        <div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;border-radius:10px;padding:10px 12px;font-size:0.83rem;">
          ⚠️ <strong>Use HTTPS:</strong> Mobile browsers require <code>https://</code> for automatic GPS location capture.
        </div>`;
    } else {
      alertBox.innerHTML = `
        <div style="background:#f0fdf4;border:1px solid #86efac;color:#166534;border-radius:10px;padding:10px 12px;font-size:0.83rem;">
          ${isTableQr ? `🪑 <strong>Table ${escapeHtml(mode)} Dine-In QR Ready!</strong> ₹0 delivery fee &amp; no rider details.` : `🛵 <strong>Online Delivery QR Ready!</strong> Includes ₹50 delivery charge, customer GPS location &amp; rider dispatch.`}
        </div>`;
    }

    try {
      window.QRCodeGen.renderToCanvas(canvas, url, { size: 250, margin: 4 });
      document.getElementById('standeeUrlText').textContent = url;
    } catch (err) {
      showToast('URL too long for QR code');
    }
  }

  document.getElementById('qrModeSelect')?.addEventListener('change', renderMenuQr);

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
    const mode = document.getElementById('qrModeSelect')?.value || 'delivery';
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = mode === 'delivery' ? 'the-marwad-rasoi-online-delivery-qr.png' : `the-marwad-rasoi-table-${mode}-qr.png`;
    a.click();
  });

  document.getElementById('printStandeeBtn').addEventListener('click', () => {
    window.print();
  });

  // ===== MENU MANAGER =====
  const editMenuModal = document.getElementById('editMenuModal');
  document.getElementById('closeEditMenuBtn')?.addEventListener('click', () => editMenuModal?.classList.remove('open'));
  editMenuModal?.addEventListener('click', (e) => {
    if (e.target === editMenuModal) editMenuModal.classList.remove('open');
  });

  function openEditMenuModal(item) {
    if (!editMenuModal || !item) return;
    document.getElementById('emId').value = item.id;
    document.getElementById('emName').value = item.name || '';
    document.getElementById('emCategory').value = item.category || '';
    document.getElementById('emPrice').value = item.price ?? 0;
    document.getElementById('emVeg').value = item.isVeg !== false ? 'true' : 'false';
    document.getElementById('emAvailable').value = item.available !== false ? 'true' : 'false';
    document.getElementById('emBestseller').value = item.bestseller ? 'true' : 'false';
    document.getElementById('emEmoji').value = item.emoji || '🍽️';
    document.getElementById('emImageUrl').value = item.imageUrl || '';
    document.getElementById('emDesc').value = item.description || '';
    editMenuModal.classList.add('open');
  }

  document.getElementById('editMenuForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('emId').value;
    const payload = {
      name: document.getElementById('emName').value.trim(),
      category: document.getElementById('emCategory').value.trim(),
      price: Number(document.getElementById('emPrice').value) || 0,
      isVeg: document.getElementById('emVeg').value === 'true',
      available: document.getElementById('emAvailable').value === 'true',
      bestseller: document.getElementById('emBestseller').value === 'true',
      emoji: document.getElementById('emEmoji').value.trim() || '🍽️',
      imageUrl: document.getElementById('emImageUrl').value.trim(),
      description: document.getElementById('emDesc').value.trim()
    };
    try {
      const res = await api(`/api/menu/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      const idx = currentMenu.findIndex((m) => m.id === id);
      if (idx >= 0) currentMenu[idx] = res.item;
      editMenuModal.classList.remove('open');
      renderAdminMenu();
      renderTables();
      showToast(`Saved changes to ${res.item.name}!`);
    } catch (err) {
      alert(err.message);
    }
  });

  let customMenuCategories = [];
  try {
    const savedCats = JSON.parse(localStorage.getItem('qr_menu_custom_categories') || '[]');
    if (Array.isArray(savedCats)) customMenuCategories = savedCats;
  } catch (_) {}

  function getAllMenuCategories() {
    const set = new Set(['Special Dishes', 'Bulk Order']);
    currentMenu.forEach((m) => {
      if (m.category && String(m.category).trim()) set.add(String(m.category).trim());
    });
    customMenuCategories.forEach((c) => {
      if (c && String(c).trim()) set.add(String(c).trim());
    });
    if (set.size === 0) set.add('Main Course');
    const all = Array.from(set);
    const savedOrder = Array.isArray(currentSettings.categoryOrder) ? currentSettings.categoryOrder : [];
    if (savedOrder.length === 0) return all;
    const rank = new Map(savedOrder.map((c, idx) => [c, idx]));
    return all.sort((a, b) => {
      const ra = rank.has(a) ? rank.get(a) : 9999;
      const rb = rank.has(b) ? rank.get(b) : 9999;
      if (ra !== rb) return ra - rb;
      return 0;
    });
  }

  async function moveMenuCategory(catName, direction) {
    const ordered = getAllMenuCategories();
    const idx = ordered.indexOf(catName);
    const nextIdx = idx + direction;
    if (idx < 0 || nextIdx < 0 || nextIdx >= ordered.length) return;
    const tmp = ordered[idx];
    ordered[idx] = ordered[nextIdx];
    ordered[nextIdx] = tmp;
    currentSettings.categoryOrder = ordered;
    renderAdminMenu();
    renderTables();
    try {
      const res = await api('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ categoryOrder: ordered })
      });
      currentSettings = res.settings;
      showToast(`Moved "${catName}" ${direction < 0 ? 'earlier' : 'later'} in menu!`);
    } catch (err) {
      alert(err.message);
    }
  }

  function syncMenuCategoryControls(preferSelect) {
    const allCats = getAllMenuCategories();
    const addCatSel = document.getElementById('mCategory');
    if (addCatSel) {
      const keep = preferSelect || addCatSel.value || allCats[0];
      addCatSel.innerHTML = allCats
        .map((c) => `<option value="${escapeHtml(c)}" ${c === keep ? 'selected' : ''}>${escapeHtml(c)}</option>`)
        .join('');
    }
    const chipsWrap = document.getElementById('menuCategoriesChips');
    if (chipsWrap) {
      chipsWrap.innerHTML = allCats
        .map((c, idx) => {
          const itemCount = currentMenu.filter((m) => m.category === c).length;
          return `<span style="display:inline-flex;align-items:center;gap:4px;background:#fff;border:1px solid var(--border);border-radius:999px;padding:3px 6px 3px 8px;font-size:0.78rem;">
            <span style="font-size:0.7rem;color:var(--text-muted);font-weight:800;">${idx + 1}.</span>
            <button type="button" data-pick-cat="${escapeHtml(c)}" style="background:none;border:none;padding:2px 2px;font-weight:700;color:var(--text);cursor:pointer;">
              ${escapeHtml(c)} <span style="opacity:0.65;">(${itemCount})</span>
            </button>
            <button type="button" data-move-cat-up="${escapeHtml(c)}" title="Move earlier" ${idx === 0 ? 'disabled style="opacity:0.3;background:#f1f5f9;border:none;border-radius:50%;width:20px;height:20px;font-size:0.68rem;cursor:default;"' : 'style="background:#f1f5f9;color:#334155;border:none;border-radius:50%;width:20px;height:20px;font-size:0.68rem;font-weight:900;cursor:pointer;"'}>◀</button>
            <button type="button" data-move-cat-dn="${escapeHtml(c)}" title="Move later" ${idx === allCats.length - 1 ? 'disabled style="opacity:0.3;background:#f1f5f9;border:none;border-radius:50%;width:20px;height:20px;font-size:0.68rem;cursor:default;"' : 'style="background:#f1f5f9;color:#334155;border:none;border-radius:50%;width:20px;height:20px;font-size:0.68rem;font-weight:900;cursor:pointer;"'}>▶</button>
            <button type="button" data-del-cat="${escapeHtml(c)}" title="Delete category ${escapeHtml(c)}" style="background:#fee2e2;color:#b91c1c;border:none;border-radius:50%;width:20px;height:20px;line-height:18px;font-size:0.72rem;font-weight:900;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;">✕</button>
          </span>`;
        })
        .join('');
      chipsWrap.querySelectorAll('[data-move-cat-up]').forEach((btn) => {
        btn.addEventListener('click', () => moveMenuCategory(btn.dataset.moveCatUp, -1));
      });
      chipsWrap.querySelectorAll('[data-move-cat-dn]').forEach((btn) => {
        btn.addEventListener('click', () => moveMenuCategory(btn.dataset.moveCatDn, 1));
      });
      chipsWrap.querySelectorAll('[data-pick-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const c = btn.dataset.pickCat;
          if (addCatSel) addCatSel.value = c;
          const filterEl = document.getElementById('adminMenuCatFilter');
          if (filterEl) {
            filterEl.value = c;
            renderAdminMenu();
          }
          showToast(`Selected category: ${c}`);
        });
      });
      chipsWrap.querySelectorAll('[data-del-cat]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const c = btn.dataset.delCat;
          const itemCount = currentMenu.filter((m) => m.category === c).length;
          const msg =
            itemCount > 0
              ? `Delete category "${c}" AND all ${itemCount} dish(es) inside it?`
              : `Delete empty category "${c}"?`;
          if (!confirm(msg)) return;
          try {
            if (itemCount > 0) {
              await api(`/api/menu/category/${encodeURIComponent(c)}`, { method: 'DELETE' });
              currentMenu = currentMenu.filter((m) => m.category !== c);
            }
            customMenuCategories = customMenuCategories.filter((x) => x !== c);
            try { localStorage.setItem('qr_menu_custom_categories', JSON.stringify(customMenuCategories)); } catch (_) {}
            const filterEl = document.getElementById('adminMenuCatFilter');
            if (filterEl && filterEl.value === c) filterEl.value = 'All';
            renderAdminMenu();
            renderTables();
            showToast(`Category "${c}" deleted!`);
          } catch (err) {
            alert(err.message);
          }
        });
      });
    }
  }

  document.getElementById('addCategoryBtn')?.addEventListener('click', () => {
    const inp = document.getElementById('newCategoryName');
    const val = (inp?.value || '').trim();
    if (!val) {
      alert('Please enter a category name.');
      return;
    }
    const existing = getAllMenuCategories().find((c) => c.toLowerCase() === val.toLowerCase());
    if (existing) {
      syncMenuCategoryControls(existing);
      inp.value = '';
      showToast(`Category "${existing}" already exists — selected!`);
      return;
    }
    customMenuCategories.push(val);
    try { localStorage.setItem('qr_menu_custom_categories', JSON.stringify(customMenuCategories)); } catch (_) {}
    inp.value = '';
    renderAdminMenu();
    syncMenuCategoryControls(val);
    showToast(`Category "${val}" added! Now add dishes under it.`);
  });

  document.getElementById('adminMenuSearch')?.addEventListener('input', renderAdminMenu);
  document.getElementById('adminMenuCatFilter')?.addEventListener('change', renderAdminMenu);

  function renderAdminMenu() {
    const list = document.getElementById('adminMenuList');
    const countEl = document.getElementById('adminMenuCount');
    const catFilterEl = document.getElementById('adminMenuCatFilter');
    if (countEl) countEl.textContent = currentMenu.length;

    const allCats = getAllMenuCategories();
    syncMenuCategoryControls();

    if (catFilterEl) {
      const prevVal = catFilterEl.value || 'All';
      const cats = ['All', ...allCats];
      catFilterEl.innerHTML = cats
        .map((c) => `<option value="${escapeHtml(c)}" ${c === prevVal ? 'selected' : ''}>${escapeHtml(c === 'All' ? 'All Categories' : c)}</option>`)
        .join('');
    }

    if (currentMenu.length === 0) {
      list.innerHTML = '<p style="color:var(--text-muted);">No dishes yet. Add one above!</p>';
      return;
    }

    const q = (document.getElementById('adminMenuSearch')?.value || '').trim().toLowerCase();
    const catSel = catFilterEl?.value || 'All';
    const filtered = currentMenu.filter((m) => {
      if (catSel !== 'All' && m.category !== catSel) return false;
      if (q && !m.name.toLowerCase().includes(q) && !String(m.description || '').toLowerCase().includes(q)) return false;
      return true;
    });

    if (filtered.length === 0) {
      list.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:20px 0;">No dishes match your search.</p>';
      return;
    }

    list.innerHTML = filtered
      .map(
        (item) => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 0;border-bottom:1px solid var(--border);flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:10px;min-width:190px;flex:1;">
          <span style="font-size:1.45rem;">${escapeHtml(item.emoji || '🍽️')}</span>
          <div>
            <div style="font-weight:700;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="diet-icon ${item.isVeg ? '' : 'nonveg'}"></span>
              <span>${escapeHtml(item.name)}</span>
              <span style="font-size:0.74rem;color:var(--text-muted);font-weight:500;">(${escapeHtml(item.category)})</span>
            </div>
            <div style="font-size:0.84rem;color:var(--text-muted);">${formatMoney(item.price)} ${item.description ? '• ' + escapeHtml(item.description) : ''}</div>
          </div>
        </div>
        <div style="display:flex;gap:7px;align-items:center;flex-wrap:wrap;">
          <button type="button" style="padding:6px 10px;font-size:0.78rem;border-radius:9px;font-weight:700;background:${item.available !== false ? '#dcfce7' : '#fee2e2'};color:${item.available !== false ? '#166534' : '#991b1b'};border:1px solid ${item.available !== false ? '#86efac' : '#fca5a5'};" data-toggle-avail="${escapeHtml(item.id)}">
            ${item.available !== false ? '✅ Available' : '🚫 Not Available'}
          </button>
          <button type="button" class="btn-secondary" style="padding:6px 10px;font-size:0.78rem;" data-edit-item="${escapeHtml(item.id)}">✏️ Edit</button>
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
            body: JSON.stringify({ available: item.available === false })
          });
          item.available = res.item.available;
          renderAdminMenu();
          renderTables();
          showToast(`${item.name} marked ${item.available ? 'Available' : 'Not Available'}`);
        } catch (err) {
          alert(err.message);
        }
      });
    });

    list.querySelectorAll('[data-edit-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = currentMenu.find((m) => m.id === btn.dataset.editItem);
        if (item) openEditMenuModal(item);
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
          renderTables();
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
    const radEl = document.getElementById('sDeliveryRadiusKm');
    if (radEl) radEl.value = currentSettings.deliveryRadiusKm ?? 5;
    const latEl = document.getElementById('sRestaurantLat');
    if (latEl) latEl.value = currentSettings.restaurantLat ?? 26.9056;
    const lngEl = document.getElementById('sRestaurantLng');
    if (lngEl) lngEl.value = currentSettings.restaurantLng ?? 75.7366;
    const scEnEl = document.getElementById('sScratchEnabled');
    if (scEnEl) scEnEl.value = currentSettings.scratchCouponsEnabled !== false ? 'true' : 'false';
    const scMinEl = document.getElementById('sScratchMinOrder');
    if (scMinEl) scMinEl.value = currentSettings.scratchMinOrder ?? 499;
    const scExpEl = document.getElementById('sScratchExpiryDays');
    if (scExpEl) scExpEl.value = currentSettings.scratchExpiryDays ?? 10;
    document.getElementById('sUpiId').value = currentSettings.upiId || '';
    const pnEl = document.getElementById('sPayQrName');
    if (pnEl) pnEl.value = currentSettings.paymentQrName || currentSettings.restaurantName || '';
    const pnoteEl = document.getElementById('sPayQrNote');
    if (pnoteEl) pnoteEl.value = currentSettings.paymentQrNote || '';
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
      // Auto-resize large phone camera QR photos to max 520px for fast instant upload & loading
      const img = new Image();
      img.onload = () => {
        const maxDim = 520;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        pendingQrDataUrl = c.toDataURL('image/jpeg', 0.88);
        updateQrPreviewUI();
        showToast('Custom Payment QR ready — tap Save All Settings!');
      };
      img.onerror = () => {
        pendingQrDataUrl = reader.result;
        updateQrPreviewUI();
        showToast('Custom Payment QR loaded — tap Save All Settings!');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('clearQrBtn').addEventListener('click', () => {
    pendingQrDataUrl = '';
    document.getElementById('sQrFile').value = '';
    updateQrPreviewUI();
  });

  const captureShopGpsBtn = document.getElementById('captureShopGpsBtn');
  if (captureShopGpsBtn) {
    captureShopGpsBtn.addEventListener('click', () => {
      if (!navigator.geolocation) {
        alert('GPS is not supported on this device/browser. Please enter Latitude & Longitude manually.');
        return;
      }
      captureShopGpsBtn.disabled = true;
      captureShopGpsBtn.textContent = '📡 Detecting Shop GPS...';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          document.getElementById('sRestaurantLat').value = pos.coords.latitude.toFixed(6);
          document.getElementById('sRestaurantLng').value = pos.coords.longitude.toFixed(6);
          captureShopGpsBtn.disabled = false;
          captureShopGpsBtn.textContent = '✅ Shop GPS Captured (Click Save)';
          showToast('Shop GPS captured — tap Save All Settings!');
        },
        (err) => {
          captureShopGpsBtn.disabled = false;
          captureShopGpsBtn.textContent = '📍 Capture Shop GPS (Use Current Location)';
          alert(`Could not capture GPS: ${err.message}`);
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
      );
    });
  }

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
        deliveryRadiusKm: Math.max(0, Number(document.getElementById('sDeliveryRadiusKm')?.value) || 0),
        restaurantLat: Number(document.getElementById('sRestaurantLat')?.value) || 26.9056,
        restaurantLng: Number(document.getElementById('sRestaurantLng')?.value) || 75.7366,
        scratchCouponsEnabled: document.getElementById('sScratchEnabled')?.value !== 'false',
        scratchMinOrder: Math.max(0, Number(document.getElementById('sScratchMinOrder')?.value) || 499),
        scratchExpiryDays: Math.max(1, Number(document.getElementById('sScratchExpiryDays')?.value) || 10),
        upiId: document.getElementById('sUpiId').value.trim(),
        paymentQrName: (document.getElementById('sPayQrName')?.value || '').trim(),
        paymentQrNote: (document.getElementById('sPayQrNote')?.value || '').trim(),
        paymentQrDataUrl: pendingQrDataUrl
      };
      if (newPin) payload.newAdminPin = newPin;

      const res = await api('/api/settings', { method: 'PUT', body: JSON.stringify(payload) });
      currentSettings = res.settings;
      if (newPin) {
        adminPin = newPin;
        try { localStorage.setItem('qr_menu_admin_pin', newPin); } catch (_) {}
        try { sessionStorage.setItem('qr_menu_admin_pin', newPin); } catch (_) {}
        if (window.AndroidBridge && typeof window.AndroidBridge.setAdminPin === 'function') {
          try { window.AndroidBridge.setAdminPin(newPin); } catch (_) {}
        }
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

  document.getElementById('resetAllRecordsBtn')?.addEventListener('click', async () => {
    const ok = confirm(
      'Are you sure you want to CLEAR ALL ORDERS, SALES, EXPENSES, CUSTOMERS, RIDERS & ACTIVE TABLES?\n\nYour Menu Items and Restaurant Settings will be kept safely.'
    );
    if (!ok) return;
    try {
      await api('/api/admin/reset-data', { method: 'POST' });
      knownOrderIds.clear();
      await loadAllData();
      showToast('All records cleared — Fresh App ready!');
    } catch (err) {
      alert(err.message);
    }
  });

  // ===== FESTIVAL OFFERS & WHATSAPP BROADCAST STUDIO =====
  const BROADCAST_TEMPLATES = [
    {
      id: 'christmas',
      label: '🎄 Christmas Feast',
      desc: 'Festive Red & Gold',
      bg1: '#450a0a',
      bg2: '#7f1d1d',
      accent: '#fbbf24',
      emoji: '🎄✨🎅',
      title: 'MERRY CHRISTMAS FEAST',
      badge: 'FLAT 20% OFF + FREE DELIVERY',
      sub: 'Celebrate Christmas with Royal Veg & Non-Veg Flavors • Valid 24–26 Dec',
      buildMsg: (rest, menuUrl, hours, addr) =>
        `🎄✨ *MERRY CHRISTMAS from ${rest}!* ✨🎅\n\nDear {name},\n\nMake this Christmas delicious with your loved ones! Enjoy our authentic Veg & Non-Veg Royal Marwar dishes delivered hot to your doorstep or dine in with family.\n\n🎁 *CHRISTMAS SPECIAL OFFER:*\n🔥 *FLAT 20% OFF* on orders above ₹499\n🛵 *FREE Home Delivery* on Festive Combos!\n\n📱 *Order Online in 10 Seconds:*\n${menuUrl}\n\n🕒 Open: ${hours}\n📍 ${addr}\n\nWishing you joy, peace & great food! 🍽️🎄`
    },
    {
      id: 'newyear',
      label: '🎆 New Year Party',
      desc: 'Midnight Navy & Gold',
      bg1: '#0f172a',
      bg2: '#1e1b4b',
      accent: '#f59e0b',
      emoji: '🎆🥂🎉',
      title: 'HAPPY NEW YEAR 2027',
      badge: 'NEW YEAR PARTY COMBO • 15% OFF',
      sub: 'Pre-Book House Party Packs & Family Dinners • 31 Dec & 1 Jan',
      buildMsg: (rest, menuUrl, hours, addr) =>
        `🎆🥂 *HAPPY NEW YEAR 2027 from ${rest}!* 🎉✨\n\nDear {name},\n\nThank you for making our year special! Celebrate New Year's Eve & New Year's Day with sizzling Starters, Paneer Specials, Dal Baati, Biryani & Royal Non-Veg Curries.\n\n🎊 *NEW YEAR SPECIAL PLANS:*\n🔥 *15% OFF* on all Party & Family Orders\n🍲 Special Bulk Party Packs available on pre-booking!\n\n📱 *Browse Menu & Order Now:*\n${menuUrl}\n\n🕒 Open: ${hours}\n📍 ${addr}\n\nCheers to a flavorful New Year! 🥂🍽️`
    },
    {
      id: 'discount',
      label: '🔥 Flat Discount',
      desc: 'Royal Charcoal & Gold',
      bg1: '#1a120b',
      bg2: '#3a2314',
      accent: '#f5b041',
      emoji: '🔥🍽️👑',
      title: 'ROYAL WEEKEND OFFER',
      badge: 'FLAT 15% OFF TODAY',
      sub: 'Freshly Prepared Veg & Non-Veg • Order Direct & Save Extra!',
      buildMsg: (rest, menuUrl, hours, addr) =>
        `🔥👑 *SPECIAL OFFER at ${rest}!* 🍽️\n\nDear {name},\n\nSkip the cooking tonight and treat yourself to royal flavors straight from our kitchen!\n\n💥 *EXCLUSIVE DIRECT ORDER OFFER:*\n✅ *FLAT 15% OFF* on your order today\n✅ Freshly cooked & delivered piping hot\n\n📱 *Tap to View Menu & Order:*\n${menuUrl}\n\n🕒 Open: ${hours}\n📍 ${addr}\n\nOrder now before the rush! 🛵✨`
    },
    {
      id: 'festive',
      label: '🪔 Festive Special',
      desc: 'Regal Maroon & Saffron',
      bg1: '#4a1208',
      bg2: '#7c2d12',
      accent: '#fcd34d',
      emoji: '🪔👑✨',
      title: 'ROYAL FESTIVE FEAST',
      badge: 'FAMILY COMBO SPECIAL',
      sub: 'Celebrate Together with Authentic Marwar Taste • Dine-In & Delivery',
      buildMsg: (rest, menuUrl, hours, addr) =>
        `🪔✨ *FESTIVE GREETINGS from ${rest}!* 👑\n\nDear {name},\n\nCelebrate this festive season with rich, authentic flavors crafted with love. Bring your family for Dine-In or order our Royal Family Feast at home!\n\n🎁 *FESTIVE SPECIAL:*\n🍽️ Special Family Combos & Sweet Treats\n🛵 Fast Doorstep Delivery\n\n📱 *View Full Digital Menu:*\n${menuUrl}\n\n🕒 Open: ${hours}\n📍 ${addr}\n\nWarm festive wishes to you & your family! 🙏✨`
    },
    {
      id: 'dinner',
      label: '🛵 Hot Delivery',
      desc: 'Emerald & Espresso',
      bg1: '#064e3b',
      bg2: '#1a120b',
      accent: '#4ade80',
      emoji: '🍛🔥🛵',
      title: 'CRAVING SOMETHING HOT?',
      badge: 'SUPERFAST HOME DELIVERY',
      sub: '108+ Dishes Ready to Cook Fresh • Order Direct on WhatsApp',
      buildMsg: (rest, menuUrl, hours, addr) =>
        `🍛🔥 *Dinner Time at ${rest}!* 🛵\n\nHi {name},\n\nCraving hot Shahi Paneer, Dal Tadka, Crispy Starters, Butter Chicken or fresh Tawa Rotis tonight?\n\nOrder directly from our digital menu in just 10 seconds — freshly cooked and delivered right to your door!\n\n📱 *Order Now:*\n${menuUrl}\n\n🕒 Open till: ${hours}\n📍 ${addr}`
    },
    {
      id: 'party',
      label: '🎉 Party / Bulk',
      desc: 'Imperial Plum & Gold',
      bg1: '#3b0764',
      bg2: '#1e1b4b',
      accent: '#fbbf24',
      emoji: '🎉🎂🍽️',
      title: 'PARTY & BULK ORDERS',
      badge: 'SPECIAL GROUP DISCOUNT',
      sub: 'Birthdays • Anniversaries • Office Parties • Family Gatherings',
      buildMsg: (rest, menuUrl, hours, addr) =>
        `🎉🎂 *Planning a Party or Family Dinner?* 🍽️\n\nDear {name},\n\nLet *${rest}* handle the food for your Birthday, Anniversary, Kitty Party, or Office Get-together!\n\n✨ *WHAT WE OFFER:*\n✅ Custom Veg & Non-Veg Party Menus\n✅ Special Bulk Order Discounts\n✅ Cozy Dine-In Tables & On-Time Bulk Delivery\n\n📱 *Explore Our Menu:*\n${menuUrl}\n\nReply here to book your table or party order! 📞\n📍 ${addr}`
    }
  ];

  let activeBroadcastTplId = 'christmas';
  let broadcastSentSet = new Set();
  let extraBroadcastContacts = [];
  let broadcastStudioInitialized = false;

  function drawOfferPoster() {
    const canvas = document.getElementById('offerPosterCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const tpl = BROADCAST_TEMPLATES.find((t) => t.id === activeBroadcastTplId) || BROADCAST_TEMPLATES[0];
    const restName = (currentSettings.restaurantName || 'THE MARWAR RASOI').toUpperCase();
    const title = (document.getElementById('bcPosterTitle')?.value || tpl.title).trim();
    const badge = (document.getElementById('bcPosterBadge')?.value || tpl.badge).trim();
    const sub = (document.getElementById('bcPosterSub')?.value || tpl.sub).trim();
    const hours = currentSettings.openHours || '11:00 AM – 11:30 PM';
    const phone = currentSettings.whatsappNumber || '919602755557';
    const addr = currentSettings.restaurantAddress || 'Vaishali Nagar, Jaipur';

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, tpl.bg1);
    grad.addColorStop(1, tpl.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Decorative corner sparkles / radial glow
    const glow = ctx.createRadialGradient(W / 2, 260, 20, W / 2, 260, 340);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Double royal gold frame
    ctx.strokeStyle = tpl.accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    // Top brand pill
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(150, 62, W - 300, 44);
    ctx.strokeStyle = tpl.accent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(150, 62, W - 300, 44);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`👑 ${restName}`, W / 2, 91);

    // Festival Emojis
    ctx.font = '56px sans-serif';
    ctx.fillText(tpl.emoji, W / 2, 190);

    // Main Headline (wrapped cleanly)
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px Georgia, serif';
    const wrapText = (text, maxW, startY, lineH, maxLines = 3) => {
      const words = text.split(/\s+/);
      let line = '';
      let y = startY;
      let count = 0;
      for (let i = 0; i < words.length; i++) {
        const test = line ? `${line} ${words[i]}` : words[i];
        if (ctx.measureText(test).width > maxW && line) {
          ctx.fillText(line, W / 2, y);
          line = words[i];
          y += lineH;
          count++;
          if (count >= maxLines - 1) break;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, W / 2, y);
      return y + lineH;
    };
    const afterTitleY = wrapText(title, W - 120, 275, 62, 3);

    // Gold Offer Highlight Ribbon
    const ribbonY = Math.max(afterTitleY + 14, 415);
    ctx.fillStyle = tpl.accent;
    ctx.fillRect(72, ribbonY, W - 144, 74);
    ctx.fillStyle = '#1a120b';
    ctx.font = '900 28px sans-serif';
    ctx.fillText(badge.slice(0, 36), W / 2, ribbonY + 47);

    // Sub-details
    ctx.fillStyle = '#f5e6cc';
    ctx.font = '500 23px sans-serif';
    wrapText(sub, W - 140, ribbonY + 128, 34, 3);

    // Divider line
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(110, 705);
    ctx.lineTo(W - 110, 705);
    ctx.stroke();

    // Footer CTA & Info
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('📱 ORDER ONLINE • SCAN OR TAP MENU LINK', W / 2, 745);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(`WhatsApp Orders: +${phone.replace(/^\+/, '')}`, W / 2, 784);
    ctx.fillStyle = '#d6c7b2';
    ctx.font = '18px sans-serif';
    ctx.fillText(`🕒 ${hours}`, W / 2, 818);
    ctx.font = '16px sans-serif';
    ctx.fillText(addr.slice(0, 62), W / 2, 848);
  }

  function applyBroadcastTemplate(tplId) {
    activeBroadcastTplId = tplId;
    const tpl = BROADCAST_TEMPLATES.find((t) => t.id === tplId) || BROADCAST_TEMPLATES[0];
    const rest = currentSettings.restaurantName || 'THE MARWAR RASOI';
    const menuUrl = currentSettings.publicMenuUrl || window.location.origin;
    const hours = currentSettings.openHours || '11:00 AM – 11:30 PM';
    const addr = currentSettings.restaurantAddress || 'Vaishali Nagar, Jaipur';

    const tEl = document.getElementById('bcPosterTitle');
    const bEl = document.getElementById('bcPosterBadge');
    const sEl = document.getElementById('bcPosterSub');
    const mEl = document.getElementById('bcMessageText');
    if (tEl) tEl.value = tpl.title;
    if (bEl) bEl.value = tpl.badge;
    if (sEl) sEl.value = tpl.sub;
    if (mEl) mEl.value = tpl.buildMsg(rest, menuUrl, hours, addr);

    renderBroadcastTemplateGrid();
    drawOfferPoster();
  }

  function renderBroadcastTemplateGrid() {
    const grid = document.getElementById('broadcastTemplateGrid');
    if (!grid) return;
    grid.innerHTML = BROADCAST_TEMPLATES.map((t) => {
      const isAct = t.id === activeBroadcastTplId;
      return `
        <button type="button" data-bc-tpl="${t.id}" style="text-align:left;padding:10px 12px;border-radius:12px;cursor:pointer;background:linear-gradient(135deg,${t.bg1},${t.bg2});color:#fff;border:2.5px solid ${isAct ? t.accent : 'transparent'};box-shadow:${isAct ? '0 4px 14px rgba(212,160,42,0.45)' : '0 2px 6px rgba(0,0,0,0.12)'};">
          <div style="font-weight:800;font-size:0.88rem;">${t.label}</div>
          <div style="font-size:0.72rem;color:#fde68a;margin-top:2px;">${t.desc}</div>
        </button>`;
    }).join('');
    grid.querySelectorAll('[data-bc-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => applyBroadcastTemplate(btn.dataset.bcTpl));
    });
  }

  function getBroadcastRecipients() {
    const map = new Map();
    (currentCustomers || []).forEach((c) => {
      const p = normalizeWaPhone(c.phone);
      if (p) map.set(p, { name: c.name || 'Valued Customer', phone: p, rawPhone: c.phone, ordersCount: c.ordersCount || 0 });
    });
    extraBroadcastContacts.forEach((c) => {
      const p = normalizeWaPhone(c.phone);
      if (p && !map.has(p)) map.set(p, { name: c.name || 'Valued Customer', phone: p, rawPhone: c.phone, ordersCount: 0, isExtra: true });
    });
    return Array.from(map.values());
  }

  function renderBroadcastCustomerQueue() {
    const list = document.getElementById('broadcastCustomersList');
    const prog = document.getElementById('broadcastProgressText');
    if (!list) return;
    const recipients = getBroadcastRecipients();
    const sentCount = recipients.filter((r) => broadcastSentSet.has(r.phone)).length;
    if (prog) {
      prog.textContent = `Total Recipients: ${recipients.length} • Sent: ${sentCount} / ${recipients.length}`;
    }

    if (recipients.length === 0) {
      list.innerHTML = `<div style="text-align:center;padding:24px 12px;color:var(--text-muted);font-size:0.86rem;">
        No customers in database yet. As customers order, they will automatically appear here — or add mobile numbers in the box above to send right now!
      </div>`;
      return;
    }

    list.innerHTML = recipients
      .map((r) => {
        const isSent = broadcastSentSet.has(r.phone);
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--border);flex-wrap:wrap;">
            <div>
              <div style="font-weight:700;font-size:0.9rem;">
                ${isSent ? '✅ ' : '👤 '}${escapeHtml(r.name)}
                ${r.ordersCount > 0 ? `<span style="font-size:0.74rem;color:var(--text-muted);font-weight:500;">(${r.ordersCount} order${r.ordersCount > 1 ? 's' : ''})</span>` : ''}
              </div>
              <div style="font-size:0.8rem;color:var(--text-muted);">📞 +${escapeHtml(r.phone)}</div>
            </div>
            <button type="button" data-bc-send="${escapeHtml(r.phone)}" data-bc-name="${escapeHtml(r.name)}" class="${isSent ? 'btn-secondary' : 'btn-whatsapp'}" style="padding:7px 12px;font-size:0.82rem;width:auto;">
              ${isSent ? '✅ Sent (Send Again)' : '💬 Send on WhatsApp'}
            </button>
          </div>`;
      })
      .join('');

    list.querySelectorAll('[data-bc-send]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const phone = btn.dataset.bcSend;
        const name = btn.dataset.bcName || 'Valued Customer';
        const rawMsg = document.getElementById('bcMessageText')?.value || '';
        const personalized = rawMsg.replace(/\{name\}/gi, name);
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(personalized)}`, '_blank', 'noopener');
        broadcastSentSet.add(phone);
        renderBroadcastCustomerQueue();
      });
    });
  }

  function renderBroadcastStudio() {
    if (!broadcastStudioInitialized) {
      broadcastStudioInitialized = true;
      ['bcPosterTitle', 'bcPosterBadge', 'bcPosterSub'].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', drawOfferPoster);
      });
      document.getElementById('downloadOfferPosterBtn')?.addEventListener('click', () => {
        const canvas = document.getElementById('offerPosterCanvas');
        if (!canvas) return;
        const link = document.createElement('a');
        link.download = `THE-MARWAR-RASOI-${activeBroadcastTplId}-offer.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        showToast('Offer Poster downloaded! Attach it on WhatsApp.');
      });
      document.getElementById('copyBroadcastMsgBtn')?.addEventListener('click', () => {
        const rawMsg = (document.getElementById('bcMessageText')?.value || '').replace(/\{name\}/gi, 'Valued Guest');
        copyTextToClipboard(rawMsg, 'Offer message copied! Paste in WhatsApp Broadcast or Status.');
      });
      document.getElementById('shareBroadcastWaBtn')?.addEventListener('click', () => {
        const rawMsg = (document.getElementById('bcMessageText')?.value || '').replace(/\{name\}/gi, 'Valued Guest');
        window.open(`https://wa.me/?text=${encodeURIComponent(rawMsg)}`, '_blank', 'noopener');
      });
      document.getElementById('addExtraBcNumsBtn')?.addEventListener('click', () => {
        const inp = document.getElementById('bcExtraNumbers');
        const parts = (inp?.value || '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
        let added = 0;
        parts.forEach((p) => {
          const norm = normalizeWaPhone(p);
          if (norm.length >= 10) {
            extraBroadcastContacts.push({ name: 'Valued Customer', phone: norm });
            added++;
          }
        });
        if (inp) inp.value = '';
        renderBroadcastCustomerQueue();
        if (added > 0) showToast(`Added ${added} number(s) to send list!`);
        else alert('Please enter valid 10-digit mobile number(s).');
      });
      document.getElementById('resetBroadcastSentBtn')?.addEventListener('click', () => {
        broadcastSentSet.clear();
        renderBroadcastCustomerQueue();
        showToast('Sent ticks reset');
      });
      applyBroadcastTemplate(activeBroadcastTplId);
    } else {
      drawOfferPoster();
    }
    renderBroadcastCustomerQueue();
  }

  // ===== AUTO-UNLOCK =====
  // Auto-unlock persistently once unlocked in the morning (survives backgrounding/restarts).
  // Only clears PIN if the server explicitly rejects with 401 (Invalid PIN); retries on temporary network/server wake-up.
  function autoUnlockSavedPin() {
    if (!adminPin) return;
    loginError.textContent = 'Reconnecting...';
    tryUnlock(adminPin)
      .then(() => {
        loginError.textContent = '';
      })
      .catch((err) => {
        if (err && (err.statusCode === 401 || err.statusCode === 403)) {
          try { localStorage.removeItem('qr_menu_admin_pin'); } catch (_) {}
          try { sessionStorage.removeItem('qr_menu_admin_pin'); } catch (_) {}
          adminPin = '';
          loginError.textContent = '';
        } else {
          loginError.textContent = 'Reconnecting to server...';
          setTimeout(autoUnlockSavedPin, 3000);
        }
      });
  }
  if (adminPin) {
    autoUnlockSavedPin();
  }
})();
