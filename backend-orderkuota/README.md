# OrderKuota API Backend

Simple Express.js API untuk mengambil data mutasi QRIS dari OrderKuota.

## Cara Deploy

### 1. Deploy ke Railway/Render/VPS

```bash
cd backend-orderkuota
npm install
npm start
```

### 2. Environment Variables (opsional)
- `PORT` - Port server (default: 3001)

## API Endpoints

### POST /api/mutasi
Cek mutasi QRIS dan status pembayaran.

**Request Body:**
```json
{
  "username": "your_orderkuota_username",
  "token": "your_orderkuota_token",
  "nominal": 10000  // optional, untuk cek pembayaran spesifik
}
```

**Response (tanpa nominal):**
```json
{
  "success": true,
  "saldo": 100000,
  "mutasi": [...]
}
```

**Response (dengan nominal - pembayaran ditemukan):**
```json
{
  "isPaid": true,
  "isExpired": false,
  "status": "paid",
  "data": {...}
}
```

### GET /health
Health check endpoint.

## Penggunaan di Frontend

Setelah deploy, update URL di edge function atau langsung panggil dari frontend:

```javascript
const response = await fetch('https://your-deployed-url.com/api/mutasi', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username, token, nominal })
});
```
