// ═══════════════════════════════════════════════════════════════
//  NababTrip.com — Backend Server
//  Saves orders to SQLite database + sends Gmail confirmations
// ═══════════════════════════════════════════════════════════════

const express    = require('express');
const cors       = require('cors');
const nodemailer = require('nodemailer');
const Database   = require('better-sqlite3');
const path       = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ──────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Database Setup ──────────────────────────────────────────────
const db = new Database(path.join(__dirname, 'orders.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    name      TEXT,
    phone     TEXT,
    email     TEXT,
    type      TEXT,
    details   TEXT,
    amount    REAL DEFAULT 0,
    notes     TEXT,
    source    TEXT DEFAULT 'Website',
    status    TEXT DEFAULT 'New',
    createdAt TEXT DEFAULT (datetime('now','localtime'))
  );
`);

console.log('✅ Database ready (orders.db)');

// ── Gmail Transporter ───────────────────────────────────────────
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,   // set in Railway environment
    pass: process.env.GMAIL_PASS    // Gmail App Password (not your login password)
  }
});

// ── Helper: Send email to admin ─────────────────────────────────
async function sendAdminEmail(order) {
  const adminEmail = process.env.ADMIN_EMAIL || 'nababtourstravels@gmail.com';
  await transporter.sendMail({
    from: `"NababTrip Website" <${process.env.GMAIL_USER}>`,
    to: adminEmail,
    subject: `🔔 New ${order.type} — ${order.name} | NababTrip.com`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#f9f9f9;border-radius:12px;overflow:hidden;">
        <div style="background:#0A0F1E;padding:28px 32px;text-align:center;">
          <h1 style="color:#C9A84C;margin:0;font-size:22px;">NababTrip.com</h1>
          <p style="color:rgba(255,255,255,0.5);margin:4px 0 0;font-size:13px;">New Order Notification</p>
        </div>
        <div style="padding:28px 32px;">
          <h2 style="color:#1A2540;margin:0 0 20px;">📋 ${order.type}</h2>
          <table style="width:100%;border-collapse:collapse;">
            <tr><td style="padding:10px;background:#fff;border-radius:8px 8px 0 0;border-bottom:1px solid #eee;font-weight:bold;color:#666;width:35%;">👤 Name</td><td style="padding:10px;background:#fff;">${order.name}</td></tr>
            <tr><td style="padding:10px;background:#f8f8f8;border-bottom:1px solid #eee;font-weight:bold;color:#666;">📞 Phone</td><td style="padding:10px;background:#f8f8f8;">${order.phone || '—'}</td></tr>
            <tr><td style="padding:10px;background:#fff;border-bottom:1px solid #eee;font-weight:bold;color:#666;">📧 Email</td><td style="padding:10px;background:#fff;">${order.email || '—'}</td></tr>
            <tr><td style="padding:10px;background:#f8f8f8;border-bottom:1px solid #eee;font-weight:bold;color:#666;">✈️ Service</td><td style="padding:10px;background:#f8f8f8;">${order.type}</td></tr>
            <tr><td style="padding:10px;background:#fff;border-bottom:1px solid #eee;font-weight:bold;color:#666;">📝 Details</td><td style="padding:10px;background:#fff;">${order.details || '—'}</td></tr>
            <tr><td style="padding:10px;background:#f8f8f8;border-radius:0 0 8px 8px;font-weight:bold;color:#666;">💬 Notes</td><td style="padding:10px;background:#f8f8f8;">${order.notes || '—'}</td></tr>
          </table>
          <div style="margin-top:24px;text-align:center;">
            <a href="https://wa.me/${order.phone ? order.phone.replace(/\D/g,'') : '8801847480924'}" 
               style="background:#25D366;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;">
              📲 Reply on WhatsApp
            </a>
          </div>
        </div>
        <div style="background:#0A0F1E;padding:16px;text-align:center;">
          <p style="color:rgba(255,255,255,0.3);font-size:11px;margin:0;">NababTrip.com · Noakhali, Bangladesh · +880 1847-480924</p>
        </div>
      </div>
    `
  });
}

// ── Helper: Send confirmation email to customer ─────────────────
async function sendCustomerEmail(order) {
  if (!order.email) return; // skip if no email provided
  await transporter.sendMail({
    from: `"NababTrip.com" <${process.env.GMAIL_USER}>`,
    to: order.email,
    subject: `✅ Your ${order.type} enquiry received — NababTrip.com`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#f9f9f9;border-radius:12px;overflow:hidden;">
        <div style="background:#0A0F1E;padding:28px 32px;text-align:center;">
          <h1 style="color:#C9A84C;margin:0;font-size:22px;">NababTrip.com</h1>
          <p style="color:rgba(255,255,255,0.5);margin:4px 0 0;font-size:13px;">Bangladesh's Trusted Travel Agency</p>
        </div>
        <div style="padding:32px;">
          <h2 style="color:#1A2540;">Dear ${order.name},</h2>
          <p style="color:#444;line-height:1.7;">Thank you for contacting <strong>NababTrip.com</strong>! We have received your <strong>${order.type}</strong> enquiry and our team will get back to you very shortly.</p>
          <div style="background:#fff;border:1px solid #e8e8e8;border-radius:10px;padding:20px;margin:24px 0;">
            <p style="margin:0;color:#666;font-size:13px;"><strong>📋 Your Enquiry:</strong></p>
            <p style="margin:8px 0 0;color:#333;">${order.details || order.type}</p>
          </div>
          <p style="color:#444;line-height:1.7;">You can also reach us directly:</p>
          <div style="text-align:center;margin:24px 0;">
            <a href="https://wa.me/8801847480924?text=Hello NababTrip! I just submitted an enquiry and want to follow up." 
               style="background:#25D366;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;margin-right:12px;">
              💬 WhatsApp Us
            </a>
          </div>
          <p style="color:#888;font-size:13px;">📞 +880 1847-480924<br>📍 Noakhali, Bangladesh</p>
        </div>
        <div style="background:#0A0F1E;padding:16px;text-align:center;">
          <p style="color:rgba(255,255,255,0.3);font-size:11px;margin:0;">© NababTrip.com · Flights · Hotels · Hajj & Umrah · Visas</p>
        </div>
      </div>
    `
  });
}

// ══════════════════════════════════════════════════════════════
//  API ROUTES
// ══════════════════════════════════════════════════════════════

// ── POST /api/order — Save new order ───────────────────────────
app.post('/api/order', async (req, res) => {
  try {
    const { name, phone, email, type, details, amount, notes, source } = req.body;

    // Save to database
    const stmt = db.prepare(`
      INSERT INTO orders (name, phone, email, type, details, amount, notes, source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(name, phone, email, type, details, amount || 0, notes, source || 'Website');
    const orderId = result.lastInsertRowid;

    const order = { id: orderId, name, phone, email, type, details, amount, notes };

    // Send emails (don't block response if email fails)
    let waSuccess = false, emailSuccess = false;
    try { await sendAdminEmail(order);    waSuccess    = true; } catch(e) { console.warn('Admin email failed:', e.message); }
    try { await sendCustomerEmail(order); emailSuccess = true; } catch(e) { console.warn('Customer email failed:', e.message); }

    console.log(`✅ Order #${orderId} saved | ${type} | ${name} | ${phone}`);

    res.json({
      success: true,
      orderId,
      whatsapp: { success: waSuccess },
      email:    { success: emailSuccess }
    });

  } catch (err) {
    console.error('Order save error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── GET /api/orders — View all orders (admin) ──────────────────
app.get('/api/orders', (req, res) => {
  const secret = req.query.secret;
  if (secret !== process.env.ADMIN_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
  res.json({ total: orders.length, orders });
});

// ── GET /api/orders/html — View orders as nice HTML page ───────
app.get('/api/orders/html', (req, res) => {
  const secret = req.query.secret;
  if (secret !== process.env.ADMIN_SECRET) {
    return res.status(401).send('<h2>Unauthorized</h2>');
  }
  const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
  const rows = orders.map(o => `
    <tr>
      <td>${o.id}</td>
      <td><strong>${o.name}</strong></td>
      <td>${o.phone || '—'}</td>
      <td>${o.email || '—'}</td>
      <td><span style="background:#C9A84C20;color:#9A7230;padding:3px 8px;border-radius:4px;font-size:12px;">${o.type}</span></td>
      <td style="font-size:12px;color:#666;">${o.details || '—'}</td>
      <td style="font-size:12px;color:#999;">${o.createdAt}</td>
      <td><span style="background:#22C55E20;color:#16a34a;padding:3px 8px;border-radius:4px;font-size:12px;">${o.status}</span></td>
    </tr>
  `).join('');

  res.send(`
    <!DOCTYPE html><html><head><title>NababTrip Orders</title>
    <style>body{font-family:Arial;padding:24px;background:#f5f5f5;}
    h1{color:#0A0F1E;}table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);}
    th{background:#0A0F1E;color:#C9A84C;padding:14px 12px;text-align:left;font-size:12px;letter-spacing:1px;}
    td{padding:12px;border-bottom:1px solid #eee;font-size:13px;}tr:hover{background:#fffbf0;}
    .total{background:#0A0F1E;color:#C9A84C;padding:10px 16px;border-radius:8px;display:inline-block;margin-bottom:20px;}</style>
    </head><body>
    <h1>🌍 NababTrip.com — Orders Dashboard</h1>
    <div class="total">📦 Total Orders: ${orders.length}</div>
    <table><thead><tr><th>#</th><th>Name</th><th>Phone</th><th>Email</th><th>Service</th><th>Details</th><th>Date</th><th>Status</th></tr></thead>
    <tbody>${rows}</tbody></table>
    </body></html>
  `);
});

// ── Health check ────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({ status: 'NababTrip Backend Running ✅', time: new Date().toISOString() });
});

// ── Start server ────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 NababTrip backend running on port ${PORT}`);
});
