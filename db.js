const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const STATIC_MENU_FILE = path.join(__dirname, 'public', 'menu-data.json');

const DEFAULT_STORE = {
  settings: {
    restaurantName: 'THE MARWAD RASOI',
    tagline: 'Veg & Non-Veg Restaurant and Cafe • Authentic Taste • Royal Experience',
    whatsappNumber: '919602755557',
    currency: '₹',
    upiId: 'vijay.singh725@ybl',
    paymentQrDataUrl: '',
    paymentQrName: 'THE MARWAR RASOI',
    paymentQrNote: 'Scan with GPay / PhonePe / Paytm & share screenshot on WhatsApp',
    restaurantAddress: 'Maharana Pratap Road, near Rangoli Garden, Vaishali Nagar, Jaipur, Rajasthan',
    openHours: '11:00 AM – 11:30 PM',
    adminPin: '1234',
    deliveryFee: 0,
    freeDeliveryAbove: 0,
    deliveryRadiusKm: 5,
    restaurantLat: 26.9056,
    restaurantLng: 75.7366,
    scratchCouponsEnabled: true,
    scratchMinOrder: 499,
    scratchExpiryDays: 10,
    categoryOrder: [],
    publicMenuUrl: '',
    isOnline: true
  },
  menu: [
      {
          "id": "m-1",
          "name": "Plain Parantha (Half)",
          "category": "Parantha's, Batti & Roti",
          "price": 100,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-2",
          "name": "Plain Parantha (Full)",
          "category": "Parantha's, Batti & Roti",
          "price": 150,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-3",
          "name": "Paneer Parantha (Half)",
          "category": "Parantha's, Batti & Roti",
          "price": 200,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-4",
          "name": "Paneer Parantha (Full)",
          "category": "Parantha's, Batti & Roti",
          "price": 240,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-5",
          "name": "Aloo Parantha (Half)",
          "category": "Parantha's, Batti & Roti",
          "price": 180,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-6",
          "name": "Aloo Parantha (Full)",
          "category": "Parantha's, Batti & Roti",
          "price": 220,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-7",
          "name": "Pyaz Parantha (Half)",
          "category": "Parantha's, Batti & Roti",
          "price": 180,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-8",
          "name": "Pyaz Parantha (Full)",
          "category": "Parantha's, Batti & Roti",
          "price": 220,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-9",
          "name": "Gobhi Parantha (Half)",
          "category": "Parantha's, Batti & Roti",
          "price": 180,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-10",
          "name": "Gobhi Parantha (Full)",
          "category": "Parantha's, Batti & Roti",
          "price": 220,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-11",
          "name": "Plain Tawa Roti",
          "category": "Parantha's, Batti & Roti",
          "price": 12,
          "isVeg": true,
          "description": "Fresh soft tawa roti",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-12",
          "name": "Butter Tawa Roti",
          "category": "Parantha's, Batti & Roti",
          "price": 15,
          "isVeg": true,
          "description": "Tawa roti brushed with butter",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-13",
          "name": "Batti",
          "category": "Parantha's, Batti & Roti",
          "price": 25,
          "isVeg": true,
          "description": "Authentic Rajasthani batti",
          "emoji": "🥖",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-14",
          "name": "Plain Maggie (Half)",
          "category": "Maggie & Pasta",
          "price": 100,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍜",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-15",
          "name": "Plain Maggie (Full)",
          "category": "Maggie & Pasta",
          "price": 200,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍜",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-16",
          "name": "Peri Peri Maggie (Half)",
          "category": "Maggie & Pasta",
          "price": 140,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍜",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-17",
          "name": "Peri Peri Maggie (Full)",
          "category": "Maggie & Pasta",
          "price": 350,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍜",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-18",
          "name": "Vegetable Maggie (Half)",
          "category": "Maggie & Pasta",
          "price": 160,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍜",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-19",
          "name": "Vegetable Maggie (Full)",
          "category": "Maggie & Pasta",
          "price": 350,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍜",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-20",
          "name": "Cheese Maggie (Half)",
          "category": "Maggie & Pasta",
          "price": 160,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍜",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-21",
          "name": "Cheese Maggie (Full)",
          "category": "Maggie & Pasta",
          "price": 350,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍜",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-22",
          "name": "Masala Maggie (Half)",
          "category": "Maggie & Pasta",
          "price": 180,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍜",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-23",
          "name": "Masala Maggie (Full)",
          "category": "Maggie & Pasta",
          "price": 350,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍜",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-24",
          "name": "Red Pasta",
          "category": "Maggie & Pasta",
          "price": 220,
          "isVeg": true,
          "description": "Tangy red sauce pasta",
          "emoji": "🍝",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-25",
          "name": "White Pasta",
          "category": "Maggie & Pasta",
          "price": 260,
          "isVeg": true,
          "description": "Creamy white sauce pasta",
          "emoji": "🍝",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-26",
          "name": "Crispy Corn",
          "category": "Veg Starters",
          "price": 240,
          "isVeg": true,
          "description": "Crispy spiced sweet corn",
          "emoji": "🌽",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-27",
          "name": "Chilli Potato",
          "category": "Veg Starters",
          "price": 240,
          "isVeg": true,
          "description": "Tossed in spicy Indo-Chinese sauce",
          "emoji": "🍟",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-28",
          "name": "Honey Chilly Potato",
          "category": "Veg Starters",
          "price": 240,
          "isVeg": true,
          "description": "Sweet & spicy glazed crispy potatoes",
          "emoji": "🍯",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-29",
          "name": "Chilly Paneer",
          "category": "Veg Starters",
          "price": 260,
          "isVeg": true,
          "description": "Cottage cheese tossed with peppers & chili sauce",
          "emoji": "🧀",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-30",
          "name": "Paneer Pakode",
          "category": "Veg Starters",
          "price": 200,
          "isVeg": true,
          "description": "Golden gram-flour fried paneer fritters",
          "emoji": "🥟",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-31",
          "name": "Grilled Chicken",
          "category": "Non Veg Starters",
          "price": 400,
          "isVeg": false,
          "description": "Juicy char-grilled spiced chicken",
          "emoji": "🍗",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-32",
          "name": "Grilled Fish",
          "category": "Non Veg Starters",
          "price": 350,
          "isVeg": false,
          "description": "Tender herb-marinated grilled fish",
          "emoji": "🐟",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-33",
          "name": "Fish Fry",
          "category": "Non Veg Starters",
          "price": 350,
          "isVeg": false,
          "description": "Crispy spiced golden fish fry",
          "emoji": "🐟",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-34",
          "name": "Chicken Fry",
          "category": "Non Veg Starters",
          "price": 400,
          "isVeg": false,
          "description": "Crunchy masala chicken fry",
          "emoji": "🍗",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-35",
          "name": "Chilly Chicken",
          "category": "Non Veg Starters",
          "price": 500,
          "isVeg": false,
          "description": "Wok-tossed spicy chilly chicken",
          "emoji": "🌶️",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-36",
          "name": "Fish Finger Fry",
          "category": "Non Veg Starters",
          "price": 400,
          "isVeg": false,
          "description": "Crispy breaded fish fingers",
          "emoji": "🐟",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-37",
          "name": "Boiled Egg (2 pcs)",
          "category": "Egg & Fish Corner",
          "price": 40,
          "isVeg": false,
          "description": "2 boiled eggs",
          "emoji": "🥚",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-38",
          "name": "Egg Bhurji (2 pcs)",
          "category": "Egg & Fish Corner",
          "price": 100,
          "isVeg": false,
          "description": "Spiced scrambled eggs (2 eggs)",
          "emoji": "🍳",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-39",
          "name": "Boiled Egg Bhurji (2 pcs)",
          "category": "Egg & Fish Corner",
          "price": 100,
          "isVeg": false,
          "description": "Masala boiled egg bhurji (2 eggs)",
          "emoji": "🍳",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-40",
          "name": "Omelette (2 pcs)",
          "category": "Egg & Fish Corner",
          "price": 120,
          "isVeg": false,
          "description": "Fluffy masala omelette (2 eggs)",
          "emoji": "🍳",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-41",
          "name": "Omelette with Bread (2 pcs)",
          "category": "Egg & Fish Corner",
          "price": 140,
          "isVeg": false,
          "description": "2-egg omelette served with toasted bread",
          "emoji": "🥪",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-42",
          "name": "Egg Curry (2 pcs)",
          "category": "Egg & Fish Corner",
          "price": 160,
          "isVeg": false,
          "description": "2 eggs simmered in rich onion-tomato gravy",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-43",
          "name": "Plain Rice (Half)",
          "category": "Rice & Biryani",
          "price": 100,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍚",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-44",
          "name": "Plain Rice (Full)",
          "category": "Rice & Biryani",
          "price": 150,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍚",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-45",
          "name": "Veg Fried Rice",
          "category": "Rice & Biryani",
          "price": 140,
          "isVeg": true,
          "description": "Wok-tossed vegetable fried rice",
          "emoji": "🍚",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-46",
          "name": "Egg Fried Rice",
          "category": "Rice & Biryani",
          "price": 160,
          "isVeg": false,
          "description": "Classic egg fried rice",
          "emoji": "🍚",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-47",
          "name": "Chicken Fried Rice",
          "category": "Rice & Biryani",
          "price": 200,
          "isVeg": false,
          "description": "Loaded chicken fried rice",
          "emoji": "🍚",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-48",
          "name": "Chicken Biryani",
          "category": "Rice & Biryani",
          "price": 200,
          "isVeg": false,
          "description": "Aromatic spiced chicken biryani",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-49",
          "name": "Egg Biryani",
          "category": "Rice & Biryani",
          "price": 160,
          "isVeg": false,
          "description": "Fragrant spiced egg biryani",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-50",
          "name": "Shejwan Rice",
          "category": "Rice & Biryani",
          "price": 150,
          "isVeg": true,
          "description": "Spicy Schezwan tossed fried rice",
          "emoji": "🍚",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-51",
          "name": "Jeera Rice",
          "category": "Rice & Biryani",
          "price": 120,
          "isVeg": true,
          "description": "Cumin-tempered basmati rice",
          "emoji": "🍚",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-52",
          "name": "Dal Tadka (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 100,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍲",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-53",
          "name": "Dal Tadka (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 150,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍲",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-54",
          "name": "Dal Fry (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 100,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍲",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-55",
          "name": "Dal Fry (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 140,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍲",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-56",
          "name": "Aloo Chole (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 120,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-57",
          "name": "Aloo Chole (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 180,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-58",
          "name": "Besan Gatta Masala (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 140,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-59",
          "name": "Besan Gatta Masala (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 200,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-60",
          "name": "Besan Gatta Curry (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 120,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-61",
          "name": "Besan Gatta Curry (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 180,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-62",
          "name": "Sev Tamatar (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 120,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-63",
          "name": "Sev Tamatar (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 180,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-64",
          "name": "Sev Bhaji (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 150,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-65",
          "name": "Sev Bhaji (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 240,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-66",
          "name": "Jeera Aloo (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 120,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🥔",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-67",
          "name": "Jeera Aloo (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 200,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🥔",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-68",
          "name": "Malai Kofta (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 220,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-69",
          "name": "Malai Kofta (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 320,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-70",
          "name": "Aloo Matar (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 140,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-71",
          "name": "Aloo Matar (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 200,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🍛",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-72",
          "name": "Shahi Paneer (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 260,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🧀",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-73",
          "name": "Shahi Paneer (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 350,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🧀",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-74",
          "name": "Palak Paneer (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 220,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🥬",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-75",
          "name": "Palak Paneer (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 350,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🥬",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-76",
          "name": "Matar Paneer (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 220,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🧀",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-77",
          "name": "Matar Paneer (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 350,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🧀",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-78",
          "name": "Kadhai Paneer (Half)",
          "category": "Dal, Tadka & Curry",
          "price": 220,
          "isVeg": true,
          "description": "Half portion",
          "emoji": "🧀",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-79",
          "name": "Kadhai Paneer (Full)",
          "category": "Dal, Tadka & Curry",
          "price": 350,
          "isVeg": true,
          "description": "Full portion",
          "emoji": "🧀",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-80",
          "name": "Dahi",
          "category": "Dahi, Chaach & Raita",
          "price": 40,
          "isVeg": true,
          "description": "Fresh thick curd",
          "emoji": "🥣",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-81",
          "name": "Dahi Tadka",
          "category": "Dahi, Chaach & Raita",
          "price": 100,
          "isVeg": true,
          "description": "Tempered spiced curd",
          "emoji": "🥣",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-82",
          "name": "Chicken Curry (Half)",
          "category": "Chicken Corner",
          "price": 400,
          "isVeg": false,
          "description": "Half portion",
          "emoji": "🍗",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-83",
          "name": "Chicken Curry (Full)",
          "category": "Chicken Corner",
          "price": 750,
          "isVeg": false,
          "description": "Full portion",
          "emoji": "🍗",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-84",
          "name": "Chicken Masala (Half)",
          "category": "Chicken Corner",
          "price": 450,
          "isVeg": false,
          "description": "Half portion",
          "emoji": "🍗",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-85",
          "name": "Chicken Masala (Full)",
          "category": "Chicken Corner",
          "price": 850,
          "isVeg": false,
          "description": "Full portion",
          "emoji": "🍗",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-86",
          "name": "Kadhai Chicken (Half)",
          "category": "Chicken Corner",
          "price": 450,
          "isVeg": false,
          "description": "Half portion",
          "emoji": "🍗",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-87",
          "name": "Kadhai Chicken (Full)",
          "category": "Chicken Corner",
          "price": 850,
          "isVeg": false,
          "description": "Full portion",
          "emoji": "🍗",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-88",
          "name": "Butter Chicken (Half)",
          "category": "Chicken Corner",
          "price": 450,
          "isVeg": false,
          "description": "Half portion",
          "emoji": "🍗",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-89",
          "name": "Butter Chicken (Full)",
          "category": "Chicken Corner",
          "price": 850,
          "isVeg": false,
          "description": "Full portion",
          "emoji": "🍗",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-90",
          "name": "Mutton Curry (Half)",
          "category": "Mutton Corner",
          "price": 800,
          "isVeg": false,
          "description": "Half portion",
          "emoji": "🍖",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-91",
          "name": "Mutton Curry (Full)",
          "category": "Mutton Corner",
          "price": 1500,
          "isVeg": false,
          "description": "Full portion",
          "emoji": "🍖",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-92",
          "name": "Mutton Masala (Half)",
          "category": "Mutton Corner",
          "price": 900,
          "isVeg": false,
          "description": "Half portion",
          "emoji": "🍖",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-93",
          "name": "Mutton Masala (Full)",
          "category": "Mutton Corner",
          "price": 1600,
          "isVeg": false,
          "description": "Full portion",
          "emoji": "🍖",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-94",
          "name": "Chicken Siggdi",
          "category": "Siggdi Items & Sides",
          "price": 400,
          "isVeg": false,
          "description": "Charcoal siggdi roasted chicken",
          "emoji": "🔥",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-95",
          "name": "Mutton Siggdi",
          "category": "Siggdi Items & Sides",
          "price": 500,
          "isVeg": false,
          "description": "Charcoal siggdi roasted mutton",
          "emoji": "🔥",
          "imageUrl": "",
          "available": true,
          "bestseller": true
      },
      {
          "id": "m-96",
          "name": "Egg & Fish Siggdi",
          "category": "Siggdi Items & Sides",
          "price": 400,
          "isVeg": false,
          "description": "Charcoal siggdi egg & fish",
          "emoji": "🔥",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-97",
          "name": "Water Bisleri",
          "category": "Siggdi Items & Sides",
          "price": 20,
          "isVeg": true,
          "description": "Packaged drinking water",
          "emoji": "💧",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-98",
          "name": "Papad",
          "category": "Siggdi Items & Sides",
          "price": 20,
          "isVeg": true,
          "description": "Roasted/fried papad",
          "emoji": "🫓",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-99",
          "name": "Masala Papad",
          "category": "Siggdi Items & Sides",
          "price": 40,
          "isVeg": true,
          "description": "Crispy papad topped with onion, tomato & spices",
          "emoji": "🥗",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-100",
          "name": "Peanut Masala",
          "category": "Siggdi Items & Sides",
          "price": 80,
          "isVeg": true,
          "description": "Spiced masala peanuts",
          "emoji": "🥜",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-101",
          "name": "Chana Masala",
          "category": "Siggdi Items & Sides",
          "price": 80,
          "isVeg": true,
          "description": "Tangy masala chana",
          "emoji": "🫘",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-102",
          "name": "Namkeen Masala",
          "category": "Siggdi Items & Sides",
          "price": 80,
          "isVeg": true,
          "description": "Spiced namkeen mix",
          "emoji": "🥨",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-103",
          "name": "White Peanut Masala",
          "category": "Siggdi Items & Sides",
          "price": 80,
          "isVeg": true,
          "description": "White peanut masala",
          "emoji": "🥜",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-104",
          "name": "Green Salad",
          "category": "Siggdi Items & Sides",
          "price": 100,
          "isVeg": true,
          "description": "Fresh seasonal green salad",
          "emoji": "🥗",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-105",
          "name": "Red Peanut",
          "category": "Siggdi Items & Sides",
          "price": 50,
          "isVeg": true,
          "description": "Crunchy salted red peanuts",
          "emoji": "🥜",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-106",
          "name": "Moong Daal",
          "category": "Siggdi Items & Sides",
          "price": 50,
          "isVeg": true,
          "description": "Crispy moong daal namkeen",
          "emoji": "🥨",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-107",
          "name": "Bhujia Namkeen",
          "category": "Siggdi Items & Sides",
          "price": 50,
          "isVeg": true,
          "description": "Bikaneri bhujia namkeen",
          "emoji": "🥨",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      },
      {
          "id": "m-108",
          "name": "Glass",
          "category": "Siggdi Items & Sides",
          "price": 50,
          "isVeg": true,
          "description": "Disposable glass",
          "emoji": "🥤",
          "imageUrl": "",
          "available": true,
          "bestseller": false
      }
  ],
  orders: [],
  customers: [],
  riders: [],
  expenses: [],
  tables: [],
  coupons: [],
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
    if (!Array.isArray(data.coupons)) data.coupons = [];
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

async function deleteMenuCategory(categoryName) {
  const target = String(categoryName || '').trim();
  if (!target) return 0;
  if (dbMode === 'mongodb') {
    const res = await mongoDb.collection('menu').deleteMany({ category: target });
    return res.deletedCount || 0;
  }
  const store = readLocalStore();
  const before = store.menu.length;
  store.menu = store.menu.filter((m) => String(m.category || '').trim() !== target);
  const removed = before - store.menu.length;
  if (removed > 0) writeLocalStore(store);
  return removed;
}

// ===== SCRATCH CARD COUPONS (OPTION A: EXCLUDES MUTTON ITEMS, MIN ₹499) =====
function isMuttonItem(item, menuLookup) {
  const name = String(item?.name || '').toLowerCase();
  const cat = String(item?.category || (menuLookup && menuLookup.get(item?.id)?.category) || '').toLowerCase();
  return name.includes('mutton') || cat.includes('mutton');
}

function pickWeightedScratchReward(minOrder) {
  const r = Math.random() * 100;
  if (r < 45) {
    return {
      type: 'flat',
      value: 50,
      maxDiscount: 50,
      title: '₹50 OFF',
      subtitle: `Flat ₹50 OFF on non-Mutton items (Min order ₹${minOrder})`
    };
  }
  if (r < 75) {
    return {
      type: 'flat',
      value: 75,
      maxDiscount: 75,
      title: '₹75 OFF',
      subtitle: `Flat ₹75 OFF on non-Mutton items (Min order ₹${minOrder})`
    };
  }
  if (r < 95) {
    return {
      type: 'percent',
      value: 10,
      maxDiscount: 100,
      title: '10% OFF',
      subtitle: `10% OFF up to ₹100 on non-Mutton items (Min order ₹${minOrder})`
    };
  }
  return {
    type: 'percent',
    value: 20,
    maxDiscount: 150,
    title: 'JACKPOT 20% OFF!',
    subtitle: `20% OFF up to ₹150 on non-Mutton items (Min order ₹${minOrder})`
  };
}

async function createScratchCouponForOrder(order, settings) {
  const minOrder = Math.max(0, Number(settings.scratchMinOrder ?? 499));
  const expiryDays = Math.max(1, Number(settings.scratchExpiryDays ?? 10));
  const reward = pickWeightedScratchReward(minOrder);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + expiryDays * 24 * 60 * 60 * 1000).toISOString();
  const code = `TMR-${Math.floor(1000 + Math.random() * 9000)}`;
  const coupon = {
    code,
    orderId: order.id,
    customerName: order.customer.name,
    customerPhone: order.customer.phone,
    phoneNormalized: order.customer.phoneNormalized,
    rewardType: reward.type,
    rewardValue: reward.value,
    maxDiscount: reward.maxDiscount,
    title: reward.title,
    subtitle: reward.subtitle,
    minOrder,
    excludesMutton: true,
    scratched: false,
    scratchedAt: null,
    used: false,
    usedAt: null,
    usedOrderId: null,
    createdAt: now.toISOString(),
    expiresAt
  };
  if (dbMode === 'mongodb') {
    await mongoDb.collection('coupons').insertOne({ ...coupon });
  } else {
    const store = readLocalStore();
    store.coupons.unshift(coupon);
    if (store.coupons.length > 500) store.coupons = store.coupons.slice(0, 500);
    writeLocalStore(store);
  }
  return coupon;
}

async function getCouponByCode(code) {
  const norm = String(code || '').trim().toUpperCase();
  if (!norm) return null;
  if (dbMode === 'mongodb') {
    const doc = await mongoDb.collection('coupons').findOne({ code: norm });
    if (!doc) return null;
    const { _id, ...rest } = doc;
    return rest;
  }
  return readLocalStore().coupons.find((c) => c.code === norm) || null;
}

async function markCouponScratched(code) {
  const norm = String(code || '').trim().toUpperCase();
  const nowIso = new Date().toISOString();
  if (dbMode === 'mongodb') {
    const res = await mongoDb.collection('coupons').findOneAndUpdate(
      { code: norm },
      { $set: { scratched: true, scratchedAt: nowIso } },
      { returnDocument: 'after' }
    );
    if (!res) return null;
    const { _id, ...rest } = res;
    return rest;
  }
  const store = readLocalStore();
  const c = store.coupons.find((x) => x.code === norm);
  if (!c) return null;
  c.scratched = true;
  if (!c.scratchedAt) c.scratchedAt = nowIso;
  writeLocalStore(store);
  return c;
}

async function evaluateCouponForCart({ code, items, deliveryFee = 0, customerPhone = '' }) {
  const coupon = await getCouponByCode(code);
  if (!coupon) return { valid: false, error: 'Invalid coupon code.' };
  if (coupon.used) return { valid: false, error: 'This scratch coupon has already been used.' };
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, error: 'This scratch coupon has expired.' };
  }
  if (customerPhone) {
    const reqPhone = normalizePhone(customerPhone);
    if (coupon.phoneNormalized && reqPhone && coupon.phoneNormalized !== reqPhone) {
      return { valid: false, error: 'This scratch coupon is linked to another mobile number.' };
    }
  }

  const menuList = await getMenu();
  const menuLookup = new Map(menuList.map((m) => [m.id, m]));

  let eligibleSubtotal = 0;
  let muttonSubtotal = 0;
  let hasMutton = false;
  for (const item of items || []) {
    const lineTotal = Number(item.price || 0) * Number(item.qty || 0);
    if (isMuttonItem(item, menuLookup)) {
      hasMutton = true;
      muttonSubtotal += lineTotal;
    } else {
      eligibleSubtotal += lineTotal;
    }
  }

  const minOrder = Number(coupon.minOrder || 499);
  if (eligibleSubtotal < minOrder) {
    const diff = Math.ceil(minOrder - eligibleSubtotal);
    const muttonNote = hasMutton ? ' (Mutton items are excluded from coupon offers)' : '';
    return {
      valid: false,
      error: `Add ₹${diff} more in non-Mutton items to use this coupon. Minimum eligible order is ₹${minOrder}${muttonNote}.`
    };
  }

  let discount = 0;
  if (coupon.rewardType === 'flat') {
    discount = Math.min(Number(coupon.rewardValue || 0), eligibleSubtotal);
  } else if (coupon.rewardType === 'free_delivery') {
    discount = Number(deliveryFee || 0);
  } else if (coupon.rewardType === 'percent') {
    const pct = Math.round((eligibleSubtotal * Number(coupon.rewardValue || 0)) / 100);
    discount = Math.min(pct, Number(coupon.maxDiscount || pct), eligibleSubtotal);
  }

  return {
    valid: true,
    coupon,
    discount,
    eligibleSubtotal,
    muttonSubtotal,
    hasMutton,
    note: hasMutton
      ? `Applied on ₹${eligibleSubtotal} non-Mutton items (Mutton items excluded)`
      : coupon.subtitle
  };
}

async function redeemCoupon(code, orderId) {
  const norm = String(code || '').trim().toUpperCase();
  const nowIso = new Date().toISOString();
  if (dbMode === 'mongodb') {
    await mongoDb.collection('coupons').updateOne(
      { code: norm },
      { $set: { used: true, usedAt: nowIso, usedOrderId: orderId, scratched: true } }
    );
    return;
  }
  const store = readLocalStore();
  const c = store.coupons.find((x) => x.code === norm);
  if (c) {
    c.used = true;
    c.usedAt = nowIso;
    c.usedOrderId = orderId;
    c.scratched = true;
    writeLocalStore(store);
  }
}

// Distance-based Rider Delivery Payout: <1 km = ₹20, 1-2 km = ₹40, >2 km = ₹60
function calculateRiderDistanceFee(distanceKm, fallbackFee = 40) {
  if (distanceKm == null || distanceKm === '') return Number(fallbackFee || 40);
  const km = Number(distanceKm);
  if (!Number.isFinite(km) || km < 0) return Number(fallbackFee || 40);
  if (km <= 1) return 20;
  if (km <= 2) return 40;
  return 60;
}

async function ensureDeliveredScratchCoupon(order) {
  if (!order || order.orderType === 'dine_in' || order.orderType === 'dine_in_kot') return order;
  if (order.rewardCoupon && order.rewardCoupon.code) return order;
  const settings = await getSettings();
  if (settings.scratchCouponsEnabled === false) return order;

  const rewardCoupon = await createScratchCouponForOrder(order, settings);
  const rewardSummary = {
    code: rewardCoupon.code,
    title: rewardCoupon.title,
    minOrder: rewardCoupon.minOrder,
    expiresAt: rewardCoupon.expiresAt
  };
  order.rewardCoupon = rewardSummary;
  if (dbMode === 'mongodb') {
    await mongoDb.collection('orders').updateOne({ id: order.id }, { $set: { rewardCoupon: rewardSummary } });
  } else {
    const store = readLocalStore();
    const savedOrd = store.orders.find((x) => x.id === order.id);
    if (savedOrd) {
      savedOrd.rewardCoupon = rewardSummary;
      writeLocalStore(store);
    }
  }
  return order;
}

async function getCustomerOfferStatus(phone) {
  const phoneNormalized = normalizePhone(phone);
  if (!phoneNormalized || phoneNormalized.length < 10) {
    return { isFirstOrder: false, firstOrderDiscountPct: 25, activeCoupons: [] };
  }
  let existingCustomer = null;
  let allCoupons = [];
  if (dbMode === 'mongodb') {
    existingCustomer = await mongoDb.collection('customers').findOne({ phoneNormalized });
    allCoupons = (await mongoDb.collection('coupons').find({ phoneNormalized, used: { $ne: true } }).sort({ createdAt: -1 }).toArray())
      .map(({ _id, ...rest }) => rest);
  } else {
    const store = readLocalStore();
    existingCustomer = store.customers.find((c) => c.phoneNormalized === phoneNormalized) || null;
    allCoupons = (store.coupons || []).filter((c) => c.phoneNormalized === phoneNormalized && !c.used);
  }
  const nowMs = Date.now();
  const activeCoupons = allCoupons.filter((c) => !c.expiresAt || new Date(c.expiresAt).getTime() >= nowMs);
  const isFirstOrder = !existingCustomer || Number(existingCustomer.orderCount || 0) === 0;
  return {
    isFirstOrder,
    firstOrderDiscountPct: 25,
    activeCoupons
  };
}

// ===== ORDERS + CUSTOMER RECORDING =====
async function createOrder({ items, customer, orderType = 'delivery', tableNo = '', couponCode = '', isBulkOrder = false, scheduledDeliveryAt = '' }) {
  const settings = await getSettings();
  const isDineIn = orderType === 'dine_in' || Boolean(tableNo);
  const bulk = !isDineIn && (Boolean(isBulkOrder) || orderType === 'bulk');

  // Strict 4-hour minimum advance rule for Bulk / Party bookings
  let scheduledIso = '';
  if (bulk) {
    const dt = new Date(scheduledDeliveryAt);
    if (!scheduledDeliveryAt || Number.isNaN(dt.getTime())) {
      throw new Error('Please select a valid Required Delivery Date & Time for bulk orders.');
    }
    const minAllowedMs = Date.now() + 4 * 60 * 60 * 1000 - 60 * 1000; // 4 hours (1 min clock grace)
    if (dt.getTime() < minAllowedMs) {
      throw new Error('Bulk orders must be booked at least 4 hours before the required delivery time.');
    }
    scheduledIso = dt.toISOString();
  }

  const subtotal = items.reduce((sum, i) => sum + Number(i.price) * Number(i.qty), 0);
  // Customer always gets FREE Delivery; rider payout is calculated by distance (<1km ₹20, 1-2km ₹40, >2km ₹60)
  const deliveryFee = 0;
  const riderPayout = isDineIn ? 0 : calculateRiderDistanceFee(customer.distanceKm, 40);

  let discount = 0;
  let appliedCoupon = null;
  if (!isDineIn && couponCode && String(couponCode).trim()) {
    const evalRes = await evaluateCouponForCart({
      code: couponCode,
      items,
      deliveryFee,
      customerPhone: customer.phone
    });
    if (!evalRes.valid) {
      throw new Error(evalRes.error || 'Invalid coupon');
    }
    discount = Number(evalRes.discount || 0);
    appliedCoupon = {
      code: evalRes.coupon.code,
      title: evalRes.coupon.title,
      discount,
      excludesMutton: true
    };
  } else if (!isDineIn) {
    // By default, every 1st-time customer automatically gets 25% OFF on their first order (excl. Mutton items)
    const offerStatus = await getCustomerOfferStatus(customer.phone);
    if (offerStatus.isFirstOrder) {
      const menuList = await getMenu();
      const menuLookup = new Map(menuList.map((m) => [m.id, m]));
      let eligibleSubtotal = 0;
      for (const item of items || []) {
        if (!isMuttonItem(item, menuLookup)) {
          eligibleSubtotal += Number(item.price || 0) * Number(item.qty || 0);
        }
      }
      if (eligibleSubtotal > 0) {
        discount = Math.round(eligibleSubtotal * 0.25);
        appliedCoupon = {
          code: 'FIRST25',
          title: '1st Order Welcome 25% OFF',
          discount,
          excludesMutton: true,
          autoApplied: true
        };
      }
    }
  }

  const total = Math.max(0, subtotal + deliveryFee - discount);
  const advanceAmount = bulk ? Math.ceil(total * 0.8) : total;
  const balanceAmount = bulk ? Math.max(0, total - advanceAmount) : 0;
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
    id: `${bulk ? 'BLK' : 'ORD'}-${orderNum}`,
    orderType: isDineIn ? 'dine_in' : bulk ? 'bulk' : 'delivery',
    isBulkOrder: bulk,
    scheduledDeliveryAt: scheduledIso || null,
    advancePercent: bulk ? 80 : 100,
    advanceAmount,
    balanceAmount,
    tableNo: tableNo ? String(tableNo) : '',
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
    riderPayout,
    discount,
    appliedCoupon,
    total,
    customer: {
      name: String(customer.name).trim(),
      phone: String(customer.phone).trim(),
      phoneNormalized,
      address: String(customer.address).trim(),
      locationUrl: String(customer.locationUrl || '').trim(),
      lat: customer.lat ?? null,
      lng: customer.lng ?? null,
      distanceKm: customer.distanceKm ?? null,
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

  if (appliedCoupon && appliedCoupon.code && !appliedCoupon.autoApplied) {
    await redeemCoupon(appliedCoupon.code, order.id);
  }

  // Note: Scratch Card Coupon for next order is unlocked strictly AFTER order is delivered!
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
  const nextStatus = String(status);
  const shouldBroadcast = nextStatus === 'paid' || nextStatus === 'preparing';

  if (dbMode === 'mongodb') {
    const existing = await mongoDb.collection('orders').findOne({ id: orderId });
    if (!existing) return null;
    const setFields = { status: nextStatus };
    if (shouldBroadcast && !existing.delivery && existing.orderType !== 'dine_in') {
      setFields.riderBroadcast = true;
      setFields.broadcastAt = existing.broadcastAt || new Date().toISOString();
    }
    const res = await mongoDb.collection('orders').findOneAndUpdate(
      { id: orderId },
      { $set: setFields },
      { returnDocument: 'after' }
    );
    if (!res) return null;
    const { _id, ...rest } = res;
    if (nextStatus === 'delivered') {
      return await ensureDeliveredScratchCoupon(rest);
    }
    return rest;
  }
  const store = readLocalStore();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) return null;
  order.status = nextStatus;
  if (shouldBroadcast && !order.delivery && order.orderType !== 'dine_in') {
    order.riderBroadcast = true;
    order.broadcastAt = order.broadcastAt || new Date().toISOString();
  }
  writeLocalStore(store);
  if (nextStatus === 'delivered') {
    return await ensureDeliveredScratchCoupon(order);
  }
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
    if (o.status === 'cancelled' || o.orderType === 'dine_in_kot') continue;
    const dk = o.dateKey || getISTDateKey(o.createdAt);
    const total = Number(o.total || 0);
    const isPaid = ['paid', 'preparing', 'out_for_delivery', 'delivered'].includes(o.status);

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
  const computedFee =
    existingOrder.riderPayout != null
      ? Number(existingOrder.riderPayout)
      : calculateRiderDistanceFee(existingOrder.customer && existingOrder.customer.distanceKm, rider.feePerDelivery || 40);
  const delivery = {
    riderId: rider.id,
    riderName: rider.name,
    riderPhone: rider.phone,
    riderFee: computedFee,
    distanceKm: (existingOrder.customer && existingOrder.customer.distanceKm) ?? null,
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
  ord.riderBroadcast = false;
  writeLocalStore(store);
  return ord;
}

async function broadcastOrderToRiders(orderId) {
  const nowIso = new Date().toISOString();
  if (dbMode === 'mongodb') {
    const res = await mongoDb.collection('orders').findOneAndUpdate(
      { id: orderId },
      { $set: { riderBroadcast: true, broadcastAt: nowIso } },
      { returnDocument: 'after' }
    );
    if (!res) throw new Error('Order not found');
    const { _id, ...rest } = res;
    return rest;
  }
  const store = readLocalStore();
  const ord = store.orders.find((o) => o.id === orderId);
  if (!ord) throw new Error('Order not found');
  ord.riderBroadcast = true;
  ord.broadcastAt = nowIso;
  writeLocalStore(store);
  return ord;
}

// Atomic first-come-first-served claim by a rider
async function claimOrderByRider(orderId, riderId) {
  const riders = await getRiders();
  const rider = riders.find((r) => r.id === riderId && r.active !== false);
  if (!rider) throw new Error('Active rider not found');

  const existingOrder = await getOrderById(orderId);
  if (!existingOrder) throw new Error('Order not found');

  const nowIso = new Date().toISOString();
  const computedFee =
    existingOrder.riderPayout != null
      ? Number(existingOrder.riderPayout)
      : calculateRiderDistanceFee(existingOrder.customer && existingOrder.customer.distanceKm, rider.feePerDelivery || 40);
  const delivery = {
    riderId: rider.id,
    riderName: rider.name,
    riderPhone: rider.phone,
    riderFee: computedFee,
    distanceKm: (existingOrder.customer && existingOrder.customer.distanceKm) ?? null,
    pickupOtp: generateOtp4(),
    dropOtp: generateOtp4(),
    assignedAt: nowIso,
    acceptedViaBroadcast: true,
    pickedUpAt: null,
    deliveredAt: null,
    trackingActive: true,
    riderLocation: rider.lastLocation || null
  };

  if (dbMode === 'mongodb') {
    // Atomic check: only succeed if delivery is not already assigned
    const res = await mongoDb.collection('orders').findOneAndUpdate(
      {
        id: orderId,
        $or: [{ delivery: { $exists: false } }, { delivery: null }],
        status: { $nin: ['delivered', 'cancelled'] }
      },
      { $set: { delivery, riderBroadcast: false } },
      { returnDocument: 'after' }
    );
    if (!res) {
      throw new Error('Sorry! This ride was already accepted by another rider.');
    }
    const { _id, ...rest } = res;
    return rest;
  }

  const store = readLocalStore();
  const ord = store.orders.find((o) => o.id === orderId);
  if (!ord) throw new Error('Order not found');
  if (ord.delivery) {
    throw new Error(`Sorry! This ride was already accepted by ${ord.delivery.riderName}.`);
  }
  if (ord.status === 'delivered' || ord.status === 'cancelled') {
    throw new Error('This order is no longer available.');
  }
  ord.delivery = delivery;
  ord.riderBroadcast = false;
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
    return await ensureDeliveredScratchCoupon(rest);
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
  return await ensureDeliveredScratchCoupon(ord);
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

  // Also log an order notification so kitchen alarm rings immediately (no delivery fee for Dine-In)
  const order = await createOrder({
    items,
    orderType: 'dine_in',
    tableNo: table.tableNo,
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

// Send newly requested / unsent table items to Kitchen (KOT) to prepare food
async function sendTableToKitchen(tableNo) {
  const table = await getTable(tableNo);
  if (!table.items || table.items.length === 0) {
    throw new Error('Add at least one dish to the table before sending to kitchen.');
  }

  const itemsToPrepare = [];
  for (const i of table.items) {
    const qty = Number(i.qty || 0);
    const sent = Number(i.sentQty || 0);
    const diff = qty - sent;
    if (diff > 0) {
      itemsToPrepare.push({ id: i.id, name: i.name, price: Number(i.price), qty: diff });
      i.sentQty = qty;
    }
  }

  if (itemsToPrepare.length === 0) {
    throw new Error('All current items on this table have already been sent to the kitchen.');
  }

  const nowIso = new Date().toISOString();
  const dateKey = getISTDateKey(nowIso);
  const kotSubtotal = itemsToPrepare.reduce((s, i) => s + i.price * i.qty, 0);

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

  const kotOrder = {
    id: `KOT-${orderNum}`,
    orderType: 'dine_in_kot',
    tableNo: table.tableNo,
    createdAt: nowIso,
    dateKey,
    status: 'preparing',
    items: itemsToPrepare,
    subtotal: kotSubtotal,
    deliveryFee: 0,
    total: kotSubtotal,
    customer: {
      name: table.customerName || `Table ${table.tableNo} (Waiter KOT)`,
      phone: table.customerPhone || 'Dine-In',
      phoneNormalized: normalizePhone(table.customerPhone || ''),
      address: `🪑 DINE-IN — Table ${table.tableNo} (Kitchen Order)`,
      locationUrl: '',
      notes: 'Sent to Kitchen by Waiter'
    }
  };

  if (dbMode === 'mongodb') {
    await mongoDb.collection('orders').insertOne({ ...kotOrder });
  } else {
    const store = readLocalStore();
    store.orders.unshift(kotOrder);
    writeLocalStore(store);
  }

  const savedTable = await saveTableDoc(table);
  return { kotOrder, table: savedTable };
}

async function resetAllRecords() {
  if (dbMode === 'mongodb') {
    await Promise.all([
      mongoDb.collection('orders').deleteMany({}),
      mongoDb.collection('customers').deleteMany({}),
      mongoDb.collection('expenses').deleteMany({}),
      mongoDb.collection('riders').deleteMany({}),
      mongoDb.collection('tables').deleteMany({}),
      mongoDb.collection('coupons').deleteMany({}),
      mongoDb.collection('counters').updateOne(
        { _id: 'order_counter' },
        { $set: { seq: 1000 } },
        { upsert: true }
      )
    ]);
    return { cleared: true, mode: 'mongodb' };
  }
  const store = readLocalStore();
  store.orders = [];
  store.customers = [];
  store.expenses = [];
  store.riders = [];
  store.tables = [];
  store.coupons = [];
  store.orderCounter = 1001;
  writeLocalStore(store);
  return { cleared: true, mode: 'local_json' };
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
  deleteMenuCategory,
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
  broadcastOrderToRiders,
  claimOrderByRider,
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
  sendTableToKitchen,
  checkoutTable,
  resetAllRecords,
  getCouponByCode,
  markCouponScratched,
  evaluateCouponForCart,
  calculateRiderDistanceFee,
  getCustomerOfferStatus
};
