import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const API_URL = 'https://api.medanpedia.co.id';
const API_ID = '19612';
const API_KEY = 'h8xlfx-xxxv1k-88cm39-a093ku-97hjhb';

// 🔥 DEFAULT SETTINGS
const DEFAULT_FEE_PERCENTAGE = 20;
const DEFAULT_MIN_TRANSACTION = 5000;

// 🔥 GET BEST SELLER SERVICES FROM DATABASE
async function getBestSellerServicesFromDB() {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!supabaseUrl || !supabaseKey) {
      console.log('Supabase credentials not found, using fallback');
      return getFallbackServices();
    }
    
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    // Ambil price rules dari database
    const { data: priceRules, error } = await supabase
      .from('social_boost_price_rules')
      .select('*')
      .eq('is_active', true)
      .order('service_id', { ascending: true })
      .order('package_quantity', { ascending: true });
    
    if (error) {
      console.error('Database error:', error);
      return getFallbackServices();
    }
    
    if (!priceRules || priceRules.length === 0) {
      console.log('No price rules found in database, using fallback');
      return getFallbackServices();
    }
    
    // Group by service
    const servicesMap = new Map();
    
    priceRules.forEach((rule: any) => {
      if (!servicesMap.has(rule.service_id)) {
        servicesMap.set(rule.service_id, {
          originalId: rule.service_id,
          name: rule.service_name,
          packageOptions: [],
          min: 100,
          max: rule.service_name.includes('Instagram') ? 
            (rule.service_name.includes('Follower') ? 10000 : 5000) :
            (rule.service_name.includes('Follower') ? 5000 : 10000),
          refill: rule.service_name.includes('Follower') ? 1 : 0,
          average_time: rule.service_name.includes('Instagram') ? 
            (rule.service_name.includes('Follower') ? '30-60 menit' : '15-30 menit') :
            (rule.service_name.includes('Follower') ? '1-2 jam' : '30-60 menit'),
          description: rule.service_name.includes('Instagram') ? 
            'Followers/Likes aktif Indonesia, kualitas terjamin' :
            'Followers/Likes TikTok aktif, slow & safe delivery',
          category: rule.service_name.includes('Instagram') ? 
            (rule.service_name.includes('Follower') ? 'Instagram Followers' : 'Instagram Likes') :
            (rule.service_name.includes('Follower') ? 'TikTok Followers' : 'TikTok Likes')
        });
      }
      
      const service = servicesMap.get(rule.service_id);
      service.packageOptions.push({
        label: rule.package_label,
        quantity: rule.package_quantity,
        pricePerUnit: rule.price_per_unit,
        custom: rule.package_quantity === 0,
        is_popular: rule.package_quantity === 500 // Paket 500 selalu popular
      });
    });
    
    return Array.from(servicesMap.values());
    
  } catch (error) {
    console.error('Error fetching from database:', error);
    return getFallbackServices();
  }
}

// 🔥 FALLBACK SERVICES (jika database error)
function getFallbackServices() {
  return [
    {
      originalId: 123,
      name: "Instagram Followers Aktif Indonesia",
      packageOptions: [
        { label: "200 Followers", quantity: 200, pricePerUnit: 180, custom: false, is_popular: false },
        { label: "500 Followers", quantity: 500, pricePerUnit: 165, custom: false, is_popular: true },
        { label: "1000 Followers", quantity: 1000, pricePerUnit: 150, custom: false, is_popular: false },
        { label: "Custom (Min 100)", quantity: 0, pricePerUnit: 180, custom: true, is_popular: false }
      ],
      min: 100,
      max: 10000,
      refill: 1,
      average_time: "30-60 menit",
      description: "Followers aktif Indonesia, no drop, garansi 30 hari",
      category: "Instagram Followers"
    },
    {
      originalId: 456,
      name: "Instagram Likes Real Indonesia",
      packageOptions: [
        { label: "200 Likes", quantity: 200, pricePerUnit: 90, custom: false, is_popular: false },
        { label: "500 Likes", quantity: 500, pricePerUnit: 85, custom: false, is_popular: true },
        { label: "1000 Likes", quantity: 1000, pricePerUnit: 80, custom: false, is_popular: false },
        { label: "Custom (Min 100)", quantity: 0, pricePerUnit: 90, custom: true, is_popular: false }
      ],
      min: 100,
      max: 5000,
      refill: 0,
      average_time: "15-30 menit",
      description: "Likes dari akun real Indonesia, instant delivery",
      category: "Instagram Likes"
    },
    {
      originalId: 789,
      name: "TikTok Followers Aktif Indonesia",
      packageOptions: [
        { label: "200 Followers", quantity: 200, pricePerUnit: 200, custom: false, is_popular: false },
        { label: "500 Followers", quantity: 500, pricePerUnit: 190, custom: false, is_popular: true },
        { label: "1000 Followers", quantity: 1000, pricePerUnit: 180, custom: false, is_popular: false },
        { label: "Custom (Min 100)", quantity: 0, pricePerUnit: 200, custom: true, is_popular: false }
      ],
      min: 100,
      max: 5000,
      refill: 1,
      average_time: "1-2 jam",
      description: "Followers TikTok aktif, slow & safe delivery",
      category: "TikTok Followers"
    }
  ];
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { action } = body;

    // 🔥 ACTION 1: GET BEST SELLER SERVICES (FROM DATABASE)
    if (action === 'best_seller_services') {
      try {
        const bestSellerServices = await getBestSellerServicesFromDB();
        
        // Format untuk frontend
        const formattedServices = bestSellerServices.map(service => {
          // Hitung harga per 1000 untuk display
          const displayPricePer1000 = service.packageOptions
            .filter((p: any) => !p.custom && p.quantity > 0)
            .reduce((min: any, p: any) => 
              p.pricePerUnit < min.pricePerUnit ? p : min, 
              { pricePerUnit: Infinity }
            ).pricePerUnit * 1000;
          
          return {
            id: service.originalId,
            name: service.name,
            type: "default",
            category: service.category,
            price: displayPricePer1000,
            min: service.min,
            max: service.max,
            refill: service.refill,
            average_time: service.average_time,
            description: service.description,
            is_best_seller: true,
            package_options: service.packageOptions
          };
        });
        
        return new Response(
          JSON.stringify({ 
            status: true, 
            data: formattedServices,
            message: `Berhasil mengambil ${formattedServices.length} layanan best seller`,
            fee_percentage: DEFAULT_FEE_PERCENTAGE,
            min_transaction: DEFAULT_MIN_TRANSACTION
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
        
      } catch (error) {
        console.error('Error in best_seller_services:', error);
        return new Response(
          JSON.stringify({ 
            status: false, 
            msg: 'Gagal memuat layanan best seller',
            data: [] 
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // 🔥 ACTION 2: CALCULATE PRICE WITH PACKAGE
    if (action === 'calculate_price') {
      const { service_id, quantity, selected_package } = body;
      
      if (!service_id || !quantity) {
        return new Response(
          JSON.stringify({ 
            status: false, 
            msg: 'Service ID dan quantity diperlukan'
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      const bestSellerServices = await getBestSellerServicesFromDB();
      const service = bestSellerServices.find((s: any) => s.originalId === service_id);
      
      if (!service) {
        return new Response(
          JSON.stringify({ 
            status: false, 
            msg: 'Service tidak ditemukan'
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Tentukan harga per unit berdasarkan paket
      let pricePerUnit = service.packageOptions[0].pricePerUnit;
      
      if (selected_package) {
        const selectedPackage = service.packageOptions.find((p: any) => p.label === selected_package);
        if (selectedPackage?.pricePerUnit) {
          pricePerUnit = selectedPackage.pricePerUnit;
        }
      }
      
      // Hitung harga
      const qty = parseInt(quantity);
      const basePrice = pricePerUnit * qty;
      const feeAmount = basePrice * (DEFAULT_FEE_PERCENTAGE / 100);
      const totalPrice = basePrice + feeAmount;
      
      // Cek minimum transaction
      const meetsMinimum = totalPrice >= DEFAULT_MIN_TRANSACTION;
      const requiredForMinimum = meetsMinimum ? 0 : Math.ceil((DEFAULT_MIN_TRANSACTION - totalPrice) / pricePerUnit);
      
      return new Response(
        JSON.stringify({
          status: true,
          data: {
            base_price: Math.ceil(basePrice),
            fee_percentage: DEFAULT_FEE_PERCENTAGE,
            fee_amount: Math.ceil(feeAmount),
            total_price: Math.ceil(totalPrice),
            meets_minimum_transaction: meetsMinimum,
            required_additional_quantity: requiredForMinimum,
            min_transaction_amount: DEFAULT_MIN_TRANSACTION,
            currency: 'IDR',
            price_per_unit: pricePerUnit,
            package_options: service.packageOptions,
            service_name: service.name
          }
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 🔥 ACTION 3: ORDER WITH PACKAGE VALIDATION
    if (action === 'order_validated') {
      const { service, target, quantity, selected_package } = body;
      
      if (!service || !target || !quantity) {
        return new Response(
          JSON.stringify({ 
            status: false, 
            msg: 'Parameter tidak lengkap',
            code: 'MISSING_PARAMS'
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Validasi paket jika dipilih
      const bestSellerServices = await getBestSellerServicesFromDB();
      const matchedService = bestSellerServices.find((s: any) => 
        s.originalId === service || s.name.toLowerCase().includes(service.toString().toLowerCase())
      );
      
      if (matchedService && selected_package) {
        const selectedPackage = matchedService.packageOptions.find((p: any) => p.label === selected_package);
        
        // Validasi paket tetap
        if (selectedPackage && !selectedPackage.custom) {
          if (parseInt(quantity) !== selectedPackage.quantity) {
            return new Response(
              JSON.stringify({ 
                status: false, 
                msg: `Untuk paket "${selected_package}", quantity harus tepat ${selectedPackage.quantity}`,
                code: 'INVALID_QUANTITY',
                required_quantity: selectedPackage.quantity
              }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        }
        
        // Validasi min/max
        if (parseInt(quantity) < matchedService.min) {
          return new Response(
            JSON.stringify({ 
              status: false, 
              msg: `Minimum order untuk layanan ini adalah ${matchedService.min}`,
              code: 'MIN_QUANTITY',
              min_quantity: matchedService.min
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        if (parseInt(quantity) > matchedService.max) {
          return new Response(
            JSON.stringify({ 
              status: false, 
              msg: `Maksimum order untuk layanan ini adalah ${matchedService.max}`,
              code: 'MAX_QUANTITY',
              max_quantity: matchedService.max
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }
      
      // Lanjutkan order ke Medanpedia API
      const formData = new FormData();
      formData.append('api_id', API_ID);
      formData.append('api_key', API_KEY);
      formData.append('service', String(service));
      formData.append('target', target);
      formData.append('quantity', String(quantity));
      
      const response = await fetch(`${API_URL}/order`, {
        method: 'POST',
        body: formData
      });
      
      const data = await response.json();
      
      // Tambahkan price breakdown jika sukses
      if (data.status && matchedService) {
        let pricePerUnit = matchedService.packageOptions[0].pricePerUnit;
        
        if (selected_package) {
          const selectedPackage = matchedService.packageOptions.find((p: any) => p.label === selected_package);
          if (selectedPackage?.pricePerUnit) {
            pricePerUnit = selectedPackage.pricePerUnit;
          }
        }
        
        const basePrice = pricePerUnit * parseInt(quantity);
        const feeAmount = basePrice * (DEFAULT_FEE_PERCENTAGE / 100);
        const totalPrice = basePrice + feeAmount;
        
        data.price_breakdown = {
          base_price: Math.ceil(basePrice),
          fee_percentage: DEFAULT_FEE_PERCENTAGE,
          fee_amount: Math.ceil(feeAmount),
          total_price: Math.ceil(totalPrice),
          currency: 'IDR'
        };
      }
      
      return new Response(
        JSON.stringify(data),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 🎯 LEGACY ACTIONS (untuk kompatibilitas)
    if (action === 'services') {
      const formData = new FormData();
      formData.append('api_id', API_ID);
      formData.append('api_key', API_KEY);
      
      const response = await fetch(`${API_URL}/services`, {
        method: 'POST',
        body: formData
      });
      
      const data = await response.json();
      
      if (!data.status) {
        return new Response(
          JSON.stringify({ status: false, msg: data.msg || 'API Error' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      const filteredServices = (data.data || []).filter((service: any) => {
        const category = service.category?.toLowerCase() || '';
        return category.includes('instagram') || category.includes('tiktok');
      });
      
      return new Response(
        JSON.stringify({ status: true, data: filteredServices }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'order') {
      const { service, target, quantity } = body;
      
      if (!service || !target || !quantity) {
        return new Response(
          JSON.stringify({ status: false, msg: 'Parameter tidak lengkap' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      const formData = new FormData();
      formData.append('api_id', API_ID);
      formData.append('api_key', API_KEY);
      formData.append('service', String(service));
      formData.append('target', target);
      formData.append('quantity', String(quantity));
      
      const response = await fetch(`${API_URL}/order`, {
        method: 'POST',
        body: formData
      });
      
      const data = await response.json();
      
      return new Response(
        JSON.stringify(data),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'balance') {
      const formData = new FormData();
      formData.append('api_id', API_ID);
      formData.append('api_key', API_KEY);
      
      const response = await fetch(`${API_URL}/balance`, {
        method: 'POST',
        body: formData
      });
      
      const data = await response.json();
      
      return new Response(
        JSON.stringify(data),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'status') {
      const { order_id } = body;
      
      if (!order_id) {
        return new Response(
          JSON.stringify({ status: false, msg: 'Order ID tidak ditemukan' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      const formData = new FormData();
      formData.append('api_id', API_ID);
      formData.append('api_key', API_KEY);
      formData.append('id', String(order_id));
      
      const response = await fetch(`${API_URL}/status`, {
        method: 'POST',
        body: formData
      });
      
      const data = await response.json();
      
      return new Response(
        JSON.stringify(data),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ status: false, msg: 'Invalid action' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Medanpedia API error:', error);
    return new Response(
      JSON.stringify({ 
        status: false, 
        msg: error instanceof Error ? error.message : 'Unknown error',
        code: 'SERVER_ERROR'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});