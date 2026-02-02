// supabase/functions/admin-services/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Create Supabase admin client (bypass RLS)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const url = new URL(req.url);
    const pathname = url.pathname;
    const method = req.method;

    console.log(`[${method}] ${pathname}`);

    // GET: Fetch all services
    if (method === 'GET' && pathname.endsWith('/admin-services')) {
      const { data: products, error: productsError } = await supabaseAdmin
        .from('products')
        .select('*')
        .not('service_type', 'is', null)
        .order('created_at', { ascending: false });

      if (productsError) throw productsError;

      const services = await Promise.all(
        products.map(async (product) => {
          const { data: priceRules } = await supabaseAdmin
            .from('social_boost_price_rules')
            .select('*')
            .eq('product_uuid', product.id)
            .order('package_quantity', { ascending: true });

          return {
            id: product.id,
            product_uuid: product.id,
            service_name: product.name,
            description: product.description || '',
            platform: product.name.toLowerCase().includes('tiktok') ? 'tiktok' : 'instagram',
            service_type: product.service_type || 'followers',
            base_price: product.price || 0,
            min_order: product.min_order || 100,
            max_order: product.max_order || 1000,
            refill_days: product.refill_days || 0,
            speed: product.speed || 'normal',
            quality: product.quality || 'bot-hq',
            country: product.country || 'Indonesia',
            is_best_seller: product.is_best_seller || false,
            is_active: product.is_active !== false,
            custom_pricing_enabled: product.custom_pricing_enabled !== false,
            multiplier_options: (priceRules || []).map(rule => ({
              quantity: rule.package_quantity,
              price: rule.price_per_unit,
              is_popular: rule.package_quantity === 1000
            })),
            created_at: product.created_at
          };
        })
      );

      return new Response(
        JSON.stringify(services),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200 
        }
      );
    }

    // POST: Create/Update service
    if (method === 'POST' && pathname.endsWith('/admin-services')) {
      const body = await req.json();
      console.log('Request body:', body);

      const {
        service_name, description = '', base_price, 
        min_order = 100, max_order = 1000,
        service_type = 'followers', refill_days = 0,
        speed = 'normal', quality = 'bot-hq', country = 'Indonesia',
        is_best_seller = false, is_active = true, custom_pricing_enabled = true,
        multiplier_options, editingService, product_uuid
      } = body;

      // Validasi
      if (!service_name) {
        throw new Error('service_name is required');
      }
      if (!base_price || base_price <= 0) {
        throw new Error('base_price must be positive');
      }
      if (!multiplier_options || multiplier_options.length === 0) {
        throw new Error('At least one multiplier option is required');
      }

      let productId = product_uuid;
      const serviceId = Math.floor(Math.random() * 900000) + 100000;

      // TRANSACTION: Start
      if (editingService) {
        // Update product
        const { error: updateError } = await supabaseAdmin
          .from('products')
          .update({
            name: service_name,
            description,
            price: base_price,
            min_order,
            max_order,
            service_type,
            refill_days,
            speed,
            quality,
            country,
            is_best_seller,
            is_active,
            custom_pricing_enabled,
            updated_at: new Date().toISOString()
          })
          .eq('id', editingService);

        if (updateError) throw updateError;

        productId = editingService;

        // Delete old price rules
        const { error: deleteError } = await supabaseAdmin
          .from('social_boost_price_rules')
          .delete()
          .eq('product_uuid', editingService);

        if (deleteError) throw deleteError;
      } else {
        // Insert new product
        productId = `service_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        
        const { error: insertError } = await supabaseAdmin
          .from('products')
          .insert({
            id: productId,
            name: service_name,
            description,
            price: base_price,
            min_order,
            max_order,
            service_type,
            refill_days,
            speed,
            quality,
            country,
            is_best_seller,
            is_active,
            custom_pricing_enabled,
            category_id: '66666666-6666-6666-6666-666666666666',
            stock: 0,
            created_at: new Date().toISOString()
          });

        if (insertError) throw insertError;
      }

      // Insert price rules
      const priceRulesData = multiplier_options.map((option: any) => ({
        service_id: serviceId,
        service_name,
        package_label: `${option.quantity} ${service_type}`,
        package_quantity: option.quantity,
        price_per_unit: option.price,
        is_active,
        product_uuid: productId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }));

      const { error: rulesError } = await supabaseAdmin
        .from('social_boost_price_rules')
        .insert(priceRulesData);

      if (rulesError) throw rulesError;

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: editingService ? 'Service updated' : 'Service created',
          productId 
        }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200 
        }
      );
    }

    // DELETE: Remove service
    if (method === 'DELETE' && pathname.endsWith('/admin-services')) {
      const { searchParams } = new URL(req.url);
      const product_uuid = searchParams.get('product_uuid');

      if (!product_uuid) {
        throw new Error('product_uuid parameter is required');
      }

      // Delete price rules first
      const { error: rulesError } = await supabaseAdmin
        .from('social_boost_price_rules')
        .delete()
        .eq('product_uuid', product_uuid);

      if (rulesError) throw rulesError;

      // Delete product
      const { error: productError } = await supabaseAdmin
        .from('products')
        .delete()
        .eq('id', product_uuid);

      if (productError) throw productError;

      return new Response(
        JSON.stringify({ success: true, message: 'Service deleted' }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200 
        }
      );
    }

    // If no route matches
    return new Response(
      JSON.stringify({ error: 'Route not found' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 404 
      }
    );

  } catch (error: any) {
    console.error('Function error:', error);
    
    return new Response(
      JSON.stringify({ 
        error: error.message,
        success: false 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});