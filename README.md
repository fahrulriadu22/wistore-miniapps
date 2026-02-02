# 🛒 Wi Store

**Platform E-Commerce Digital Goods** - Jual beli akun premium, voucher, dan produk digital lainnya dengan sistem pembayaran QRIS otomatis.

![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript)
![Supabase](https://img.shields.io/badge/Supabase-2.87-3FCF8E?logo=supabase)
![Tailwind](https://img.shields.io/badge/TailwindCSS-3.4-06B6D4?logo=tailwindcss)

---

## 📋 Daftar Isi

- [Fitur](#-fitur)
- [Tech Stack](#-tech-stack)
- [Instalasi](#-instalasi)
- [Konfigurasi](#-konfigurasi)
- [Struktur Project](#-struktur-project)
- [Database Schema](#-database-schema)
- [Deployment](#-deployment)
- [API & Edge Functions](#-api--edge-functions)

---

## ✨ Fitur

### 🛍️ Customer Features
- **Katalog Produk** - Browse produk dengan filter kategori dan pencarian
- **Product Variants** - Support varian produk (durasi, paket, dll)
- **Guest Checkout** - Beli tanpa perlu registrasi
- **Pembayaran QRIS** - Scan & bayar via e-wallet/mobile banking
- **Auto Delivery** - Akun otomatis dikirim ke email setelah bayar
- **Order History** - Riwayat pesanan dengan detail akun

### 🔐 Admin Features
- **Dashboard Analytics** - Statistik pendapatan, pesanan, grafik penjualan
- **Product Management** - CRUD produk dengan upload gambar
- **Stock Management** - Kelola stok akun (bulk add/delete)
- **Variant Management** - Kelola varian per produk
- **Realtime Notifications** - Notifikasi pesanan baru & pembayaran (sound + browser push)
- **Payment Gateway Settings** - Konfigurasi gateway pembayaran
- **Email Preview** - Preview template email yang dikirim ke customer

### 🔧 System Features
- **Multi Payment Gateway** - Support Pakasir (QRIS) & TokoPay
- **Email via SMTP** - Notifikasi email menggunakan Gmail SMTP
- **Keep Alive** - Auto ping database untuk mencegah cold start
- **Dark Mode** - Default dark theme yang modern

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 18, TypeScript, Vite |
| **Styling** | TailwindCSS, Radix UI, DaisyUI |
| **State** | TanStack React Query |
| **Animation** | Framer Motion |
| **Database** | Supabase (PostgreSQL) |
| **Auth** | Custom (Cookie + localStorage) |
| **Payment** | Pakasir QRIS, TokoPay |
| **Email** | Gmail SMTP |
| **Deployment** | Vercel |
| **Charts** | Recharts |

---

## 🚀 Instalasi

### Prerequisites
- Node.js 18+ atau Bun
- Supabase Account
- Pakasir Account (untuk QRIS)
- Gmail dengan App Password

### Setup

```bash
# Clone repository
git clone <repo-url>
cd wiistore-main

# Install dependencies
npm install
# atau
bun install

# Copy environment file
cp env-saya.txt .env

# Jalankan development server
npm run dev
```

---

## ⚙️ Konfigurasi

### Environment Variables (`.env`)

```env
# Supabase
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key

# Admin Credentials
VITE_ADMIN_EMAIL=admin@example.com
VITE_ADMIN_USERNAME=admin
VITE_ADMIN_PASSWORD=your-secure-password
```

### Supabase Secrets (Edge Functions)

Set via Supabase Dashboard → Settings → Edge Functions → Secrets:

```
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Pakasir (Payment Gateway)
PAKASIR_PROJECT=your-project-id
PAKASIR_APIKEY=your-api-key

# Gmail SMTP
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=your-app-password
```

### Setup Database

1. Buka Supabase SQL Editor
2. Jalankan script dari `sql.txt`
3. Atau jalankan migrations di folder `supabase/migrations/`

---

## 📁 Struktur Project

```
wiistore-main/
├── public/                 # Static assets (banner, logo)
├── src/
│   ├── components/         # React components
│   │   ├── ui/            # Shadcn/ui components
│   │   ├── Navbar.tsx
│   │   ├── ProductCard.tsx
│   │   ├── ProductDetailDialog.tsx
│   │   └── ...
│   ├── pages/              # Route pages
│   │   ├── Index.tsx      # Home/catalog
│   │   ├── Cart.tsx       # Shopping cart
│   │   ├── Payment.tsx    # QRIS payment
│   │   ├── Orders.tsx     # Order history
│   │   ├── OrderDetail.tsx
│   │   ├── Admin.tsx      # Admin dashboard
│   │   ├── AdminProducts.tsx
│   │   └── ...
│   ├── hooks/              # Custom React hooks
│   │   ├── useOrderNotifications.tsx
│   │   ├── useKeepAlive.ts
│   │   └── ...
│   ├── lib/                # Utility functions
│   │   ├── auth.ts        # Authentication
│   │   ├── cart.ts        # Cart management
│   │   ├── guest.ts       # Guest session
│   │   └── supabase.ts
│   ├── integrations/       # External integrations
│   │   └── supabase/
│   │       ├── client.ts
│   │       └── types.ts   # Database types
│   ├── App.tsx
│   └── main.tsx
├── supabase/
│   ├── functions/          # Edge Functions
│   │   ├── pakasir/       # QRIS payment + fulfillment
│   │   ├── tokopay/       # Backup payment gateway
│   │   ├── send-stock-email/
│   │   └── keepalive/
│   └── migrations/         # Database migrations
├── api/
│   └── cron/              # Vercel cron jobs
├── sql.txt                 # Complete database schema
├── package.json
├── tailwind.config.ts
├── vite.config.ts
└── vercel.json
```

---

## 🗃️ Database Schema

### Tables

| Table | Description |
|-------|-------------|
| `users` | User accounts (customers & admins) |
| `products` | Product catalog |
| `product_stocks` | Digital goods stock (accounts) |
| `orders` | Customer orders |
| `order_items` | Order line items |
| `payment_gateway_settings` | Payment config |

### Key Relationships

```
users (1) ──────── (N) orders
products (1) ───── (N) product_stocks
products (1) ───── (N) products (variants via parent_id)
orders (1) ─────── (N) order_items
order_items (1) ── (1) product_stocks
```

### Functions (RPC)

- `get_product_stock_count(p_product_id)` - Hitung stok tersedia
- `get_order_stock_content(p_order_id)` - Get detail akun per order

---

## 🚢 Deployment

### Vercel

1. Connect repository ke Vercel
2. Set environment variables di Vercel dashboard
3. Deploy

```json
// vercel.json sudah dikonfigurasi
{
  "rewrites": [{ "source": "/(.*)", "destination": "/" }]
}
```

### Supabase Edge Functions

```bash
# Login ke Supabase CLI
npx supabase login

# Link ke project
npx supabase link --project-ref <project-id>

# Deploy functions
npx supabase functions deploy pakasir
npx supabase functions deploy send-stock-email
npx supabase functions deploy keepalive
```

---

## 🔌 API & Edge Functions

### Pakasir Function

**Endpoint**: `POST /functions/v1/pakasir`

#### Create QRIS
```json
{
  "action": "create",
  "amount": 50000,
  "order_id": "uuid"
}
```

#### Check Status
```json
{
  "action": "check",
  "amount": 50000,
  "order_id": "uuid"
}
```

### Send Stock Email Function

**Endpoint**: `POST /functions/v1/send-stock-email`

```json
{
  "email": "customer@email.com",
  "orderId": "uuid",
  "items": [
    {
      "productName": "Netflix Premium",
      "content": "email:password",
      "price": 50000
    }
  ],
  "totalAmount": 50000
}
```

---

## 📱 Payment Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Customer  │────▶│   Cart      │────▶│   Checkout  │
└─────────────┘     └─────────────┘     └──────┬──────┘
                                               │
                                               ▼
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Email     │◀────│   Fulfill   │◀────│   Payment   │
│   Delivery  │     │   (Server)  │     │   (QRIS)    │
└─────────────┘     └─────────────┘     └─────────────┘
```

1. Customer add to cart → Checkout
2. Order dibuat di database (status: `pending`)
3. QRIS di-generate via Pakasir
4. Customer scan & bayar
5. Auto-polling cek status setiap 5 detik
6. Pembayaran berhasil → Server fulfill order:
   - Assign stock ke order items
   - Update status ke `paid`
   - Kirim email dengan detail akun

---

## 🔐 Admin Access

Login di `/auth` dengan credentials dari environment:
- Email: `VITE_ADMIN_EMAIL` atau Username: `VITE_ADMIN_USERNAME`
- Password: `VITE_ADMIN_PASSWORD`

Admin mendapat akses ke:
- `/admin` - Dashboard
- `/admin/products` - Kelola produk & stok
- `/admin/payment` - Settings payment gateway
- `/admin/email-preview` - Preview template email

---

## 📝 Scripts

```bash
# Development
npm run dev

# Build production
npm run build

# Preview production build
npm run preview

# Lint
npm run lint
```

---

## 🤝 Contributing

1. Fork repository
2. Create feature branch (`git checkout -b feature/new-feature`)
3. Commit changes (`git commit -m 'Add new feature'`)
4. Push to branch (`git push origin feature/new-feature`)
5. Open Pull Request

---

## 📄 License

Private - All Rights Reserved

---

## 📞 Support

- Telegram: [@ziporsave](https://t.me/ziporsave)
- Instagram: [@unzipyourlevi.s](https://instagram.com/unzipyourlevi.s)
