const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

const DEFAULT_STORE = {
  settings: {
    restaurantName: 'THE MARWAD RASOI',
    tagline: 'Authentic Flavors • Freshly Cooked • Order via WhatsApp',
    whatsappNumber: '919782221797',
    currency: '₹',
    upiId: 'vijay.singh725@ybl',
    paymentQrDataUrl: '',
    restaurantAddress: 'Maharana pratap road near rangoli garden',
    openHours: '11:00 AM – 11:00 PM',
    adminPin: '1234',
    deliveryFee: 30,
    freeDeliveryAbove: 499,
    publicMenuUrl: ''
  },
  menu: [
    {
      id: 'item-1',
      name: 'Paneer Tikka Platter',
      category: 'Starters',
      price: 249,
      isVeg: true,
      description: 'Char-grilled cottage cheese cubes marinated in spiced yogurt & herbs, served with mint chutney.',
      emoji: '🧀',
      imageUrl: '',
      available: true,
      bestseller: true
    },
    {
      id: 'item-2',
      name: 'Crispy Corn Salt & Pepper',
      category: 'Starters',
      price: 179,
      isVeg: true,
      description: 'Golden fried sweet corn kernels tossed with bell peppers, crushed pepper, and spring onions.',
      emoji: '🌽',
      imageUrl: '',
      available: true,
      bestseller: false
    },
    {
      id: 'item-3',
      name: 'Tandoori Chicken (Half)',
      category: 'Starters',
      price: 320,
      isVeg: false,
      description: 'Smoky clay-oven roasted chicken marinated overnight in traditional Kashmiri spices.',
      emoji: '🍗',
      imageUrl: '',
      available: true,
      bestseller: true
    },
    {
      id: 'item-4',
      name: 'Butter Paneer Masala',
      category: 'Main Course',
      price: 289,
      isVeg: true,
      description: 'Soft paneer simmered in rich, velvety tomato-cashew gravy finished with butter & kasuri methi.',
      emoji: '🍛',
      imageUrl: '',
      available: true,
      bestseller: true
    },
    {
      id: 'item-5',
      name: 'Dal Makhani',
      category: 'Main Course',
      price: 239,
      isVeg: true,
      description: 'Slow-cooked black lentils simmered overnight with cream, butter, and aromatic spices.',
      emoji: '🍲',
      imageUrl: '',
      available: true,
      bestseller: false
    },
    {
      id: 'item-6',
      name: 'Chicken Dum Biryani',
      category: 'Main Course',
      price: 349,
      isVeg: false,
      description: 'Fragrant long-grain basmati rice layered with spiced chicken, saffron, and caramelized onions. Served with raita.',
      emoji: '🍚',
      imageUrl: '',
      available: true,
      bestseller: true
    },
    {
      id: 'item-7',
      name: 'Garlic Butter Naan',
      category: 'Breads & Rice',
      price: 65,
      isVeg: true,
      description: 'Soft tandoor-baked flatbread topped with roasted garlic, fresh coriander, and melted butter.',
      emoji: '🫓',
      imageUrl: '',
      available: true,
      bestseller: false
    },
    {
      id: 'item-8',
      name: 'Jeera Basmati Rice',
      category: 'Breads & Rice',
      price: 149,
      isVeg: true,
      description: 'Fluffy steamed basmati rice tempered with roasted cumin seeds and pure ghee.',
      emoji: '🍚',
      imageUrl: '',
      available: true,
      bestseller: false
    },
    {
      id: 'item-9',
      name: 'Mango Lassi',
      category: 'Beverages',
      price: 119,
      isVeg: true,
      description: 'Thick, chilled Alphonso mango yogurt smoothie topped with crushed pistachios.',
      emoji: '🥭',
      imageUrl: '',
      available: true,
      bestseller: true
    },
    {
      id: 'item-10',
      name: 'Fresh Lime Soda',
      category: 'Beverages',
      price: 79,
      isVeg: true,
      description: 'Refreshing sparkling lime cooler with a pinch of rock salt and mint.',
      emoji: '🍋',
      imageUrl: '',
      available: true,
      bestseller: false
    },
    {
      id: 'item-11',
      name: 'Hot Gulab Jamun (2 pcs)',
      category: 'Desserts',
      price: 99,
      isVeg: true,
      description: 'Melt-in-mouth khoya dumplings soaked in warm cardamom-rose sugar syrup.',
      emoji: '🍮',
      imageUrl: '',
      available: true,
      bestseller: false
    }
  ],
  orders: [],
  orderCounter: 1001
};

const STATIC_MENU_FILE = path.join(PUBLIC_DIR, 'menu-data.json');

function syncStaticMenuSnapshot(data) {
  try {
    const { adminPin, ...publicSettings } = data.settings || {};
    const snapshot = {
      settings: publicSettings,
      menu: data.menu || []
    };
    fs.writeFileSync(STATIC_MENU_FILE, JSON.stringify(snapshot, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to sync public/menu-data.json:', err);
  }
}

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_FILE)) {
    fs.writeFileSync(STORE_FILE, JSON.stringify(DEFAULT_STORE, null, 2), 'utf8');
  }
  if (!fs.existsSync(STATIC_MENU_FILE)) {
    try {
      const current = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
      syncStaticMenuSnapshot(current);
    } catch (_) {
      syncStaticMenuSnapshot(DEFAULT_STORE);
    }
  }
}

function readStore() {
  ensureStore();
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to read store.json, resetting:', err);
    fs.writeFileSync(STORE_FILE, JSON.stringify(DEFAULT_STORE, null, 2), 'utf8');
    return JSON.parse(JSON.stringify(DEFAULT_STORE));
  }
}

function writeStore(data) {
  ensureStore();
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
  syncStaticMenuSnapshot(data);
}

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

function verifyAdmin(req, store) {
  const pin = req.headers['x-admin-pin'] || '';
  return String(pin) === String(store.settings.adminPin || '1234');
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
    // Health check endpoint for uptime monitors / Render
    if (pathname === '/health' && method === 'GET') {
      return sendJson(res, 200, { status: 'ok', uptime: Math.floor(process.uptime()) });
    }

    // Public API: get menu & public restaurant settings
    if (pathname === '/api/config' && method === 'GET') {
      const store = readStore();
      const { adminPin, ...publicSettings } = store.settings;
      return sendJson(res, 200, {
        settings: publicSettings,
        menu: store.menu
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
      const store = readStore();
      if (String(body.pin || '') === String(store.settings.adminPin || '1234')) {
        return sendJson(res, 200, { ok: true });
      }
      return sendJson(res, 401, { error: 'Invalid Admin PIN' });
    }

    // Admin: Update settings
    if (pathname === '/api/settings' && method === 'PUT') {
      const store = readStore();
      if (!verifyAdmin(req, store)) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await parseBody(req);
      const allowed = [
        'restaurantName',
        'tagline',
        'whatsappNumber',
        'currency',
        'upiId',
        'paymentQrDataUrl',
        'restaurantAddress',
        'openHours',
        'deliveryFee',
        'freeDeliveryAbove',
        'publicMenuUrl'
      ];
      for (const key of allowed) {
        if (body[key] !== undefined) {
          store.settings[key] = body[key];
        }
      }
      if (body.newAdminPin && String(body.newAdminPin).trim().length >= 4) {
        store.settings.adminPin = String(body.newAdminPin).trim();
      }
      writeStore(store);
      const { adminPin, ...publicSettings } = store.settings;
      return sendJson(res, 200, { settings: publicSettings });
    }

    // Admin: Add menu item
    if (pathname === '/api/menu' && method === 'POST') {
      const store = readStore();
      if (!verifyAdmin(req, store)) return sendJson(res, 401, { error: 'Unauthorized' });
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
      store.menu.push(newItem);
      writeStore(store);
      return sendJson(res, 201, { item: newItem });
    }

    // Admin: Update or delete menu item
    const menuMatch = pathname.match(/^\/api\/menu\/([^/]+)$/);
    if (menuMatch) {
      const itemId = decodeURIComponent(menuMatch[1]);
      const store = readStore();
      if (!verifyAdmin(req, store)) return sendJson(res, 401, { error: 'Unauthorized' });
      const idx = store.menu.findIndex((m) => m.id === itemId);
      if (idx === -1) return sendJson(res, 404, { error: 'Item not found' });

      if (method === 'PUT') {
        const body = await parseBody(req);
        store.menu[idx] = {
          ...store.menu[idx],
          ...body,
          id: itemId,
          price: body.price !== undefined ? Number(body.price) : store.menu[idx].price
        };
        writeStore(store);
        return sendJson(res, 200, { item: store.menu[idx] });
      }
      if (method === 'DELETE') {
        store.menu.splice(idx, 1);
        writeStore(store);
        return sendJson(res, 200, { deleted: true });
      }
    }

    // Public: Place order (records order & returns Order ID before opening WhatsApp)
    if (pathname === '/api/orders' && method === 'POST') {
      const body = await parseBody(req);
      const store = readStore();
      if (!Array.isArray(body.items) || body.items.length === 0) {
        return sendJson(res, 400, { error: 'Order must contain at least one item' });
      }
      if (!body.customer || !body.customer.name || !body.customer.phone || !body.customer.address) {
        return sendJson(res, 400, { error: 'Customer name, contact number, and address are required' });
      }

      const orderNum = store.orderCounter || 1001;
      store.orderCounter = orderNum + 1;
      const orderId = `ORD-${orderNum}`;

      const subtotal = body.items.reduce((sum, i) => sum + Number(i.price) * Number(i.qty), 0);
      const deliveryFee =
        store.settings.freeDeliveryAbove > 0 && subtotal >= store.settings.freeDeliveryAbove
          ? 0
          : Number(store.settings.deliveryFee || 0);
      const total = subtotal + deliveryFee;

      const order = {
        id: orderId,
        createdAt: new Date().toISOString(),
        status: 'pending_payment',
        items: body.items.map((i) => ({
          id: i.id,
          name: String(i.name),
          price: Number(i.price),
          qty: Number(i.qty)
        })),
        subtotal,
        deliveryFee,
        total,
        customer: {
          name: String(body.customer.name).trim(),
          phone: String(body.customer.phone).trim(),
          address: String(body.customer.address).trim(),
          locationUrl: String(body.customer.locationUrl || '').trim(),
          lat: body.customer.lat ?? null,
          lng: body.customer.lng ?? null,
          notes: String(body.customer.notes || '').trim()
        }
      };

      store.orders.unshift(order);
      // Keep latest 500 orders
      if (store.orders.length > 500) store.orders = store.orders.slice(0, 500);
      writeStore(store);
      return sendJson(res, 201, { order });
    }

    // Admin: Get all orders
    if (pathname === '/api/orders' && method === 'GET') {
      const store = readStore();
      if (!verifyAdmin(req, store)) return sendJson(res, 401, { error: 'Unauthorized' });
      return sendJson(res, 200, { orders: store.orders });
    }

    // Admin: Update order status
    const orderMatch = pathname.match(/^\/api\/orders\/([^/]+)$/);
    if (orderMatch && method === 'PATCH') {
      const orderId = decodeURIComponent(orderMatch[1]);
      const store = readStore();
      if (!verifyAdmin(req, store)) return sendJson(res, 401, { error: 'Unauthorized' });
      const order = store.orders.find((o) => o.id === orderId);
      if (!order) return sendJson(res, 404, { error: 'Order not found' });
      const body = await parseBody(req);
      if (body.status) order.status = String(body.status);
      writeStore(store);
      return sendJson(res, 200, { order });
    }

    // Static routes
    if (pathname === '/' || pathname === '/index.html') {
      return serveStatic(res, 'index.html');
    }
    if (pathname === '/admin' || pathname === '/admin.html') {
      return serveStatic(res, 'admin.html');
    }
    return serveStatic(res, pathname.replace(/^\/+/, ''));
  } catch (err) {
    console.error('Server error:', err);
    return sendJson(res, 500, { error: err.message || 'Internal Server Error' });
  }
});

ensureStore();
server.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalIPv4s();
  console.log(`\n🍽️  WhatsApp QR Menu App is running!`);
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
    const intervalMs = 10 * 60 * 1000; // every 10 minutes
    console.log(`   Keep-Alive    : Pinging ${healthEndpoint} every 10 minutes`);
    setInterval(() => {
      fetch(healthEndpoint)
        .then((r) => console.log(`[keep-alive] ${new Date().toISOString()} -> HTTP ${r.status}`))
        .catch((err) => console.warn(`[keep-alive] ping failed: ${err.message}`));
    }, intervalMs);
  }
});
