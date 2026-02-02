import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const tokopayMerchant = Deno.env.get("TOKOPAY_MERCHANT") || "";
const tokopaySecret = Deno.env.get("TOKOPAY_SECRET") || "";

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action, nominal, ref_id } = await req.json();
    console.log(`TokoPay action: ${action}, nominal: ${nominal}, ref_id: ${ref_id}`);

    if (!tokopayMerchant || !tokopaySecret) {
      console.error('TokoPay credentials not configured');
      return new Response(
        JSON.stringify({ error: 'TokoPay credentials not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'create') {
      // Create QRIS
      const url = `https://api.tokopay.id/v1/order?merchant=${tokopayMerchant}&secret=${tokopaySecret}&ref_id=${ref_id}&nominal=${nominal}&metode=QRISREALTIME`;
      console.log(`Calling TokoPay Create API`);

      const response = await fetch(url);
      const data = await response.json();
      console.log('TokoPay create response:', JSON.stringify(data));

      if (data.status === 'Success' && data.data?.qr_link) {
        return new Response(
          JSON.stringify(data),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } else {
        console.error('Failed to create QRIS:', data);
        return new Response(
          JSON.stringify({ error: 'Failed to create QRIS', details: data }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    } else if (action === 'check') {
      // Check transaction status - gunakan endpoint detail
      const checkUrl = `https://api.tokopay.id/v1/order/status?merchant=${tokopayMerchant}&secret=${tokopaySecret}&ref_id=${ref_id}`;
      console.log(`Calling TokoPay Check API`);

      const response = await fetch(checkUrl);
      const data = await response.json();
      console.log('TokoPay check response:', JSON.stringify(data));

      if (data.status === 'Success' && data.data) {
        const paymentStatus = data.data.status?.toLowerCase();
        const isPaid = paymentStatus === 'success' || paymentStatus === 'paid' || paymentStatus === 'berhasil';
        const isExpired = paymentStatus === 'expired' || paymentStatus === 'failed' || paymentStatus === 'kadaluarsa';

        return new Response(
          JSON.stringify({ isPaid, isExpired, status: paymentStatus, data: data.data }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } else {
        // Jika status tidak ditemukan, coba endpoint order biasa
        const orderUrl = `https://api.tokopay.id/v1/order?merchant=${tokopayMerchant}&secret=${tokopaySecret}&ref_id=${ref_id}&nominal=${nominal}&metode=QRISREALTIME`;
        const orderResponse = await fetch(orderUrl);
        const orderData = await orderResponse.json();

        if (orderData.status === 'Success' && orderData.data) {
          const paymentStatus = orderData.data.status?.toLowerCase();
          const isPaid = paymentStatus === 'success' || paymentStatus === 'paid' || paymentStatus === 'berhasil';
          const isExpired = paymentStatus === 'expired' || paymentStatus === 'failed' || paymentStatus === 'kadaluarsa';

          return new Response(
            JSON.stringify({ isPaid, isExpired, status: paymentStatus, data: orderData.data }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        return new Response(
          JSON.stringify({ isPaid: false, isExpired: false, status: 'unknown' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in tokopay function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
