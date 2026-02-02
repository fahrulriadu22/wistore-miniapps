import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Get Pakasir credentials from environment
const PAKASIR_PROJECT = Deno.env.get("PAKASIR_PROJECT");
const PAKASIR_APIKEY = Deno.env.get("PAKASIR_APIKEY");

// Supabase client for database operations
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

function getAdminClient() {
  if (!supabaseServiceKey) {
    throw new Error(
      "Missing SUPABASE_SERVICE_ROLE_KEY. Set it as an Edge Function secret so Pakasir can update orders and assign stock."
    );
  }
  return createClient(supabaseUrl, supabaseServiceKey);
}

/**
 * Create QRIS Payment via Pakasir API
 */
async function createPakasirQR(amount: number, orderId: string) {
  console.log(`[Pakasir] Creating QR for order ${orderId}, amount: ${amount}`);

  const payload = {
    order_id: orderId,
    project: PAKASIR_PROJECT,
    api_key: PAKASIR_APIKEY,
    amount: parseInt(String(amount)),
  };

  try {
    const response = await fetch(
      "https://app.pakasir.com/api/transactioncreate/qris",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    const data = await response.json();
    console.log("[Pakasir] Create QR response:", JSON.stringify(data));

    // Pakasir returns QR string in payment.payment_number
    if (data?.payment?.payment_number) {
      const payment = data.payment;
      return {
        success: true,
        qrString: data.payment.payment_number,
        // NOTE: transactiondetail API requires the exact same amount used by Pakasir.
        // Some projects may apply fees so total payable differs; we expose both for clients.
        paymentMeta: {
          amount: Number(payment?.amount ?? amount),
          fee: Number(payment?.fee ?? 0),
          totalPayment: Number(payment?.total_payment ?? payment?.amount ?? amount),
          expiredAt: payment?.expired_at ?? null,
        },
        raw: data,
      };
    }

    return {
      success: false,
      error: data?.message || "Failed to generate QR string",
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("[Pakasir] Create QR error:", error);
    return { success: false, error: errorMessage };
  }
}

async function tryUpdateOrderPaymentMeta(orderId: string, payload: { qrString?: string; checkAmount?: number }) {
  if (!supabaseServiceKey) return; // skip if not configured
  const supabase = getAdminClient();
  const update: Record<string, any> = {};
  if (payload.qrString) update.qr_link = payload.qrString;
  if (typeof payload.checkAmount === "number" && Number.isFinite(payload.checkAmount)) {
    // Use trx_id as a generic storage for the gateway-check amount
    update.trx_id = String(Math.trunc(payload.checkAmount));
  }
  if (Object.keys(update).length === 0) return;

  const { error } = await supabase.from("orders").update(update).eq("id", orderId);
  if (error) console.error("[DB] Failed to persist payment meta:", error);
}

/**
 * Resolve possible amounts to check against Pakasir API
 * Priority order:
 * 1. trx_id (stored original amount from create transaction)
 * 2. requestAmount (from client request)
 * 3. total_amount (order total as last resort)
 */
async function resolveCheckAmounts(orderId: string, requestAmount: number | null | undefined) {
  const candidates: number[] = [];
  const push = (val: any, label: string) => {
    const n = Number(val);
    if (Number.isFinite(n) && n > 0) {
      const truncated = Math.trunc(n);
      console.log(`[Pakasir] Amount candidate from ${label}: ${truncated}`);
      candidates.push(truncated);
    }
  };

  // If service role exists, try to get stored amounts from database first
  if (supabaseServiceKey) {
    try {
      const supabase = getAdminClient();
      const { data: order, error } = await supabase
        .from("orders")
        .select("id, total_amount, trx_id")
        .eq("id", orderId)
        .maybeSingle();

      if (error) console.error("[DB] Failed to load order amounts:", error);
      if (order) {
        // trx_id contains the original amount used in transactioncreate - highest priority
        push(order.trx_id, "trx_id (stored original amount)");
        // total_amount is the order total from our system
        push(order.total_amount, "total_amount (order total)");
      }
    } catch (e) {
      console.error("[DB] Failed to resolve amounts:", e);
    }
  }

  // Also try the amount from client request
  push(requestAmount, "requestAmount (from client)");

  // Return unique values
  const uniqueAmounts = Array.from(new Set(candidates));
  console.log(`[Pakasir] Final amount candidates: ${uniqueAmounts.join(", ") || "(none)"}`);
  return uniqueAmounts;
}

/**
 * Check Transaction Status via Pakasir API
 * IMPORTANT: Pakasir requires ALL parameters to match exactly:
 * - project (slug)
 * - api_key
 * - amount (must match the amount used when creating transaction, NOT total_payment)
 * - order_id
 */
async function checkPakasirStatus(amount: number, orderId: string) {
  console.log(
    `[Pakasir] Checking status for order ${orderId}, amount: ${amount}`
  );

  // Build URL with all required parameters including project (slug)
  const params = new URLSearchParams({
    project: PAKASIR_PROJECT!,
    api_key: PAKASIR_APIKEY!,
    amount: String(Math.trunc(amount)), // Ensure integer
    order_id: orderId,
  });

  const url = `https://app.pakasir.com/api/transactiondetail?${params.toString()}`;
  console.log(`[Pakasir] Request URL: ${url.replace(PAKASIR_APIKEY!, '***')}`);

  try {
    const response = await fetch(url);
    const text = await response.text();
    console.log("[Pakasir] Raw response:", text);

    let data: any;
    try {
      data = JSON.parse(text);
    } catch (parseErr) {
      console.error("[Pakasir] Failed to parse response as JSON:", text);
      return { paid: false, error: "Invalid JSON response from Pakasir" };
    }

    console.log("[Pakasir] Check status response:", JSON.stringify(data));

    // Handle "Transaksi tidak ditemukan" - transaction not found
    const msg = String(data?.message ?? "");
    if (msg.toLowerCase().includes("transaksi tidak ditemukan")) {
      console.log("[Pakasir] Transaction not found - may need different amount");
      return { paid: false, status: "not_found", error: "transaction_not_found" };
    }

    // Check if transaction object exists and has completed status
    if (data?.transaction) {
      const txStatus = data.transaction.status;
      console.log(`[Pakasir] Transaction status: ${txStatus}`);
      
      // Status 'completed' means payment successful
      if (txStatus === "completed") {
        return { paid: true, status: "completed", data: data.transaction };
      }

      return {
        paid: false,
        status: txStatus || "pending",
        data: data.transaction,
      };
    }

    // No transaction object in response
    console.log("[Pakasir] No transaction object in response");
    return { paid: false, status: "unknown", raw: data };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("[Pakasir] Check status error:", error);
    return { paid: false, error: errorMessage };
  }
}

/**
 * Update order status in Supabase database (schema-safe)
 */
async function updateOrderStatusPaid(orderId: string) {
  const supabase = getAdminClient();
  console.log(`[DB] Marking order ${orderId} as paid`);
  const { data, error } = await supabase
    .from("orders")
    // NOTE: do NOT write paid_at here because some deployments don't have this column
    .update({ status: "paid" })
    .eq("id", orderId)
    .select("id, status")
    .maybeSingle();

  if (error) {
    console.error("[DB] Failed to update order status:", error);
    return { success: false, error: error.message };
  }
  return { success: true, data };
}

type FulfillEmailItem = { productName: string; content: string; price: number };

async function resolveOrderEmail(order: any) {
  // Prefer guest_email if present
  if (order?.guest_email) return order.guest_email as string;

  const userId = order?.user_id as string | null | undefined;
  if (!userId) return null;

  const supabase = getAdminClient();
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error) {
    console.error("[DB] Failed to resolve user email:", error);
    return null;
  }
  return data.user?.email ?? null;
}

/**
 * Call Medanpedia API directly (without going through functions.invoke)
 */
async function callMedanpediaOrder(service: number, target: string, quantity: number) {
  const API_URL = 'https://api.medanpedia.co.id';
  const API_ID = '19612';
  const API_KEY = 'h8xlfx-xxxv1k-88cm39-a093ku-97hjhb';

  console.log(`[Medanpedia] Creating order - service: ${service}, target: ${target}, qty: ${quantity}`);

  const formData = new FormData();
  formData.append('api_id', API_ID);
  formData.append('api_key', API_KEY);
  formData.append('service', String(service));
  formData.append('target', target);
  formData.append('quantity', String(quantity));

  try {
    const response = await fetch(`${API_URL}/order`, {
      method: 'POST',
      body: formData
    });

    const data = await response.json();
    console.log(`[Medanpedia] Order response:`, JSON.stringify(data));

    return data;
  } catch (error) {
    console.error(`[Medanpedia] Order error:`, error);
    return { status: false, msg: error instanceof Error ? error.message : 'Unknown error' };
  }
}

/**
 * Fulfill Social Boost orders via Medanpedia API
 */
async function fulfillSocialBoostOrder(orderId: string) {
  const supabase = getAdminClient();
  console.log(`[SocialBoost] ============================================`);
  console.log(`[SocialBoost] STARTING FULFILLMENT for payment order: ${orderId}`);
  console.log(`[SocialBoost] ============================================`);

  // Check if there are any social_boost_orders linked to this payment order
  const { data: boostOrders, error: boostErr } = await supabase
    .from("social_boost_orders")
    .select("*")
    .eq("payment_order_id", orderId)
    .eq("status", "pending_payment");

  if (boostErr) {
    console.error("[SocialBoost] Failed to fetch boost orders:", boostErr);
    return { success: false, error: boostErr.message };
  }

  console.log(`[SocialBoost] Query result - found ${boostOrders?.length || 0} pending orders`);

  if (!boostOrders || boostOrders.length === 0) {
    console.log("[SocialBoost] No pending social boost orders found for this payment");
    return { success: true, noBoostOrders: true };
  }

  console.log(`[SocialBoost] Found ${boostOrders.length} boost order(s) to process:`, 
    boostOrders.map(o => ({ id: o.id, service: o.service_id, target: o.target, qty: o.quantity }))
  );

  const results: any[] = [];

  for (const boostOrder of boostOrders) {
    console.log(`[SocialBoost] ----------------------------------------`);
    console.log(`[SocialBoost] Processing order: ${boostOrder.id}`);
    console.log(`[SocialBoost] Service ID: ${boostOrder.service_id}`);
    console.log(`[SocialBoost] Service Name: ${boostOrder.service_name}`);
    console.log(`[SocialBoost] Target: ${boostOrder.target}`);
    console.log(`[SocialBoost] Quantity: ${boostOrder.quantity}`);

    try {
      // Call Medanpedia API directly
      const medanRes = await callMedanpediaOrder(
        boostOrder.service_id,
        boostOrder.target,
        boostOrder.quantity
      );

      console.log("[SocialBoost] Medanpedia API response:", JSON.stringify(medanRes));

      if (medanRes?.status && medanRes?.data?.id) {
        // Success - update with Medanpedia order ID
        const medanOrderId = medanRes.data.id;
        
        const { error: updateErr } = await supabase
          .from("social_boost_orders")
          .update({ 
            order_id: medanOrderId,
            status: "processing",
            updated_at: new Date().toISOString(),
          })
          .eq("id", boostOrder.id);

        if (updateErr) {
          console.error(`[SocialBoost] Failed to update order status:`, updateErr);
        }

        console.log(`[SocialBoost] ✓ SUCCESS - Order ${boostOrder.id} submitted to Medanpedia with ID: ${medanOrderId}`);
        results.push({ id: boostOrder.id, success: true, medanpediaOrderId: medanOrderId });
      } else {
        // API returned error
        const errorMsg = medanRes?.msg || medanRes?.error || "Unknown Medanpedia error";
        console.error(`[SocialBoost] ✗ FAILED - Medanpedia API error: ${errorMsg}`);
        
        await supabase
          .from("social_boost_orders")
          .update({ 
            status: "failed",
            updated_at: new Date().toISOString(),
          })
          .eq("id", boostOrder.id);

        results.push({ id: boostOrder.id, success: false, error: errorMsg });
      }
    } catch (err) {
      console.error(`[SocialBoost] ✗ EXCEPTION processing order ${boostOrder.id}:`, err);
      
      await supabase
        .from("social_boost_orders")
        .update({ 
          status: "failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", boostOrder.id);

      results.push({ id: boostOrder.id, success: false, error: err instanceof Error ? err.message : "Unknown error" });
    }
  }

  console.log(`[SocialBoost] ============================================`);
  console.log(`[SocialBoost] FULFILLMENT COMPLETE - Results:`, JSON.stringify(results));
  console.log(`[SocialBoost] ============================================`);

  return { success: true, results };
}

async function fulfillDigitalOrder(orderId: string) {
  const supabase = getAdminClient();

  const { data: order, error: orderErr } = await supabase
    .from("orders")
    .select("id, status, total_amount, guest_email, user_id")
    .eq("id", orderId)
    .maybeSingle();

  if (orderErr) {
    console.error("[Fulfill] Failed to fetch order:", orderErr);
    return { success: false, error: orderErr.message };
  }
  if (!order) return { success: false, error: "Order not found" };

  // Track if this is a re-fulfillment (stock already assigned, just need email)
  const alreadyPaid = order.status === "paid" || order.status === "completed";

  // FIRST: Check and fulfill any Social Boost orders linked to this payment
  try {
    const boostResult = await fulfillSocialBoostOrder(orderId);
    console.log("[Fulfill] Social Boost result:", JSON.stringify(boostResult));
  } catch (boostErr) {
    console.error("[Fulfill] Social Boost fulfillment error (non-blocking):", boostErr);
  }

  const { data: orderItems, error: itemsErr } = await supabase
    .from("order_items")
    .select(
      "id, price, product_id, product_stock_id, products:product_id (name)"
    )
    .eq("order_id", orderId);

  if (itemsErr) {
    console.error("[Fulfill] Failed to fetch order items:", itemsErr);
    return { success: false, error: itemsErr.message };
  }

  // If no order_items (pure Social Boost order), just mark as paid
  if (!orderItems || orderItems.length === 0) {
    console.log("[Fulfill] No order_items found - this is likely a Social Boost only order");
    
    if (!alreadyPaid) {
      const statusRes = await updateOrderStatusPaid(orderId);
      if (!statusRes.success) {
        return { success: false, error: statusRes.error };
      }
    }
    
    return { success: true, emailSent: false, noDigitalItems: true };
  }

  const itemsForEmail: FulfillEmailItem[] = [];

  for (const item of orderItems || []) {
    const prod: any = (item as any)?.products;
    const productName = Array.isArray(prod)
      ? prod?.[0]?.name || "Unknown Product"
      : prod?.name || "Unknown Product";
    const price = Number(item?.price ?? 0);

    // If already linked, just pull content (for re-fulfillment or already assigned)
    if (item.product_stock_id) {
      const { data: stock, error: stockErr } = await supabase
        .from("product_stocks")
        .select("content")
        .eq("id", item.product_stock_id)
        .maybeSingle();

      if (stockErr) {
        console.error("[Fulfill] Failed to fetch existing stock:", stockErr);
      }

      console.log(`[Fulfill] Existing stock for item ${item.id}:`, stock?.content ? "HAS CONTENT" : "NO CONTENT");

      itemsForEmail.push({
        productName,
        price,
        content: stock?.content || "Data akun tidak tersedia",
      });
      continue;
    }

    // Skip stock assignment if already paid (we're just re-sending email)
    if (alreadyPaid) {
      console.log(`[Fulfill] Order already paid, skipping stock assignment for item ${item.id}`);
      itemsForEmail.push({
        productName,
        price,
        content: "Data akun tidak tersedia",
      });
      continue;
    }

    // Reserve a stock item (best-effort with simple retry to reduce race)
    let reserved: { id: string; content: string | null } | null = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: candidate, error: candErr } = await supabase
        .from("product_stocks")
        .select("id, content")
        .eq("product_id", item.product_id)
        .eq("is_sold", false)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (candErr) {
        console.error("[Fulfill] Failed to find stock:", candErr);
        break;
      }

      if (!candidate?.id) break;

      const { data: updatedStock, error: updErr } = await supabase
        .from("product_stocks")
        .update({
          is_sold: true,
          sold_at: new Date().toISOString(),
          order_id: orderId,
        })
        .eq("id", candidate.id)
        .eq("is_sold", false)
        .select("id, content")
        .maybeSingle();

      if (updErr) {
        console.error("[Fulfill] Failed to reserve stock (update):", updErr);
        continue;
      }

      if (updatedStock?.id) {
        reserved = updatedStock as any;
        break;
      }
    }

    if (!reserved?.id) {
      console.error(
        `[Fulfill] Out of stock or failed to reserve for product ${item.product_id}`
      );
      itemsForEmail.push({
        productName,
        price,
        content: "Data akun tidak tersedia",
      });
      continue;
    }

    const { error: linkErr } = await supabase
      .from("order_items")
      .update({ product_stock_id: reserved.id })
      .eq("id", item.id);

    if (linkErr) {
      console.error("[Fulfill] Failed linking stock to order item:", linkErr);
    }

    console.log(`[Fulfill] Reserved stock for item ${item.id}:`, reserved.content ? "HAS CONTENT" : "NO CONTENT");

    itemsForEmail.push({
      productName,
      price,
      content: reserved.content || "Data akun tidak tersedia",
    });
  }

  // Mark order paid only if not already paid
  if (!alreadyPaid) {
    const statusRes = await updateOrderStatusPaid(orderId);
    if (!statusRes.success) {
      return { success: false, error: statusRes.error };
    }
  }

  console.log("[Fulfill] Items for email:", JSON.stringify(itemsForEmail));

  const email = await resolveOrderEmail(order);
  if (!email) {
    console.error("[Fulfill] Could not resolve email for order", orderId);
    return { success: true, emailSent: false, itemsForEmail };
  }

  // Send stock email (reuse existing function)
  const { data: emailRes, error: emailErr } = await supabase.functions.invoke(
    "send-stock-email",
    {
      body: {
        email,
        orderId,
        items: itemsForEmail,
        totalAmount: Number(order.total_amount ?? 0),
      },
    }
  );

  if (emailErr) {
    const ctx: any = (emailErr as any)?.context;
    const status = ctx?.status;
    const body = ctx?.body;
    console.error("[Fulfill] Failed invoking send-stock-email:", {
      message: (emailErr as any)?.message,
      name: (emailErr as any)?.name,
      status,
      body,
    });
    return {
      success: true,
      emailSent: false,
      itemsForEmail,
      emailError: { message: (emailErr as any)?.message, status, body },
    };
  }

  console.log("[Fulfill] Email sent:", emailRes);
  return { success: true, emailSent: true, itemsForEmail };
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Validate Pakasir credentials
    if (!PAKASIR_PROJECT || !PAKASIR_APIKEY) {
      console.error("[Pakasir] Missing credentials");
      return new Response(
        JSON.stringify({
          success: false,
          error: "Pakasir credentials not configured",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { action, amount, order_id } = await req.json();
    console.log(`[Pakasir] Action: ${action}, OrderID: ${order_id}, Amount: ${amount}`);

    // CREATE: Generate new QRIS payment
    if (action === "create") {
      if (!amount || !order_id) {
        return new Response(
          JSON.stringify({ success: false, error: "Missing amount or order_id" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      const result = await createPakasirQR(amount, order_id);

      // Best-effort: persist QR + the ORIGINAL amount used when creating the transaction
      // IMPORTANT: Pakasir transactiondetail API requires the ORIGINAL amount, NOT total_payment
      // The amount parameter in transactiondetail must match what was sent in transactioncreate
      if (result?.success) {
        // Store the original amount (before fees) - this is what Pakasir needs for lookup
        const checkAmount = Number(amount);
        console.log(`[Pakasir] Storing checkAmount: ${checkAmount} (original amount, not total_payment)`);
        await tryUpdateOrderPaymentMeta(order_id, { qrString: result?.qrString, checkAmount });
      }

      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // CHECK: Verify payment status
    if (action === "check") {
      if (!order_id) {
        return new Response(
          JSON.stringify({ success: false, error: "Missing order_id" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      const amountsToTry = await resolveCheckAmounts(order_id, amount);
      console.log(`[Pakasir] Amount candidates for check: ${amountsToTry.join(",") || "(none)"}`);

      let result: any = null;
      for (const a of amountsToTry) {
        const r = await checkPakasirStatus(a, order_id);
        // If API gives explicit not-found, continue trying next amount
        if ((r as any)?.error) {
          result = r;
          continue;
        }
        result = r;
        break;
      }

      if (!result) result = { paid: false, status: "pending" };

      // If payment is completed, fulfill order server-side (assign stock + mark paid + send email)
      if (result.paid && result.status === "completed") {
        try {
          const fulfillRes = await fulfillDigitalOrder(order_id);
          console.log("[Fulfill] Result:", JSON.stringify(fulfillRes));
        } catch (e) {
          console.error("[Fulfill] Fatal error:", e);
        }
      }

      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Invalid action
    return new Response(
      JSON.stringify({ success: false, error: "Invalid action" }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("[Pakasir] Server error:", error);
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
