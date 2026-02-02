import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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

// Convert CRC16 for QRIS
function convertCRC16(str: string): string {
  let crc = 0xffff;
  for (let c = 0; c < str.length; c++) {
    crc ^= str.charCodeAt(c) << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    }
  }
  crc &= 0xffff;
  let hex = crc.toString(16).toUpperCase();
  while (hex.length < 4) hex = "0" + hex;
  return hex;
}

// Generate QRIS with nominal
function buatQris(qris: string, nominal: string): string {
  console.log('=== QRIS Debug ===');
  console.log('Input QRIS length:', qris.length);
  console.log('Nominal:', nominal);

  // Hapus 4 karakter terakhir (CRC lama)
  let base = qris.slice(0, -4);

  // Ganti 010211 (static) jadi 010212 (dynamic) jika ada
  if (base.includes("010211")) {
    base = base.replace("010211", "010212");
    console.log('Changed 010211 to 010212');
  }

  // Format QRIS: ... 5303360 (currency IDR) ... 5802ID (country) ...
  // Kita perlu insert nominal (tag 54) SEBELUM 5802ID atau 5303

  // Cari posisi untuk insert nominal
  // Priority: cari 5802ID dulu, lalu 5303360
  let insertPos = -1;
  let insertBefore = "";

  if (base.includes("5802ID")) {
    insertPos = base.indexOf("5802ID");
    insertBefore = "5802ID";
  } else if (base.includes("5802")) {
    insertPos = base.indexOf("5802");
    insertBefore = base.substring(insertPos, insertPos + 6); // 5802XX
  } else if (base.includes("5303360")) {
    insertPos = base.indexOf("5303360");
    insertBefore = "5303360";
  }

  console.log('Insert position:', insertPos, 'before:', insertBefore);

  if (insertPos === -1) {
    console.log('WARNING: Cannot find insertion point, returning original');
    return qris; // Return original jika tidak bisa parse
  }

  // Format nominal: 54 + panjang (2 digit) + nilai
  // Contoh nominal 5000 -> 5404 5000
  const nominalStr = String(nominal);
  const nominalData = "54" + nominalStr.length.toString().padStart(2, "0") + nominalStr;
  console.log('Nominal data:', nominalData);

  // Insert nominal sebelum country code
  const part1 = base.substring(0, insertPos);
  const part2 = base.substring(insertPos);
  let hasil = part1 + nominalData + part2;

  // Hitung dan tambah CRC baru
  const crc = convertCRC16(hasil);
  hasil += crc;

  console.log('Final QRIS length:', hasil.length);
  console.log('Final CRC:', crc);
  console.log('=== End QRIS Debug ===');

  return hasil;
}

// Get QRIS mutations from OrderKuota
async function getQrisMutasi(username: string, token: string) {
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

  const res = await fetch(endpoint, {
    method: "POST",
    headers: buildHeaders(),
    body: payload.toString()
  });

  const responseText = await res.text();
  console.log('OrderKuota API response status:', res.status);
  console.log('OrderKuota API response body:', responseText.substring(0, 500));

  if (!res.ok) {
    throw new Error(`HTTP Error: ${res.status} - ${responseText.substring(0, 200)}`);
  }

  let data;
  try {
    data = JSON.parse(responseText);
  } catch (e) {
    throw new Error(`Invalid JSON response: ${responseText.substring(0, 200)}`);
  }

  if (!data.success) {
    throw new Error(data.msg || "Failed to fetch QRIS data");
  }

  return {
    saldo: data?.account?.results?.balance,
    mutasi: data?.qris_history?.results || []
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { action, nominal, ref_id } = await req.json();
    console.log(`OrderKuota action: ${action}, nominal: ${nominal}, ref_id: ${ref_id}`);

    // Get payment gateway settings
    const { data: settings, error: settingsError } = await supabaseClient
      .from('payment_gateway_settings')
      .select('*')
      .eq('gateway_name', 'orderkuota')
      .single();

    if (settingsError || !settings) {
      console.error('OrderKuota settings not found:', settingsError);
      return new Response(
        JSON.stringify({ error: 'OrderKuota belum dikonfigurasi' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { token, qris_string, username } = settings.settings as { token: string; qris_string: string; username: string };

    if (!token || !qris_string) {
      return new Response(
        JSON.stringify({ error: 'Token atau QRIS string belum dikonfigurasi' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'create') {
      // Generate QRIS with nominal
      const qrisData = buatQris(qris_string, String(nominal));
      console.log('Generated QRIS data:', qrisData.substring(0, 50) + '...');

      return new Response(
        JSON.stringify({
          status: 'Success',
          data: {
            qris_string: qrisData,
            ref_id: ref_id
          }
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else if (action === 'check') {
      // Check payment - coba backend external dulu, fallback ke langsung
      console.log('Checking payment for nominal:', nominal);
      
      try {
        // Coba external backend dulu
        const BACKEND_URL = 'https://orderkuota-supabase.vercel.app';
        console.log('Trying external backend...');
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);
        
        const response = await fetch(`${BACKEND_URL}/api/mutasi`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, token, nominal: String(nominal) }),
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        if (response.ok) {
          const result = await response.json();
          console.log('External backend result:', JSON.stringify(result));
          return new Response(
            JSON.stringify(result),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        throw new Error('External backend failed');
      } catch (extError) {
        console.log('External backend error, trying direct API...', extError);
        
        // Fallback: langsung ke OrderKuota API
        try {
          const mutasiData = await getQrisMutasi(username, token);
          console.log('Direct API mutasi count:', mutasiData.mutasi?.length || 0);
          
          // Cek apakah ada pembayaran dengan nominal yang cocok dalam 30 menit terakhir
          const now = Date.now();
          const thirtyMinAgo = now - (30 * 60 * 1000);
          
          const matchingPayment = mutasiData.mutasi?.find((m: any) => {
            const amount = parseInt(m.nominal || m.jumlah || '0');
            const txTime = new Date(m.tanggal || m.created_at || 0).getTime();
            
            // Toleransi nominal ±10 (untuk unik code)
            const nominalMatch = Math.abs(amount - Number(nominal)) <= 10;
            const timeMatch = txTime >= thirtyMinAgo;
            
            console.log(`Checking: amount=${amount}, nominal=${nominal}, match=${nominalMatch}, time=${timeMatch}`);
            
            return nominalMatch && timeMatch;
          });
          
          if (matchingPayment) {
            console.log('Payment found!', matchingPayment);
            return new Response(
              JSON.stringify({ isPaid: true, isExpired: false, status: 'paid', data: matchingPayment }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
          
          // Tidak ada pembayaran ditemukan
          return new Response(
            JSON.stringify({ isPaid: false, isExpired: false, status: 'pending' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        } catch (directError) {
          console.error('Direct API error:', directError);
          return new Response(
            JSON.stringify({ isPaid: false, isExpired: false, status: 'error', error: String(directError) }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in orderkuota function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
