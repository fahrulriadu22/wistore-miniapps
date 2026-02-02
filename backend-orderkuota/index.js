const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// OrderKuota API configuration
const API_URL = 'https://app.orderkuota.com/api/v2';
const HOST = 'app.orderkuota.com';
const USER_AGENT = 'okhttp/4.12.0';
const APP_VERSION_NAME = '25.09.18';
const APP_VERSION_CODE = '250918';
const APP_REG_ID = 'cdzXkBynRECkAODZEHwkeV:APA91bHRyLlgNSlpVrC4Yv3xBgRRaePSaCYruHnNwrEK8_pX3kzitxzi0CxIDFc2oztCwcw7-zPgwE-6v_-rJCJdTX8qE_ADiSnWHNeZ5O7_BIlgS_1N8tw';
const PHONE_MODEL = 'SM-G960N';
const PHONE_UUID = 'cdzXkBynRECkAODZEHwkeV';
const PHONE_ANDROID_VERSION = '9';

function buildHeaders() {
  return {
    Host: HOST,
    "User-Agent": USER_AGENT,
    "Content-Type": "application/x-www-form-urlencoded",
    "accept-encoding": "gzip"
  };
}

// Get QRIS mutations from OrderKuota
async function getQrisMutasi(username, token) {
  const userId = token.split(':')[0];
  
  const payload = new URLSearchParams({
    request_time: String(Date.now()),
    app_reg_id: APP_REG_ID,
    phone_android_version: PHONE_ANDROID_VERSION,
    app_version_code: APP_VERSION_CODE,
    phone_uuid: PHONE_UUID,
    auth_username: username,
    auth_token: token,
    "requests[qris_history][jumlah]": "",
    "requests[qris_history][jenis]": "",
    "requests[qris_history][page]": "1",
    "requests[qris_history][dari_tanggal]": "",
    "requests[qris_history][ke_tanggal]": "",
    "requests[qris_history][keterangan]": "",
    "requests[0]": "account",
    app_version_name: APP_VERSION_NAME,
    ui_mode: "light",
    phone_model: PHONE_MODEL
  });

  const endpoint = `${API_URL}/qris/mutasi/${userId}`;
  
  // Add timeout using AbortController
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 second timeout
  
  const res = await fetch(endpoint, {
    method: "POST",
    headers: buildHeaders(),
    body: payload.toString(),
    signal: controller.signal
  });

  clearTimeout(timeoutId);

  const responseText = await res.text();
  console.log('OrderKuota API response status:', res.status);

  if (!res.ok) {
    throw new Error(`HTTP Error: ${res.status} - ${responseText.substring(0, 100)}`);
  }

  const data = JSON.parse(responseText);
  if (!data.success) {
    throw new Error(data.msg || "Failed to fetch QRIS data");
  }

  return {
    saldo: data?.account?.results?.balance,
    mutasi: data?.qris_history?.results || []
  };
}

// API endpoint to get mutations
app.post('/api/mutasi', async (req, res) => {
  try {
    const { username, token, nominal } = req.body;
    
    if (!username || !token) {
      return res.status(400).json({ error: 'Username dan token diperlukan' });
    }

    console.log('Fetching mutations for user:', username);
    const result = await getQrisMutasi(username, token);
    console.log('Mutasi count:', result.mutasi.length);

    // If nominal provided, check for matching payment
    if (nominal) {
      const targetNominal = String(nominal);
      const found = result.mutasi.find((x) => {
        const kredit = String(x.kredit).replace(/\D/g, '');
        return kredit === targetNominal && x.status === 'IN';
      });

      if (found) {
        console.log('Payment found:', found);
        return res.json({ isPaid: true, isExpired: false, status: 'paid', data: found });
      }

      return res.json({ isPaid: false, isExpired: false, status: 'pending' });
    }

    res.json({ success: true, ...result });
  } catch (error) {
    console.error('Error fetching mutations:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`OrderKuota API running on port ${PORT}`);
});
