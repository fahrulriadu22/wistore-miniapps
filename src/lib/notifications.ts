import { supabase } from "@/integrations/supabase/client";

interface NotificationData {
  order_id: string;
  user_id: string;
  total_amount: number;
  service_name: string;
  quantity: number;
  status: string;
}

// Untuk development lokal, kita simpan notifikasi ke database saja
export async function sendOrderNotification(orderData: NotificationData) {
  try {
    console.log('📢 Sending notification for order:', orderData.order_id);
    
    // 1. Save to database
    const { error: notifError } = await supabase
      .from('notifications' as any)
      .insert({
        user_id: orderData.user_id,
        title: 'Pesanan Diproses',
        message: `Pesanan ${orderData.service_name} (${orderData.quantity} unit) sedang diproses. Order ID: ${orderData.order_id}`,
        type: 'order',
        metadata: {
          order_id: orderData.order_id,
          total_amount: orderData.total_amount,
          service_name: orderData.service_name,
          quantity: orderData.quantity,
          status: orderData.status
        },
        is_read: false
      });
    
    if (notifError) {
      console.error('Error saving notification:', notifError);
    }
    
    // 2. Save terms acceptance
    const { error: termsError } = await supabase
      .from('order_terms_acceptance' as any)
      .insert({
        order_id: orderData.order_id,
        user_id: orderData.user_id,
        accepted_at: new Date().toISOString()
      });
    
    if (termsError) {
      console.error('Error saving terms acceptance:', termsError);
    }
    
    // 3. Web notification (browser)
    if ("Notification" in window) {
      if (Notification.permission === "granted") {
        new Notification('🎉 Pesanan Berhasil!', {
          body: `Pesanan ${orderData.service_name} telah dibuat. Total: Rp ${orderData.total_amount.toLocaleString('id-ID')}`,
          icon: '/logo.jpeg'
        });
      } else if (Notification.permission === "default") {
        Notification.requestPermission().then(permission => {
          if (permission === "granted") {
            new Notification('🎉 Pesanan Berhasil!', {
              body: `Pesanan ${orderData.service_name} telah dibuat`,
              icon: '/logo.jpeg'
            });
          }
        });
      }
    }
    
    // 4. Console log untuk debugging
    console.log('✅ Notification sent:', {
      order_id: orderData.order_id,
      service: orderData.service_name,
      amount: orderData.total_amount,
      timestamp: new Date().toISOString()
    });
    
    return { success: true };
  } catch (error) {
    console.error('❌ Notification error:', error);
    return { success: false, error };
  }
}

// Get user notifications
export async function getUserNotifications(userId: string) {
  try {
    const { data, error } = await supabase
      .from('notifications' as any)
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);
    
    if (error) throw error;
    return { success: true, data };
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return { success: false, error, data: [] };
  }
}

// Mark notification as read
export async function markNotificationAsRead(notificationId: string) {
  try {
    const { error } = await supabase
      .from('notifications' as any)
      .update({ 
        is_read: true, 
        read_at: new Date().toISOString() 
      })
      .eq('id', notificationId);
    
    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error('Error marking notification as read:', error);
    return { success: false, error };
  }
}