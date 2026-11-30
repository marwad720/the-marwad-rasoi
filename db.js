const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const STATIC_MENU_FILE = path.join(__dirname, 'public', 'menu-data.json');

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
  customers: [],
  riders: [],
  expenses: [],
  tables: [],
  orderCounter: 1001
};

let mongoClient = null;
let mongoDb = null;
let dbMode = 'file';
let dbName = 'local_json';

function getISTDateKey(isoString) {
  const d = isoString ? new Date(isoString) : new Date();
  // Format YYYY-MM-DD in Asia/Kolkata
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year').value;
  const m = parts.find((p) => p.type === 'month').value;
  const day = parts.find((p) => p.type === 'day').value;
  return `${y}-${m}-${day}`;
}

function normalizePhone(phone) {
  let digits = String(phone || '').replace(/[^\d]/g, '');
  if (digits.length === 10) digits = '91' + digits;
  return digits || String(phone || '').trim();
}

// ===== LOCAL FILE HELPERS =====
function syncStaticMenuSnapshot(settings, menu) {
  try {
    const { adminPin, ...publicSettings } = settings || {};
    fs.writeFileSync(STATIC_MENU_FILE, JSON.stringify({ settings: publicSettings, menu: menu || [] }, null, 2), 'utf8');
  } catch (_) {}
}

function ensureLocalStore() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORE_FILE)) {
    fs.writeFileSync(STORE_FILE, JSON.stringify(DEFAULT_STORE, null, 2), 'utf8');
  }
}

function readLocalStore() {
  ensureLocalStore();
  try {
    const data = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
    if (!Array.isArray(data.customers)) data.customers = [];
    if (!Array.isArray(data.orders)) data.orders = [];
    if (!Array.isArray(data.riders)) data.riders = [];
    if (!Array.isArray(data.expenses)) data.expenses = [];
    if (!Array.isArray(data.tables)) data.tables = [];
    return data;
  } catch (_) {
    fs.writeFileSync(STORE_FILE, JSON.stringify(DEFAULT_STORE, null, 2), 'utf8');
    return JSON.parse(JSON.stringify(DEFAULT_STORE));
  }
}

function writeLocalStore(data) {
  ensureLocalStore();
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
  syncStaticMenuSnapshot(data.settings, data.menu);
}

// ===== INIT DB =====
async function initDb() {
  const uri = (process.env.MONGODB_URI || '').trim();
  if (uri) {
    try {
      const { MongoClient } = require('mongodb');
      mongoClient = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
      await mongoClient.connect();
      dbName = (process.env.MONGODB_DB || 'the_marwad_rasoi').trim();
      mongoDb = mongoClient.db(dbName);
      dbMode = 'mongodb';

      // Seed settings if missing
      const settingsCol = mongoDb.collection('settings');
      const existingSettings = await settingsCol.findOne({ _id: 'restaurant_config' });
      if (!existingSettings) {
        await settingsCol.insertOne({ _id: 'restaurant_config', ...DEFAULT_STORE.settings });
      }

      // Seed menu if empty
      const menuCol = mongoDb.collection('menu');
      const menuCount = await menuCol.countDocuments();
      if (menuCount === 0) {
        await menuCol.insertMany(DEFAULT_STORE.menu.map((m) => ({ ...m })));
      }

      // Seed counter if missing
      const counterCol = mongoDb.collection('counters');
      const existingCounter = await counterCol.findOne({ _id: 'order_counter' });
      if (!existingCounter) {
        await counterCol.insertOne({ _id: 'order_counter', seq: 1000 });
      }

      // Indexes for fast daily sales & customer lookup
      await mongoDb.collection('orders').createIndex({ createdAt: -1 });
      await mongoDb.collection('orders').createIndex({ dateKey: -1 });
      await mongoDb.collection('customers').createIndex({ phoneNormalized: 1 }, { unique: true });
      await mongoDb.collection('customers').createIndex({ lastOrderAt: -1 });

      console.log(`✅ Connected to MongoDB Atlas (database: ${dbName})`);
      return;
    } catch (err) {
      console.error('⚠️ MongoDB connection failed, falling back to local JSON file:', err.message);
      mongoDb = null;
      dbMode = 'file';
      dbName = 'local_json';
    }
  }

  ensureLocalStore();
  const local = readLocalStore();
  // Backfill customers from existing local orders if customers array is empty
  if (local.customers.length === 0 && local.orders.length > 0) {
    const map = new Map();
    for (const o of [...local.orders].reverse()) {
      const pKey = normalizePhone(o.customer && o.customer.phone);
      if (!pKey) continue;
      const prev = map.get(pKey) || {
        phoneNormalized: pKey,
        name: o.customer.name,
        phone: o.customer.phone,
        address: o.customer.address,
        locationUrl: o.customer.locationUrl || '',
        orderCount: 0,
        totalSpent: 0,
        firstOrderAt: o.createdAt,
        lastOrderAt: o.createdAt
      };
      prev.name = o.customer.name || prev.name;
      prev.phone = o.customer.phone || prev.phone;
      prev.address = o.customer.address || prev.address;
      if (o.customer.locationUrl) prev.locationUrl = o.customer.locationUrl;
      prev.orderCount += 1;
      prev.totalSpent += Number(o.total || 0);
      prev.lastOrderAt = o.createdAt;
      map.set(pKey, prev);
    }
    local.customers = Array.from(map.values()).sort((a, b) => (b.lastOrderAt || '').localeCompare(a.lastOrderAt || ''));
    writeLocalStore(local);
  }
  console.log('ℹ️ Running in local file storage mode (set MONGODB_URI to enable MongoDB Atlas).');
}

function getDbStatus() {
  return { mode: dbMode, dbName };
}

// ===== SETTINGS =====
async function getSettings() {
  if (dbMode === 'mongodb') {
    const doc = await mongoDb.collection('settings').findOne({ _id: 'restaurant_config' });
    if (!doc) return { ...DEFAULT_STORE.settings };
    const { _id, ...settings } = doc;
    return settings;
  }
  return readLocalStore().settings;
}

async function updateSettings(patch) {
  if (dbMode === 'mongodb') {
    await mongoDb.collection('settings').updateOne(
      { _id: 'restaurant_config' },
      { $set: patch },
      { upsert: true }
    );
    return getSettings();
  }
  const store = readLocalStore();
  store.settings = { ...store.settings, ...patch };
  writeLocalStore(store);
  return store.settings;
}

// ===== MENU =====
async function getMenu() {
  if (dbMode === 'mongodb') {
    const items = await mongoDb.collection('menu').find({}).toArray();
    return items.map(({ _id, ...rest }) => rest);
  }
  return readLocalStore().menu;
}

async function addMenuItem(item) {
  if (dbMode === 'mongodb') {
    await mongoDb.collection('menu').insertOne({ ...item });
    return item;
  }
  const store = readLocalStore();
  store.menu.push(item);
  writeLocalStore(store);
  return item;
}

async function updateMenuItem(itemId, patch) {
  if (dbMode === 'mongodb') {
    const existing = await mongoDb.collection('menu').findOne({ id: itemId });
    if (!existing) return null;
    const updated = { ...patch, id: itemId };
    await mongoDb.collection('menu').updateOne({ id: itemId }, { $set: updated });
    const doc = await mongoDb.collection('menu').findOne({ id: itemId });
    const { _id, ...rest } = doc;
    return rest;
  }
  const store = readLocalStore();
  const idx = store.menu.findIndex((m) => m.id === itemId);
  if (idx === -1) return null;
  store.menu[idx] = { ...store.menu[idx], ...patch, id: itemId };
  writeLocalStore(store);
  return store.menu[idx];
}

async function deleteMenuItem(itemId) {
  if (dbMode === 'mongodb') {
    const res = await mongoDb.collection('menu').deleteOne({ id: itemId });
    return res.deletedCount > 0;
  }
  const store = readLocalStore();
  const idx = store.menu.findIndex((m) => m.id === itemId);
  if (idx === -1) return false;
  store.menu.splice(idx, 1);
  writeLocalStore(store);
  return true;
}

// ===== ORDERS + CUSTOMER RECORDING =====
async function createOrder({ items, customer }) {
  const settings = await getSettings();
  const subtotal = items.reduce((sum, i) => sum + Number(i.price) * Number(i.qty), 0);
  const deliveryFee =
    settings.freeDeliveryAbove > 0 && subtotal >= settings.freeDeliveryAbove
      ? 0
      : Number(settings.deliveryFee || 0);
  const total = subtotal + deliveryFee;
  const nowIso = new Date().toISOString();
  const dateKey = getISTDateKey(nowIso);
  const phoneNormalized = normalizePhone(customer.phone);

  let orderNum;
  if (dbMode === 'mongodb') {
    const counterRes = await mongoDb.collection('counters').findOneAndUpdate(
      { _id: 'order_counter' },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    orderNum = (counterRes && counterRes.seq) || Math.floor(1000 + Math.random() * 9000);
  } else {
    const store = readLocalStore();
    orderNum = store.orderCounter || 1001;
    store.orderCounter = orderNum + 1;
    writeLocalStore(store);
  }

  const order = {
    id: `ORD-${orderNum}`,
    createdAt: nowIso,
    dateKey,
    status: 'pending_payment',
    items: items.map((i) => ({
      id: i.id,
      name: String(i.name),
      price: Number(i.price),
      qty: Number(i.qty)
    })),
    subtotal,
    deliveryFee,
    total,
    customer: {
      name: String(customer.name).trim(),
      phone: String(customer.phone).trim(),
      phoneNormalized,
      address: String(customer.address).trim(),
      locationUrl: String(customer.locationUrl || '').trim(),
      lat: customer.lat ?? null,
      lng: customer.lng ?? null,
      notes: String(customer.notes || '').trim()
    }
  };

  if (dbMode === 'mongodb') {
    await mongoDb.collection('orders').insertOne({ ...order });

    // Upsert customer record (records name, mobile no, address, location, total orders & spend)
    const setFields = {
      name: order.customer.name,
      phone: order.customer.phone,
      address: order.customer.address,
      lastOrderAt: nowIso,
      lastOrderId: order.id
    };
    if (order.customer.locationUrl) {
      setFields.locationUrl = order.customer.locationUrl;
    }
    await mongoDb.collection('customers').updateOne(
      { phoneNormalized },
      {
        $set: setFields,
        $setOnInsert: { phoneNormalized, firstOrderAt: nowIso },
        $inc: { orderCount: 1, totalSpent: total }
      },
      { upsert: true }
    );
  } else {
    const store = readLocalStore();
    store.orders.unshift(order);
    if (store.orders.length > 500) store.orders = store.orders.slice(0, 500);

    const cIdx = store.customers.findIndex((c) => c.phoneNormalized === phoneNormalized);
    if (cIdx >= 0) {
      const c = store.customers[cIdx];
      c.name = order.customer.name;
      c.phone = order.customer.phone;
      c.address = order.customer.address;
      if (order.customer.locationUrl) c.locationUrl = order.customer.locationUrl;
      c.orderCount = (c.orderCount || 0) + 1;
      c.totalSpent = (c.totalSpent || 0) + total;
      c.lastOrderAt = nowIso;
      c.lastOrderId = order.id;
    } else {
      store.customers.unshift({
        phoneNormalized,
        name: order.customer.name,
        phone: order.customer.phone,
        address: order.customer.address,
        locationUrl: order.customer.locationUrl || '',
        orderCount: 1,
        totalSpent: total,
        firstOrderAt: nowIso,
        lastOrderAt: nowIso,
        lastOrderId: order.id
      });
    }
    store.customers.sort((a, b) => (b.lastOrderAt || '').localeCompare(a.lastOrderAt || ''));
    writeLocalStore(store);
  }

  return order;
}

async function getOrders(limit = 200) {
  if (dbMode === 'mongodb') {
    const docs = await mongoDb.collection('orders').find({}).sort({ createdAt: -1 }).limit(limit).toArray();
    return docs.map(({ _id, ...rest }) => rest);
  }
  return readLocalStore().orders.slice(0, limit);
}

async function updateOrderStatus(orderId, status) {
  if (dbMode === 'mongodb') {
    const res = await mongoDb.collection('orders').findOneAndUpdate(
      { id: orderId },
      { $set: { status: String(status) } },
      { returnDocument: 'after' }
    );
    if (!res) return null;
    const { _id, ...rest } = res;
    return rest;
  }
  const store = readLocalStore();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) return null;
  order.status = String(status);
  writeLocalStore(store);
  return order;
}

// ===== DAILY SALES ANALYTICS =====
async function getDailySales() {
  const orders = dbMode === 'mongodb'
    ? await mongoDb.collection('orders').find({}).sort({ createdAt: -1 }).toArray()
    : readLocalStore().orders;

  const customersCount = dbMode === 'mongodb'
    ? await mongoDb.collection('customers').countDocuments()
    : readLocalStore().customers.length;

  const todayKey = getISTDateKey();
  const byDate = new Map();
  let allTimeOrders = 0;
  let allTimeSales = 0;
  let allTimePaidSales = 0;

  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    const dk = o.dateKey || getISTDateKey(o.createdAt);
    const total = Number(o.total || 0);
    const isPaid = ['paid', 'preparing', 'delivered'].includes(o.status);

    allTimeOrders += 1;
    allTimeSales += total;
    if (isPaid) allTimePaidSales += total;

    if (!byDate.has(dk)) {
      byDate.set(dk, { date: dk, ordersCount: 0, paidOrders: 0, paidSales: 0, pendingSales: 0, totalSales: 0 });
    }
    const row = byDate.get(dk);
    row.ordersCount += 1;
    row.totalSales += total;
    if (isPaid) {
      row.paidOrders += 1;
      row.paidSales += total;
    } else {
      row.pendingSales += total;
    }
  }

  const daily = Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
  const today = byDate.get(todayKey) || {
    date: todayKey,
    ordersCount: 0,
    paidOrders: 0,
    paidSales: 0,
    pendingSales: 0,
    totalSales: 0
  };

  return {
    today,
    allTime: {
      ordersCount: allTimeOrders,
      totalSales: allTimeSales,
      paidSales: allTimePaidSales,
      customersCount
    },
    daily
  };
}

// ===== CUSTOMERS DIRECTORY =====
async function getCustomers() {
  if (dbMode === 'mongodb') {
    const docs = await mongoDb.collection('customers').find({}).sort({ lastOrderAt: -1 }).limit(1000).toArray();
    return docs.map(({ _id, ...rest }) => rest);
  }
  return readLocalStore().customers;
}

// ===== RIDERS & DELIVERY TRACKING =====
function generateOtp4() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function enrichRider(r) {
  const totalEarned = Number(r.totalEarned || 0);
  const totalPaid = Number(r.totalPaid || 0);
  return {
    ...r,
    feePerDelivery: Number(r.feePerDelivery || 30),
    completedDeliveries: Number(r.completedDeliveries || 0),
    totalEarned,
    totalPaid,
    balanceDue: Math.max(0, totalEarned - totalPaid)
  };
}

async function getRiders() {
  if (dbMode === 'mongodb') {
    const docs = await mongoDb.collection('riders').find({}).sort({ createdAt: -1 }).toArray();
    return docs.map(({ _id, ...rest }) => enrichRider(rest));
  }
  return readLocalStore().riders.map(enrichRider);
}

async function addRider({ name, phone, vehicleNo, feePerDelivery }) {
  const rider = {
    id: 'RDR-' + Date.now(),
    name: String(name).trim(),
    phone: String(phone).trim(),
    phoneNormalized: normalizePhone(phone),
    vehicleNo: String(vehicleNo || '').trim(),
    feePerDelivery: Number(feePerDelivery) || 30,
    active: true,
    completedDeliveries: 0,
    totalEarned: 0,
    totalPaid: 0,
    lastLocation: null,
    createdAt: new Date().toISOString()
  };
  if (dbMode === 'mongodb') {
    await mongoDb.collection('riders').insertOne({ ...rider });
    return enrichRider(rider);
  }
  const store = readLocalStore();
  store.riders.unshift(rider);
  writeLocalStore(store);
  return enrichRider(rider);
}

async function updateRider(riderId, patch) {
  if (dbMode === 'mongodb') {
    const existing = await mongoDb.collection('riders').findOne({ id: riderId });
    if (!existing) return null;
    await mongoDb.collection('riders').updateOne({ id: riderId }, { $set: patch });
    const doc = await mongoDb.collection('riders').findOne({ id: riderId });
    const { _id, ...rest } = doc;
    return enrichRider(rest);
  }
  const store = readLocalStore();
  const idx = store.riders.findIndex((r) => r.id === riderId);
  if (idx === -1) return null;
  store.riders[idx] = { ...store.riders[idx], ...patch, id: riderId };
  writeLocalStore(store);
  return enrichRider(store.riders[idx]);
}

async function deleteRider(riderId) {
  if (dbMode === 'mongodb') {
    const res = await mongoDb.collection('riders').deleteOne({ id: riderId });
    return res.deletedCount > 0;
  }
  const store = readLocalStore();
  const idx = store.riders.findIndex((r) => r.id === riderId);
  if (idx === -1) return false;
  store.riders.splice(idx, 1);
  writeLocalStore(store);
  return true;
}

async function settleRiderPayout(riderId, amount) {
  const payAmt = Number(amount);
  if (!(payAmt > 0)) throw new Error('Settlement amount must be greater than 0');
  if (dbMode === 'mongodb') {
    const res = await mongoDb.collection('riders').findOneAndUpdate(
      { id: riderId },
      { $inc: { totalPaid: payAmt }, $set: { lastPaidAt: new Date().toISOString() } },
      { returnDocument: 'after' }
    );
    if (!res) return null;
    const { _id, ...rest } = res;
    return enrichRider(rest);
  }
  const store = readLocalStore();
  const r = store.riders.find((x) => x.id === riderId);
  if (!r) return null;
  r.totalPaid = Number(r.totalPaid || 0) + payAmt;
  r.lastPaidAt = new Date().toISOString();
  writeLocalStore(store);
  return enrichRider(r);
}

async function getOrderById(orderId) {
  if (dbMode === 'mongodb') {
    const doc = await mongoDb.collection('orders').findOne({ id: orderId });
    if (!doc) return null;
    const { _id, ...rest } = doc;
    return rest;
  }
  return readLocalStore().orders.find((o) => o.id === orderId) || null;
}

async function assignRiderToOrder(orderId, riderId) {
  const riders = await getRiders();
  const rider = riders.find((r) => r.id === riderId);
  if (!rider) throw new Error('Rider not found');

  const existingOrder = await getOrderById(orderId);
  if (!existingOrder) throw new Error('Order not found');

  const nowIso = new Date().toISOString();
  const delivery = {
    riderId: rider.id,
    riderName: rider.name,
    riderPhone: rider.phone,
    riderFee: Number(rider.feePerDelivery || 30),
    pickupOtp: (existingOrder.delivery && existingOrder.delivery.pickupOtp) || generateOtp4(),
    dropOtp: (existingOrder.delivery && existingOrder.delivery.dropOtp) || generateOtp4(),
    assignedAt: nowIso,
    pickedUpAt: (existingOrder.delivery && existingOrder.delivery.pickedUpAt) || null,
    deliveredAt: (existingOrder.delivery && existingOrder.delivery.deliveredAt) || null,
    trackingActive: existingOrder.status !== 'delivered',
    riderLocation: (existingOrder.delivery && existingOrder.delivery.riderLocation) || rider.lastLocation || null
  };

  if (dbMode === 'mongodb') {
    const res = await mongoDb.collection('orders').findOneAndUpdate(
      { id: orderId },
      { $set: { delivery } },
      { returnDocument: 'after' }
    );
    const { _id, ...rest } = res;
    return rest;
  }
  const store = readLocalStore();
  const ord = store.orders.find((o) => o.id === orderId);
  if (!ord) throw new Error('Order not found');
  ord.delivery = delivery;
  writeLocalStore(store);
  return ord;
}

async function updateRiderLiveLocation(orderId, lat, lng) {
  const order = await getOrderById(orderId);
  if (!order || !order.delivery) throw new Error('Delivery assignment not found');
  if (!order.delivery.trackingActive || order.status === 'delivered') {
    return { trackingActive: false, closed: true };
  }
  const loc = {
    lat: Number(lat),
    lng: Number(lng),
    updatedAt: new Date().toISOString()
  };

  if (dbMode === 'mongodb') {
    await mongoDb.collection('orders').updateOne(
      { id: orderId },
      { $set: { 'delivery.riderLocation': loc } }
    );
    await mongoDb.collection('riders').updateOne(
      { id: order.delivery.riderId },
      { $set: { lastLocation: loc } }
    );
  } else {
    const store = readLocalStore();
    const ord = store.orders.find((o) => o.id === orderId);
    if (ord && ord.delivery) ord.delivery.riderLocation = loc;
    const r = store.riders.find((x) => x.id === order.delivery.riderId);
    if (r) r.lastLocation = loc;
    writeLocalStore(store);
  }
  return { trackingActive: true, riderLocation: loc };
}

async function verifyPickupOtp(orderId, otpInput) {
  const order = await getOrderById(orderId);
  if (!order || !order.delivery) throw new Error('No rider assigned to this order');
  if (order.delivery.pickedUpAt) return order;
  if (String(otpInput || '').trim() !== String(order.delivery.pickupOtp)) {
    throw new Error('Invalid 4-digit Pickup OTP. Please ask the restaurant for the correct OTP.');
  }

  const nowIso = new Date().toISOString();
  if (dbMode === 'mongodb') {
    const res = await mongoDb.collection('orders').findOneAndUpdate(
      { id: orderId },
      { $set: { status: 'out_for_delivery', 'delivery.pickedUpAt': nowIso, 'delivery.trackingActive': true } },
      { returnDocument: 'after' }
    );
    const { _id, ...rest } = res;
    return rest;
  }
  const store = readLocalStore();
  const ord = store.orders.find((o) => o.id === orderId);
  ord.status = 'out_for_delivery';
  ord.delivery.pickedUpAt = nowIso;
  ord.delivery.trackingActive = true;
  writeLocalStore(store);
  return ord;
}

async function verifyDropOtp(orderId, otpInput) {
  const order = await getOrderById(orderId);
  if (!order || !order.delivery) throw new Error('No rider assigned to this order');
  if (!order.delivery.pickedUpAt) {
    throw new Error('Please verify Pickup OTP from restaurant first.');
  }
  if (order.delivery.deliveredAt || order.status === 'delivered') return order;
  if (String(otpInput || '').trim() !== String(order.delivery.dropOtp)) {
    throw new Error('Invalid 4-digit Customer Drop OTP. Please ask the customer for their OTP.');
  }

  const nowIso = new Date().toISOString();
  const fee = Number(order.delivery.riderFee || 30);

  if (dbMode === 'mongodb') {
    const res = await mongoDb.collection('orders').findOneAndUpdate(
      { id: orderId },
      {
        $set: {
          status: 'delivered',
          'delivery.deliveredAt': nowIso,
          'delivery.trackingActive': false
        }
      },
      { returnDocument: 'after' }
    );
    await mongoDb.collection('riders').updateOne(
      { id: order.delivery.riderId },
      { $inc: { completedDeliveries: 1, totalEarned: fee } }
    );
    const { _id, ...rest } = res;
    return rest;
  }

  const store = readLocalStore();
  const ord = store.orders.find((o) => o.id === orderId);
  ord.status = 'delivered';
  ord.delivery.deliveredAt = nowIso;
  ord.delivery.trackingActive = false;
  const r = store.riders.find((x) => x.id === order.delivery.riderId);
  if (r) {
    r.completedDeliveries = Number(r.completedDeliveries || 0) + 1;
    r.totalEarned = Number(r.totalEarned || 0) + fee;
  }
  writeLocalStore(store);
  return ord;
}

// ===== DAILY EXPENSES =====
async function getExpenses(limit = 500) {
  const expenses = dbMode === 'mongodb'
    ? (await mongoDb.collection('expenses').find({}).sort({ date: -1, createdAt: -1 }).limit(limit).toArray()).map(({ _id, ...rest }) => rest)
    : [...readLocalStore().expenses].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, limit);

  const todayKey = getISTDateKey();
  const monthPrefix = todayKey.slice(0, 7); // YYYY-MM

  let todayTotal = 0;
  let monthTotal = 0;
  let allTimeTotal = 0;
  const byCategory = {};
  const byDateMap = new Map();

  for (const e of expenses) {
    const amt = Number(e.amount || 0);
    const dk = e.date || getISTDateKey(e.createdAt);
    const cat = e.category || 'Other';

    allTimeTotal += amt;
    if (dk === todayKey) todayTotal += amt;
    if (dk.startsWith(monthPrefix)) monthTotal += amt;
    byCategory[cat] = (byCategory[cat] || 0) + amt;

    if (!byDateMap.has(dk)) byDateMap.set(dk, { date: dk, count: 0, total: 0 });
    const row = byDateMap.get(dk);
    row.count += 1;
    row.total += amt;
  }

  return {
    expenses,
    summary: {
      todayKey,
      todayTotal,
      monthTotal,
      allTimeTotal,
      byCategory,
      byDate: Array.from(byDateMap.values()).sort((a, b) => b.date.localeCompare(a.date))
    }
  };
}

async function addExpense({ date, category, title, amount, paymentMode, notes }) {
  const amt = Number(amount);
  if (!(amt > 0)) throw new Error('Amount must be greater than 0');
  const nowIso = new Date().toISOString();
  const expense = {
    id: 'EXP-' + Date.now(),
    date: String(date || getISTDateKey(nowIso)).trim(),
    category: String(category || 'Other').trim(),
    title: String(title || '').trim() || String(category || 'Expense'),
    amount: amt,
    paymentMode: String(paymentMode || 'Cash').trim(),
    notes: String(notes || '').trim(),
    createdAt: nowIso
  };

  if (dbMode === 'mongodb') {
    await mongoDb.collection('expenses').insertOne({ ...expense });
    return expense;
  }
  const store = readLocalStore();
  store.expenses.unshift(expense);
  writeLocalStore(store);
  return expense;
}

async function deleteExpense(expenseId) {
  if (dbMode === 'mongodb') {
    const res = await mongoDb.collection('expenses').deleteOne({ id: expenseId });
    return res.deletedCount > 0;
  }
  const store = readLocalStore();
  const idx = store.expenses.findIndex((e) => e.id === expenseId);
  if (idx === -1) return false;
  store.expenses.splice(idx, 1);
  writeLocalStore(store);
  return true;
}

// ===== SYNCED DINE-IN TABLES (CUSTOMER QR + WAITER MANUAL ORDERS) =====
const DEFAULT_TABLE_NOS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

function calcTableSubtotal(items) {
  return (items || []).reduce((sum, i) => sum + Number(i.price || 0) * Number(i.qty || 0), 0);
}

function makeEmptyTable(tableNo) {
  return {
    tableNo: String(tableNo).trim(),
    status: 'available',
    customerName: '',
    customerPhone: '',
    items: [],
    subtotal: 0,
    openedAt: null,
    updatedAt: new Date().toISOString()
  };
}

async function getTable(tableNo) {
  const key = String(tableNo).trim();
  if (dbMode === 'mongodb') {
    const doc = await mongoDb.collection('tables').findOne({ tableNo: key });
    if (!doc) return makeEmptyTable(key);
    const { _id, ...rest } = doc;
    return rest;
  }
  const store = readLocalStore();
  const found = store.tables.find((t) => String(t.tableNo) === key);
  return found ? { ...found } : makeEmptyTable(key);
}

async function saveTableDoc(tableObj) {
  tableObj.subtotal = calcTableSubtotal(tableObj.items);
  tableObj.status = tableObj.items.length > 0 ? 'occupied' : 'available';
  if (tableObj.status === 'occupied' && !tableObj.openedAt) {
    tableObj.openedAt = new Date().toISOString();
  }
  if (tableObj.status === 'available') {
    tableObj.openedAt = null;
    tableObj.customerName = '';
    tableObj.customerPhone = '';
  }
  tableObj.updatedAt = new Date().toISOString();

  if (dbMode === 'mongodb') {
    await mongoDb.collection('tables').updateOne(
      { tableNo: tableObj.tableNo },
      { $set: tableObj },
      { upsert: true }
    );
    return tableObj;
  }
  const store = readLocalStore();
  const idx = store.tables.findIndex((t) => String(t.tableNo) === String(tableObj.tableNo));
  if (idx >= 0) store.tables[idx] = tableObj;
  else store.tables.push(tableObj);
  writeLocalStore(store);
  return tableObj;
}

async function getTables() {
  let existing = [];
  if (dbMode === 'mongodb') {
    existing = (await mongoDb.collection('tables').find({}).toArray()).map(({ _id, ...rest }) => rest);
  } else {
    existing = readLocalStore().tables || [];
  }
  const map = new Map();
  for (const no of DEFAULT_TABLE_NOS) map.set(no, makeEmptyTable(no));
  for (const t of existing) map.set(String(t.tableNo), t);
  return Array.from(map.values()).sort((a, b) => {
    const na = Number(a.tableNo), nb = Number(b.tableNo);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return String(a.tableNo).localeCompare(String(b.tableNo));
  });
}

// Merge customer QR order items into table + log kitchen order alert
async function addCustomerOrderToTable(tableNo, { items, customer }) {
  const table = await getTable(tableNo);
  if (customer && customer.name) table.customerName = String(customer.name).trim();
  if (customer && customer.phone) table.customerPhone = String(customer.phone).trim();

  for (const incoming of items) {
    const existing = table.items.find((i) => i.id === incoming.id);
    if (existing) {
      existing.qty = Number(existing.qty || 0) + Number(incoming.qty || 1);
      existing.lastAddedBy = 'customer';
    } else {
      table.items.push({
        id: incoming.id,
        name: String(incoming.name),
        price: Number(incoming.price),
        qty: Number(incoming.qty || 1),
        addedBy: 'customer'
      });
    }
  }
  const savedTable = await saveTableDoc(table);

  // Also log an order notification so kitchen alarm rings immediately
  const order = await createOrder({
    items,
    customer: {
      name: (customer && customer.name) || `Table ${table.tableNo} Guest`,
      phone: (customer && customer.phone) || 'Dine-In',
      address: `🪑 DINE-IN — Table ${table.tableNo}`,
      locationUrl: '',
      notes: (customer && customer.notes) ? `[Table ${table.tableNo}] ${customer.notes}` : `Table ${table.tableNo} QR Order`
    }
  });

  return { table: savedTable, order };
}

// Waiter manually adds, increments, decrements, or removes an item on a table (instantly synced)
async function waiterUpdateTable(tableNo, { action, item, itemId, delta, customerName, customerPhone }) {
  const table = await getTable(tableNo);
  if (customerName !== undefined) table.customerName = String(customerName).trim();
  if (customerPhone !== undefined) table.customerPhone = String(customerPhone).trim();

  if (action === 'clear') {
    table.items = [];
    return saveTableDoc(table);
  }

  if (action === 'add' && item) {
    const existing = table.items.find((i) => i.id === item.id);
    if (existing) {
      existing.qty = Number(existing.qty || 0) + Number(item.qty || 1);
      existing.lastAddedBy = 'waiter';
    } else {
      table.items.push({
        id: item.id,
        name: String(item.name),
        price: Number(item.price),
        qty: Number(item.qty || 1),
        addedBy: 'waiter'
      });
    }
    return saveTableDoc(table);
  }

  if (action === 'delta' && itemId) {
    const idx = table.items.findIndex((i) => i.id === itemId);
    if (idx >= 0) {
      const nextQty = Number(table.items[idx].qty || 0) + Number(delta || 0);
      if (nextQty <= 0) table.items.splice(idx, 1);
      else table.items[idx].qty = nextQty;
    }
    return saveTableDoc(table);
  }

  if (action === 'remove' && itemId) {
    table.items = table.items.filter((i) => i.id !== itemId);
    return saveTableDoc(table);
  }

  return saveTableDoc(table);
}

// Settle table bill: record final synced bill as Paid Dine-In order (for Daily Sales) & free table
async function checkoutTable(tableNo, { paymentMode, customerName, customerPhone }) {
  const table = await getTable(tableNo);
  if (!table.items || table.items.length === 0) {
    throw new Error('Table has no items to bill');
  }

  const finalName = String(customerName || table.customerName || `Table ${table.tableNo} Guest`).trim();
  const finalPhone = String(customerPhone || table.customerPhone || 'Dine-In').trim();
  const nowIso = new Date().toISOString();
  const dateKey = getISTDateKey(nowIso);
  const subtotal = calcTableSubtotal(table.items);

  let orderNum;
  if (dbMode === 'mongodb') {
    const counterRes = await mongoDb.collection('counters').findOneAndUpdate(
      { _id: 'order_counter' },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    orderNum = (counterRes && counterRes.seq) || Math.floor(1000 + Math.random() * 9000);
  } else {
    const store = readLocalStore();
    orderNum = store.orderCounter || 1001;
    store.orderCounter = orderNum + 1;
    writeLocalStore(store);
  }

  const billOrder = {
    id: `TBL-${orderNum}`,
    orderType: 'dine_in',
    tableNo: table.tableNo,
    paymentMode: String(paymentMode || 'Cash'),
    createdAt: nowIso,
    dateKey,
    status: 'paid',
    items: table.items.map((i) => ({ id: i.id, name: i.name, price: Number(i.price), qty: Number(i.qty) })),
    subtotal,
    deliveryFee: 0,
    total: subtotal,
    customer: {
      name: finalName,
      phone: finalPhone,
      phoneNormalized: normalizePhone(finalPhone),
      address: `🪑 DINE-IN — Table ${table.tableNo} (${paymentMode || 'Cash'})`,
      locationUrl: '',
      notes: 'Final Settled Table Bill'
    }
  };

  if (dbMode === 'mongodb') {
    await mongoDb.collection('orders').insertOne({ ...billOrder });
  } else {
    const store = readLocalStore();
    store.orders.unshift(billOrder);
    writeLocalStore(store);
  }

  // Clear table back to available
  table.items = [];
  const clearedTable = await saveTableDoc(table);
  return { billOrder, table: clearedTable };
}

module.exports = {
  initDb,
  getDbStatus,
  getSettings,
  updateSettings,
  getMenu,
  addMenuItem,
  updateMenuItem,
  deleteMenuItem,
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  getDailySales,
  getCustomers,
  getRiders,
  addRider,
  updateRider,
  deleteRider,
  settleRiderPayout,
  assignRiderToOrder,
  updateRiderLiveLocation,
  verifyPickupOtp,
  verifyDropOtp,
  getExpenses,
  addExpense,
  deleteExpense,
  getTables,
  getTable,
  addCustomerOrderToTable,
  waiterUpdateTable,
  checkoutTable
};
