# 🍽️ WhatsApp QR Digital Menu & Ordering App

A complete, zero-dependency web application for restaurants where:
1. **Customer scans a QR code** to open the mobile-friendly Digital Menu.
2. **Customer selects dishes & checks out**, entering their **Name**, **Contact Number**, **Full Delivery Address**, and **Live GPS Location** (clickable Google Maps link).
3. **Order is sent directly to the Restaurant's WhatsApp** with all item details, total, contact number, address, and Google Maps location pin.
4. **Restaurant Owner shares their Payment QR via WhatsApp** (either an uploaded GPay/PhonePe/Paytm QR image or an auto-generated exact-amount UPI QR) to confirm payment and update order status.

## 🚀 Quick Start

Requires **Node.js 18+** (no `npm install` needed!).

```bash
cd C:\Users\Thinkpad\.gemini\antigravity\scratch\whatsapp-qr-menu
node server.js
```

Then open in your browser:
- **Customer Digital Menu:** `http://localhost:3000`
- **Owner Admin Panel:** `http://localhost:3000/admin` (Default PIN: `1234`)

## 📋 First-Time Setup (Owner Panel)

1. Open `http://localhost:3000/admin` and unlock with PIN `1234`.
2. Go to **⚙️ Restaurant & Payment QR**:
   - Enter your **Restaurant Name** and **Restaurant WhatsApp Number** (with country code, e.g. `919876543210`).
   - Add your **UPI ID** (for auto-generated exact-amount UPI Payment QRs) and/or **upload your Payment QR image**.
   - Click **Save All Settings**.
3. Go to **📱 Menu QR Code**:
   - Download the QR PNG or click **Print Table Standee**.
   - On the same Wi-Fi, the QR automatically uses your computer's local IP (`http://192.168.x.x:3000`) so you can test scanning with your phone immediately.
   - When deployed to a public server (Render, Railway, VPS, etc.), enter your live HTTPS URL and regenerate the QR.
4. Go to **📦 Live Orders**:
   - View incoming orders with customer **Contact No**, **Full Address**, and **Google Maps Location**.
   - Click **💳 Share Payment QR on WhatsApp** to download the Payment QR and open the customer's WhatsApp chat with a pre-filled payment request.
