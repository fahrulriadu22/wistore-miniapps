/**
 * REFERENCE: Pakasir Payment Gateway Implementation for Supabase Edge Functions
 * Based on: https://pakasir.com/p/docs
 */

// Konfigurasi Environment (Gunakan Supabase Secrets)
const PAKASIR_PROJECT = Deno.env.get('PAKASIR_PROJECT');
const PAKASIR_APIKEY = Deno.env.get('PAKASIR_APIKEY');

/**
 * 1. FUNGSI PEMBUATAN QRIS (CREATE TRANSACTION)
 * Alur: Menerima nominal dan ref_id -> Hit API Pakasir -> Kirim QR String ke generator.
 */
async function createPakasirQR(nominal, orderId) {
    const payload = {
        order_id: orderId,
        project: PAKASIR_PROJECT,
        api_key: PAKASIR_APIKEY,
        amount: parseInt(nominal)
    };

    try {
        const response = await fetch('https://app.pakasir.com/api/transactioncreate/qris', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        // Pakasir mengembalikan data di properti 'payment'
        if (data?.payment?.payment_number) {
            return {
                success: true,
                qrString: data.payment.payment_number, // ini adalah string qris yang perlu diubah menjadi gambar QR menggunakan module yang sesuai
                raw: data
            };
        }
        return { success: false, error: 'Failed to generate QR string' };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

/**
 * 2. FUNGSI PENGECEKAN STATUS (CHECK STATUS)
 * Alur: Melakukan GET request dengan query params untuk verifikasi manual/polling.
 */
async function checkPakasirStatus(nominal, orderId) {
    const params = new URLSearchParams({
        project: PAKASIR_PROJECT,
        api_key: PAKASIR_APIKEY,
        amount: nominal,
        order_id: orderId
    });

    try {
        const response = await fetch(`https://app.pakasir.com/api/transactiondetail?${params.toString()}`);
        const data = await response.json();

        // Status 'completed' menandakan pembayaran berhasil
        if (data?.transaction?.status === 'completed') {
            return { paid: true, data: data.transaction };
        }
        return { paid: false, status: data?.transaction?.status || 'pending' };
    } catch (error) {
        return { paid: false, error: error.message };
    }
}