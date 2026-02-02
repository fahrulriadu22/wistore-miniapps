import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    const startTime = Date.now();

    try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!; // Lebih aman untuk query sederhana
        const supabase = createClient(supabaseUrl, supabaseKey);

        // Query sederhana untuk keep database active
        const { data, error } = await supabase
            .from('products')
            .select('id')
            .limit(1);

        const duration = Date.now() - startTime;

        if (error) {
            console.error('Keep alive query failed:', error);
            return new Response(
                JSON.stringify({
                    status: 'error',
                    timestamp: new Date().toISOString(),
                    duration: `${duration}ms`,
                    message: error.message
                }),
                {
                    status: 500,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
                }
            );
        }

        console.log(`Keep alive successful in ${duration}ms`);
        return new Response(
            JSON.stringify({
                status: 'active',
                timestamp: new Date().toISOString(),
                duration: `${duration}ms`,
                records: data?.length || 0
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );

    } catch (error) {
        const duration = Date.now() - startTime;
        console.error('Keep alive error:', error);
        return new Response(
            JSON.stringify({
                status: 'error',
                timestamp: new Date().toISOString(),
                duration: `${duration}ms`,
                message: error instanceof Error ? error.message : 'Unknown error'
            }),
            {
                status: 500,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            }
        );
    }
});
