const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const db = require('./db');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

function getLocalIPv4s() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function parseBody(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function verifyAdmin(req) {
  const pin = req.headers['x-admin-pin'] || '';
  const settings = await db.getSettings();
  return String(pin) === String(settings.adminPin || '1234');
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

function serveStatic(res, filePath) {
  const safePath = path.normalize(filePath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, safePath);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;
  const method = req.method.toUpperCase();

  try {
    // Health check endpoint
    if (pathname === '/health' && method === 'GET') {
      const dbStatus = db.getDbStatus();
      return sendJson(res, 200, {
        status: 'ok',
        uptime: Math.floor(process.uptime()),
        db: dbStatus.mode,
        dbName: dbStatus.dbName
      });
    }

    // Public API: get menu & public restaurant settings
    if (pathname === '/api/config' && method === 'GET') {
      const [settings, menu] = await Promise.all([db.getSettings(), db.getMenu()]);
      const { adminPin, ...publicSettings } = settings;
      return sendJson(res, 200, {
        settings: publicSettings,
        menu,
        dbStatus: db.getDbStatus()
      });
    }

    // Network info for QR code generation
    if (pathname === '/api/network-info' && method === 'GET') {
      const ips = getLocalIPv4s();
      return sendJson(res, 200, {
        port: Number(PORT),
        localIps: ips,
        suggestedLanUrl: ips.length > 0 ? `http://${ips[0]}:${PORT}` : `http://localhost:${PORT}`
      });
    }

    // Verify Admin PIN
    if (pathname === '/api/admin/login' && method === 'POST') {
      const body = await parseBody(req);
      const settings = await db.getSettings();
      if (String(body.pin || '') === String(settings.adminPin || '1234')) {
        return sendJson(res, 200, { ok: true, dbStatus: db.getDbStatus() });
      }
      return sendJson(res, 401, { error: 'Invalid Admin PIN' });
    }

    // Admin: Reset all transactional records (fresh app — keeps Menu & Settings)
    if (pathname === '/api/admin/reset-data' && method === 'POST') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const result = await db.resetAllRecords();
      return sendJson(res, 200, { ok: true, ...result });
    }

    // Admin: Update settings
    if (pathname === '/api/settings' && method === 'PUT') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await parseBody(req);
      const allowed = [
        'restaurantName',
        'tagline',
        'whatsappNumber',
        'currency',
        'upiId',
        'paymentQrDataUrl',
        'paymentQrName',
        'paymentQrNote',
        'restaurantAddress',
        'openHours',
        'deliveryFee',
        'freeDeliveryAbove',
        'deliveryRadiusKm',
        'restaurantLat',
        'restaurantLng',
        'scratchCouponsEnabled',
        'scratchMinOrder',
        'scratchExpiryDays',
        'categoryOrder',
        'publicMenuUrl',
        'isOnline'
      ];
      const patch = {};
      for (const key of allowed) {
        if (body[key] !== undefined) patch[key] = body[key];
      }
      if (patch.deliveryRadiusKm !== undefined) {
        patch.deliveryRadiusKm = Math.max(0, Number(patch.deliveryRadiusKm) || 0);
      }
      if (patch.scratchMinOrder !== undefined) {
        patch.scratchMinOrder = Math.max(0, Number(patch.scratchMinOrder) || 0);
      }
      if (patch.scratchExpiryDays !== undefined) {
        patch.scratchExpiryDays = Math.max(1, Number(patch.scratchExpiryDays) || 10);
      }
      if (patch.scratchCouponsEnabled !== undefined) {
        patch.scratchCouponsEnabled = Boolean(patch.scratchCouponsEnabled);
      }
      if (patch.restaurantLat !== undefined && patch.restaurantLat !== '') {
        patch.restaurantLat = Number(patch.restaurantLat);
      }
      if (patch.restaurantLng !== undefined && patch.restaurantLng !== '') {
        patch.restaurantLng = Number(patch.restaurantLng);
      }
      if (body.newAdminPin && String(body.newAdminPin).trim().length >= 4) {
        patch.adminPin = String(body.newAdminPin).trim();
      }
      const updated = await db.updateSettings(patch);
      const { adminPin, ...publicSettings } = updated;
      return sendJson(res, 200, { settings: publicSettings });
    }

    // Admin: Add menu item
    if (pathname === '/api/menu' && method === 'POST') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await parseBody(req);
      if (!body.name || body.price === undefined) {
        return sendJson(res, 400, { error: 'Name and price are required' });
      }
      const newItem = {
        id: 'item-' + Date.now(),
        name: String(body.name).trim(),
        category: String(body.category || 'Main Course').trim(),
        price: Number(body.price) || 0,
        isVeg: body.isVeg !== false,
        description: String(body.description || '').trim(),
        emoji: String(body.emoji || '🍽️').trim(),
        imageUrl: String(body.imageUrl || '').trim(),
        available: body.available !== false,
        bestseller: Boolean(body.bestseller)
      };
      const saved = await db.addMenuItem(newItem);
      return sendJson(res, 201, { item: saved });
    }

    // Admin: Delete entire menu category (and all items in it)
    const menuCatMatch = pathname.match(/^\/api\/menu\/category\/([^/]+)$/);
    if (menuCatMatch && method === 'DELETE') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const catName = decodeURIComponent(menuCatMatch[1]);
      const deletedCount = await db.deleteMenuCategory(catName);
      return sendJson(res, 200, { deleted: true, category: catName, deletedCount });
    }

    // Admin: Update or delete menu item
    const menuMatch = pathname.match(/^\/api\/menu\/([^/]+)$/);
    if (menuMatch) {
      const itemId = decodeURIComponent(menuMatch[1]);
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });

      if (method === 'PUT') {
        const body = await parseBody(req);
        const patch = { ...body };
        if (patch.price !== undefined) patch.price = Number(patch.price);
        const updated = await db.updateMenuItem(itemId, patch);
        if (!updated) return sendJson(res, 404, { error: 'Item not found' });
        return sendJson(res, 200, { item: updated });
      }
      if (method === 'DELETE') {
        const deleted = await db.deleteMenuItem(itemId);
        if (!deleted) return sendJson(res, 404, { error: 'Item not found' });
        return sendJson(res, 200, { deleted: true });
      }
    }

    // Public: Place order (records order + customer in DB)
    if (pathname === '/api/orders' && method === 'POST') {
      const currentSettings = await db.getSettings();
      if (currentSettings.isOnline === false) {
        return sendJson(res, 403, { error: `${currentSettings.restaurantName || 'Restaurant'} is currently OFFLINE and not accepting orders right now.` });
      }
      const body = await parseBody(req);
      if (!Array.isArray(body.items) || body.items.length === 0) {
        return sendJson(res, 400, { error: 'Order must contain at least one item' });
      }
      if (!body.customer || !body.customer.name || !body.customer.phone || !body.customer.address) {
        return sendJson(res, 400, { error: 'Customer name, contact number, and address are required' });
      }
      // Enforce Delivery Radius (km) if configured in Settings and customer GPS is provided
      const radiusKm = Number(currentSettings.deliveryRadiusKm || 0);
      const restLat = Number(currentSettings.restaurantLat);
      const restLng = Number(currentSettings.restaurantLng);
      let custLat = body.customer.lat != null && body.customer.lat !== '' ? Number(body.customer.lat) : null;
      let custLng = body.customer.lng != null && body.customer.lng !== '' ? Number(body.customer.lng) : null;
      if ((custLat == null || Number.isNaN(custLat)) && body.customer.locationUrl) {
        const m = String(body.customer.locationUrl).match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
        if (m) {
          custLat = Number(m[1]);
          custLng = Number(m[2]);
        }
      }
      if (
        Number.isFinite(restLat) &&
        Number.isFinite(restLng) &&
        Number.isFinite(custLat) &&
        Number.isFinite(custLng)
      ) {
        const toRad = (deg) => (deg * Math.PI) / 180;
        const dLat = toRad(custLat - restLat);
        const dLng = toRad(custLng - restLng);
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(toRad(restLat)) * Math.cos(toRad(custLat)) * Math.sin(dLng / 2) ** 2;
        const distKm = Number((6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
        body.customer.lat = custLat;
        body.customer.lng = custLng;
        body.customer.distanceKm = distKm;
        if (radiusKm > 0 && distKm > radiusKm) {
          return sendJson(res, 400, {
            error: `Sorry! Your location is ${distKm.toFixed(1)} km away. ${currentSettings.restaurantName || 'We'} currently deliver within ${radiusKm} km.`
          });
        }
      }
      let order;
      try {
        order = await db.createOrder({
          items: body.items,
          customer: body.customer,
          couponCode: body.couponCode || '',
          isBulkOrder: Boolean(body.isBulkOrder),
          scheduledDeliveryAt: body.scheduledDeliveryAt || ''
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message || 'Could not place order' });
      }
      return sendJson(res, 201, { order });
    }

    // Public: Check if customer qualifies for 1st-order 25% OFF + return any delivered Scratch Card Coupons
    if (pathname === '/api/customers/offer-status' && method === 'GET') {
      const phone = urlObj.searchParams.get('phone') || '';
      const offer = await db.getCustomerOfferStatus(phone);
      return sendJson(res, 200, offer);
    }

    // Public: Validate Scratch Card Coupon against cart (excludes Mutton items, min ₹499)
    if (pathname === '/api/coupons/validate' && method === 'POST') {
      const body = await parseBody(req);
      const settings = await db.getSettings();
      const items = Array.isArray(body.items) ? body.items : [];
      const subtotal = items.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 0), 0);
      const deliveryFee =
        settings.freeDeliveryAbove > 0 && subtotal >= settings.freeDeliveryAbove
          ? 0
          : Number(settings.deliveryFee || 0);
      const result = await db.evaluateCouponForCart({
        code: body.code,
        items,
        deliveryFee,
        customerPhone: body.customerPhone || ''
      });
      if (!result.valid) return sendJson(res, 400, { error: result.error });
      return sendJson(res, 200, result);
    }

    // Public: Fetch Scratch Card Coupon details
    const couponGetMatch = pathname.match(/^\/api\/coupons\/([^/]+)$/);
    if (couponGetMatch && method === 'GET') {
      const code = decodeURIComponent(couponGetMatch[1]);
      const coupon = await db.getCouponByCode(code);
      if (!coupon) return sendJson(res, 404, { error: 'Scratch card not found' });
      const settings = await db.getSettings();
      return sendJson(res, 200, {
        coupon,
        restaurantName: settings.restaurantName || 'THE MARWAD RASOI',
        openHours: settings.openHours || ''
      });
    }

    // Public: Mark Scratch Card as scratched
    const couponScratchMatch = pathname.match(/^\/api\/coupons\/([^/]+)\/scratch$/);
    if (couponScratchMatch && method === 'POST') {
      const code = decodeURIComponent(couponScratchMatch[1]);
      const coupon = await db.markCouponScratched(code);
      if (!coupon) return sendJson(res, 404, { error: 'Scratch card not found' });
      return sendJson(res, 200, { coupon });
    }

    // Admin: Get all orders
    if (pathname === '/api/orders' && method === 'GET') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const orders = await db.getOrders();
      return sendJson(res, 200, { orders });
    }

    // Admin: Update order status
    const orderMatch = pathname.match(/^\/api\/orders\/([^/]+)$/);
    if (orderMatch && method === 'PATCH') {
      const orderId = decodeURIComponent(orderMatch[1]);
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await parseBody(req);
      const updated = await db.updateOrderStatus(orderId, body.status);
      if (!updated) return sendJson(res, 404, { error: 'Order not found' });
      return sendJson(res, 200, { order: updated });
    }

    // Admin: Daily Sales Report
    if (pathname === '/api/sales' && method === 'GET') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const sales = await db.getDailySales();
      return sendJson(res, 200, { sales, dbStatus: db.getDbStatus() });
    }

    // Admin: Daily Expenses (Staff, Vegetables, Grocery, Other)
    if (pathname === '/api/expenses' && method === 'GET') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const data = await db.getExpenses();
      return sendJson(res, 200, data);
    }

    if (pathname === '/api/expenses' && method === 'POST') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await parseBody(req);
      if (body.amount === undefined || Number(body.amount) <= 0) {
        return sendJson(res, 400, { error: 'Valid expense amount is required' });
      }
      const expense = await db.addExpense(body);
      return sendJson(res, 201, { expense });
    }

    const expMatch = pathname.match(/^\/api\/expenses\/([^/]+)$/);
    if (expMatch && method === 'DELETE') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const expenseId = decodeURIComponent(expMatch[1]);
      const deleted = await db.deleteExpense(expenseId);
      if (!deleted) return sendJson(res, 404, { error: 'Expense not found' });
      return sendJson(res, 200, { deleted: true });
    }

    // ===== SYNCED DINE-IN TABLES (CUSTOMER QR + WAITER MANUAL ORDERS) =====
    if (pathname === '/api/tables' && method === 'GET') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const tables = await db.getTables();
      return sendJson(res, 200, { tables });
    }

    const tableCustOrderMatch = pathname.match(/^\/api\/tables\/([^/]+)\/customer-order$/);
    if (tableCustOrderMatch && method === 'POST') {
      const tableNo = decodeURIComponent(tableCustOrderMatch[1]);
      const existingTable = await db.getTable(tableNo);
      if (existingTable && (existingTable.status === 'occupied' || (existingTable.items && existingTable.items.length > 0))) {
        return sendJson(res, 403, {
          error: `Table ${tableNo} is currently active. Please ask your waiter to add more items or settle the bill first.`
        });
      }
      const body = await parseBody(req);
      if (!Array.isArray(body.items) || body.items.length === 0) {
        return sendJson(res, 400, { error: 'Order must contain at least one item' });
      }
      const result = await db.addCustomerOrderToTable(tableNo, {
        items: body.items,
        customer: body.customer || {}
      });
      return sendJson(res, 201, result);
    }

    const tableWaiterMatch = pathname.match(/^\/api\/tables\/([^/]+)\/waiter-update$/);
    if (tableWaiterMatch && method === 'POST') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const tableNo = decodeURIComponent(tableWaiterMatch[1]);
      const body = await parseBody(req);
      const table = await db.waiterUpdateTable(tableNo, body);
      return sendJson(res, 200, { table });
    }

    const tableKitchenMatch = pathname.match(/^\/api\/tables\/([^/]+)\/send-kitchen$/);
    if (tableKitchenMatch && method === 'POST') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const tableNo = decodeURIComponent(tableKitchenMatch[1]);
      const result = await db.sendTableToKitchen(tableNo);
      return sendJson(res, 201, result);
    }

    const tableCheckoutMatch = pathname.match(/^\/api\/tables\/([^/]+)\/checkout$/);
    if (tableCheckoutMatch && method === 'POST') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const tableNo = decodeURIComponent(tableCheckoutMatch[1]);
      const body = await parseBody(req);
      const result = await db.checkoutTable(tableNo, body);
      return sendJson(res, 200, result);
    }

    const tableGetMatch = pathname.match(/^\/api\/tables\/([^/]+)$/);
    if (tableGetMatch && method === 'GET') {
      const tableNo = decodeURIComponent(tableGetMatch[1]);
      const table = await db.getTable(tableNo);
      return sendJson(res, 200, { table });
    }

    // Admin: Customers Directory (name, mobile no, address, location, orders, total spent)
    if (pathname === '/api/customers' && method === 'GET') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const customers = await db.getCustomers();
      return sendJson(res, 200, { customers, dbStatus: db.getDbStatus() });
    }

    // ===== ADMIN: RIDERS MANAGEMENT =====
    if (pathname === '/api/riders' && method === 'GET') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const riders = await db.getRiders();
      return sendJson(res, 200, { riders });
    }

    if (pathname === '/api/riders' && method === 'POST') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await parseBody(req);
      if (!body.name || !body.phone) {
        return sendJson(res, 400, { error: 'Rider name and mobile number are required' });
      }
      const rider = await db.addRider({
        name: body.name,
        phone: body.phone,
        vehicleNo: body.vehicleNo || '',
        feePerDelivery: body.feePerDelivery ?? 30
      });
      return sendJson(res, 201, { rider });
    }

    const riderSettleMatch = pathname.match(/^\/api\/riders\/([^/]+)\/settle$/);
    if (riderSettleMatch && method === 'POST') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const riderId = decodeURIComponent(riderSettleMatch[1]);
      const body = await parseBody(req);
      const rider = await db.settleRiderPayout(riderId, body.amount);
      if (!rider) return sendJson(res, 404, { error: 'Rider not found' });
      return sendJson(res, 200, { rider });
    }

    const riderMatch = pathname.match(/^\/api\/riders\/([^/]+)$/);
    if (riderMatch) {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const riderId = decodeURIComponent(riderMatch[1]);
      if (method === 'PUT') {
        const body = await parseBody(req);
        const rider = await db.updateRider(riderId, body);
        if (!rider) return sendJson(res, 404, { error: 'Rider not found' });
        return sendJson(res, 200, { rider });
      }
      if (method === 'DELETE') {
        const deleted = await db.deleteRider(riderId);
        if (!deleted) return sendJson(res, 404, { error: 'Rider not found' });
        return sendJson(res, 200, { deleted: true });
      }
    }

    // Admin: Assign rider to order (generates 4-digit pickupOtp & dropOtp)
    const assignMatch = pathname.match(/^\/api\/orders\/([^/]+)\/assign-rider$/);
    if (assignMatch && method === 'POST') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const orderId = decodeURIComponent(assignMatch[1]);
      const body = await parseBody(req);
      if (!body.riderId) return sendJson(res, 400, { error: 'riderId is required' });
      const order = await db.assignRiderToOrder(orderId, body.riderId);
      return sendJson(res, 200, { order });
    }

    // Admin: Broadcast confirmed order to ALL active riders (first to accept gets the ride)
    const broadcastMatch = pathname.match(/^\/api\/orders\/([^/]+)\/broadcast-riders$/);
    if (broadcastMatch && method === 'POST') {
      if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Unauthorized' });
      const orderId = decodeURIComponent(broadcastMatch[1]);
      const order = await db.broadcastOrderToRiders(orderId);
      return sendJson(res, 200, { order });
    }

    // ===== RIDER DELIVERY & LIVE TRACKING PORTAL APIs =====
    if (pathname === '/api/rider-orders' && method === 'GET') {
      const rawPhone = urlObj.searchParams.get('phone') || '';
      let digits = String(rawPhone).replace(/[^\d]/g, '');
      if (digits.startsWith('00')) digits = digits.slice(2);
      if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
      if (digits.length === 10) digits = '91' + digits;
      if (!digits) return sendJson(res, 400, { error: 'Rider mobile number is required' });

      const [riders, orders, settings] = await Promise.all([db.getRiders(), db.getOrders(200), db.getSettings()]);
      const rider = riders.find((r) => {
        let rp = String(r.phone || '').replace(/[^\d]/g, '');
        if (rp.length === 11 && rp.startsWith('0')) rp = rp.slice(1);
        if (rp.length === 10) rp = '91' + rp;
        return rp === digits || r.phoneNormalized === digits;
      });
      if (!rider) {
        return sendJson(res, 404, { error: 'Rider mobile number not registered. Ask the restaurant owner to add you in the Riders tab.' });
      }

      const assigned = orders
        .filter((o) => o.delivery && o.delivery.riderId === rider.id)
        .map((o) => {
          const { pickupOtp, dropOtp, ...safeDelivery } = o.delivery;
          return {
            id: o.id,
            createdAt: o.createdAt,
            status: o.status,
            items: o.items,
            total: o.total,
            customer: o.customer,
            delivery: safeDelivery
          };
        });

      // Open rides broadcasted to all active riders (first to accept gets it!)
      const availableOrders = rider.active === false
        ? []
        : orders
            .filter(
              (o) =>
                !o.delivery &&
                o.orderType !== 'dine_in' &&
                (o.riderBroadcast || o.status === 'paid' || o.status === 'preparing') &&
                o.status !== 'delivered' &&
                o.status !== 'cancelled'
            )
            .map((o) => {
              const distKm = o.customer && o.customer.distanceKm != null ? Number(o.customer.distanceKm) : null;
              const payout =
                o.riderPayout != null
                  ? Number(o.riderPayout)
                  : db.calculateRiderDistanceFee(distKm, rider.feePerDelivery || 40);
              return {
                id: o.id,
                createdAt: o.createdAt,
                status: o.status,
                items: o.items,
                total: o.total,
                distanceKm: distKm,
                riderFee: payout,
                customer: {
                  name: o.customer.name,
                  address: o.customer.address,
                  locationUrl: o.customer.locationUrl || ''
                }
              };
            });

      return sendJson(res, 200, {
        rider,
        restaurant: {
          name: settings.restaurantName,
          address: settings.restaurantAddress,
          whatsappNumber: settings.whatsappNumber,
          currency: settings.currency
        },
        availableOrders,
        orders: assigned
      });
    }

    // Rider: First-come-first-served accept ride
    const delivAcceptMatch = pathname.match(/^\/api\/delivery\/([^/]+)\/accept$/);
    if (delivAcceptMatch && method === 'POST') {
      const orderId = decodeURIComponent(delivAcceptMatch[1]);
      const body = await parseBody(req);
      if (!body.riderId) return sendJson(res, 400, { error: 'riderId is required' });
      const order = await db.claimOrderByRider(orderId, body.riderId);
      const { pickupOtp, dropOtp, ...safeDelivery } = order.delivery;
      return sendJson(res, 200, { ok: true, order: { ...order, delivery: safeDelivery } });
    }

    const delivGetMatch = pathname.match(/^\/api\/delivery\/([^/]+)$/);
    if (delivGetMatch && method === 'GET') {
      const orderId = decodeURIComponent(delivGetMatch[1]);
      const order = await db.getOrderById(orderId);
      if (!order || !order.delivery) {
        return sendJson(res, 404, { error: 'Delivery assignment not found' });
      }
      const settings = await db.getSettings();
      // Hide secret OTPs from rider API response so rider must get them from restaurant & customer
      const { pickupOtp, dropOtp, ...safeDelivery } = order.delivery;
      return sendJson(res, 200, {
        restaurant: {
          name: settings.restaurantName,
          address: settings.restaurantAddress,
          whatsappNumber: settings.whatsappNumber,
          currency: settings.currency
        },
        order: {
          id: order.id,
          status: order.status,
          items: order.items,
          total: order.total,
          customer: order.customer,
          delivery: safeDelivery
        }
      });
    }

    const delivLocMatch = pathname.match(/^\/api\/delivery\/([^/]+)\/location$/);
    if (delivLocMatch && method === 'POST') {
      const orderId = decodeURIComponent(delivLocMatch[1]);
      const body = await parseBody(req);
      if (body.lat === undefined || body.lng === undefined) {
        return sendJson(res, 400, { error: 'lat and lng required' });
      }
      const result = await db.updateRiderLiveLocation(orderId, body.lat, body.lng);
      return sendJson(res, 200, result);
    }

    const delivPickupMatch = pathname.match(/^\/api\/delivery\/([^/]+)\/verify-pickup$/);
    if (delivPickupMatch && method === 'POST') {
      const orderId = decodeURIComponent(delivPickupMatch[1]);
      const body = await parseBody(req);
      const order = await db.verifyPickupOtp(orderId, body.otp);
      const { pickupOtp, dropOtp, ...safeDelivery } = order.delivery;
      return sendJson(res, 200, { ok: true, status: order.status, delivery: safeDelivery });
    }

    const delivDropMatch = pathname.match(/^\/api\/delivery\/([^/]+)\/verify-drop$/);
    if (delivDropMatch && method === 'POST') {
      const orderId = decodeURIComponent(delivDropMatch[1]);
      const body = await parseBody(req);
      const order = await db.verifyDropOtp(orderId, body.otp);
      const { pickupOtp, dropOtp, ...safeDelivery } = order.delivery;
      return sendJson(res, 200, { ok: true, status: order.status, delivery: safeDelivery });
    }

    // Static routes
    if (pathname === '/' || pathname === '/index.html') {
      return serveStatic(res, 'index.html');
    }
    if (pathname === '/admin' || pathname === '/admin.html') {
      return serveStatic(res, 'admin.html');
    }
    if (pathname === '/rider' || pathname === '/rider.html') {
      return serveStatic(res, 'rider.html');
    }
    return serveStatic(res, pathname.replace(/^\/+/, ''));
  } catch (err) {
    console.error('Server error:', err);
    return sendJson(res, 500, { error: err.message || 'Internal Server Error' });
  }
});

(async () => {
  await db.initDb();
  server.listen(PORT, '0.0.0.0', () => {
    const ips = getLocalIPv4s();
    const st = db.getDbStatus();
    console.log(`\n🍽️  WhatsApp QR Menu App is running!`);
    console.log(`   Database      : ${st.mode === 'mongodb' ? `MongoDB Atlas (${st.dbName})` : 'Local JSON File'}`);
    console.log(`   Customer Menu : http://localhost:${PORT}`);
    console.log(`   Owner Admin   : http://localhost:${PORT}/admin  (Default PIN: 1234)`);
    if (ips.length > 0) {
      console.log(`   Phone/Wi-Fi   : http://${ips[0]}:${PORT}`);
    }
    console.log('');

    // Keep-alive health ping on Render (uses Render's built-in RENDER_EXTERNAL_URL)
    const keepAliveUrl = process.env.KEEP_ALIVE_URL || process.env.RENDER_EXTERNAL_URL;
    if (keepAliveUrl) {
      const healthEndpoint = keepAliveUrl.replace(/\/+$/, '') + '/health';
      const intervalMs = 10 * 60 * 1000;
      console.log(`   Keep-Alive    : Pinging ${healthEndpoint} every 10 minutes`);
      setInterval(() => {
        fetch(healthEndpoint)
          .then((r) => console.log(`[keep-alive] ${new Date().toISOString()} -> HTTP ${r.status}`))
          .catch((err) => console.warn(`[keep-alive] ping failed: ${err.message}`));
      }, intervalMs);
    }
  });
})();
