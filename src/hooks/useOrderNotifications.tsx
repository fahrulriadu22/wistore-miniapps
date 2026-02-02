import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { isAdmin } from '@/lib/auth';

export interface OrderNotification {
    id: string;
    orderId: string;
    amount: number;
    status: string;
    timestamp: Date;
    isRead: boolean;
    type: 'new_order' | 'payment_success' | 'order_cancelled';
}

const NOTIFICATION_STORAGE_KEY = 'wistore_notifications';
const MAX_NOTIFICATIONS = 50;

// Play notification sound
const playNotificationSound = () => {
    try {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
        oscillator.frequency.setValueAtTime(1000, audioContext.currentTime + 0.1);
        oscillator.frequency.setValueAtTime(800, audioContext.currentTime + 0.2);

        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.3);
    } catch (e) {
        console.log('Audio not supported');
    }
};

export function useOrderNotifications() {
    const [notifications, setNotifications] = useState<OrderNotification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isConnected, setIsConnected] = useState(false);
    const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

    // Load notifications from storage
    useEffect(() => {
        const stored = localStorage.getItem(NOTIFICATION_STORAGE_KEY);
        if (stored) {
            try {
                const parsed = JSON.parse(stored).map((n: any) => ({
                    ...n,
                    timestamp: new Date(n.timestamp)
                }));
                setNotifications(parsed);
                setUnreadCount(parsed.filter((n: OrderNotification) => !n.isRead).length);
            } catch (e) {
                console.error('Failed to parse notifications:', e);
            }
        }
    }, []);

    // Save notifications to storage
    useEffect(() => {
        if (notifications.length > 0) {
            localStorage.setItem(NOTIFICATION_STORAGE_KEY, JSON.stringify(notifications.slice(0, MAX_NOTIFICATIONS)));
        }
    }, [notifications]);

    // Add new notification
    const addNotification = useCallback((notification: Omit<OrderNotification, 'id' | 'timestamp' | 'isRead'>) => {
        const newNotification: OrderNotification = {
            ...notification,
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            timestamp: new Date(),
            isRead: false
        };

        setNotifications(prev => [newNotification, ...prev].slice(0, MAX_NOTIFICATIONS));
        setUnreadCount(prev => prev + 1);
        playNotificationSound();

        // Show browser notification if permitted
        if (Notification.permission === 'granted') {
            const title = notification.type === 'payment_success'
                ? '💰 Pembayaran Berhasil!'
                : notification.type === 'new_order'
                    ? '🛒 Pesanan Baru!'
                    : '❌ Pesanan Dibatalkan';

            const body = `Order #${notification.orderId.slice(0, 8).toUpperCase()} - Rp ${notification.amount.toLocaleString('id-ID')}`;

            new Notification(title, { body, icon: '/logo.jpeg' });
        }
    }, []);

    // Mark notification as read
    const markAsRead = useCallback((id: string) => {
        setNotifications(prev =>
            prev.map(n => n.id === id ? { ...n, isRead: true } : n)
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
    }, []);

    // Mark all as read
    const markAllAsRead = useCallback(() => {
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
        setUnreadCount(0);
    }, []);

    // Clear all notifications
    const clearAll = useCallback(() => {
        setNotifications([]);
        setUnreadCount(0);
        localStorage.removeItem(NOTIFICATION_STORAGE_KEY);
    }, []);

    // Request notification permission
    const requestPermission = useCallback(async () => {
        if ('Notification' in window && Notification.permission === 'default') {
            await Notification.requestPermission();
        }
    }, []);

    // Setup realtime subscription
    useEffect(() => {
        if (!isAdmin()) {
            console.log('[Notifications] Not admin, skipping subscription');
            return;
        }

        // Request permission on mount
        requestPermission();

        console.log('[Notifications] Setting up realtime subscription...');

        // Subscribe to orders table changes
        const channel = supabase
            .channel('orders-realtime-notifications')
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'orders'
                },
                (payload) => {
                    console.log('[Notifications] New order received:', payload);
                    const order = payload.new as any;
                    addNotification({
                        orderId: order.id,
                        amount: order.total_amount,
                        status: order.status,
                        type: 'new_order'
                    });
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'orders'
                },
                (payload) => {
                    console.log('[Notifications] Order updated:', payload);
                    const order = payload.new as any;
                    const oldOrder = payload.old as any;

                    // Only notify on status changes
                    if (oldOrder?.status !== order.status) {
                        console.log('[Notifications] Status changed from', oldOrder?.status, 'to', order.status);

                        if (order.status === 'paid' || order.status === 'completed' || order.status === 'success') {
                            addNotification({
                                orderId: order.id,
                                amount: order.total_amount,
                                status: order.status,
                                type: 'payment_success'
                            });
                        } else if (order.status === 'cancelled' || order.status === 'canceled' || order.status === 'expired' || order.status === 'failed') {
                            addNotification({
                                orderId: order.id,
                                amount: order.total_amount,
                                status: order.status,
                                type: 'order_cancelled'
                            });
                        }
                    }
                }
            )
            .subscribe((status, err) => {
                console.log('[Notifications] Subscription status:', status, err || '');
                setIsConnected(status === 'SUBSCRIBED');

                if (status === 'CHANNEL_ERROR') {
                    console.error('[Notifications] Channel error, will retry...');
                }
            });

        channelRef.current = channel;

        return () => {
            console.log('[Notifications] Cleaning up subscription');
            if (channelRef.current) {
                supabase.removeChannel(channelRef.current);
            }
        };
    }, [addNotification, requestPermission]);

    return {
        notifications,
        unreadCount,
        isConnected,
        markAsRead,
        markAllAsRead,
        clearAll,
        requestPermission
    };
}
