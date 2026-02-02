import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
    Bell,
    BellRing,
    Check,
    CheckCheck,
    Trash2,
    X,
    ShoppingCart,
    CreditCard,
    XCircle,
    Wifi,
    WifiOff
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useOrderNotifications, OrderNotification } from '@/hooks/useOrderNotifications';

export function NotificationPanel() {
    const navigate = useNavigate();
    const [isOpen, setIsOpen] = useState(false);
    const {
        notifications,
        unreadCount,
        isConnected,
        markAsRead,
        markAllAsRead,
        clearAll
    } = useOrderNotifications();

    const formatPrice = (price: number) =>
        new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);

    const formatTime = (date: Date) => {
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return 'Baru saja';
        if (minutes < 60) return `${minutes} menit lalu`;
        if (hours < 24) return `${hours} jam lalu`;
        return `${days} hari lalu`;
    };

    const getNotificationConfig = (type: OrderNotification['type']) => {
        switch (type) {
            case 'new_order':
                return {
                    icon: ShoppingCart,
                    color: 'text-blue-500',
                    bg: 'bg-blue-500/10',
                    title: 'Pesanan Baru'
                };
            case 'payment_success':
                return {
                    icon: CreditCard,
                    color: 'text-emerald-500',
                    bg: 'bg-emerald-500/10',
                    title: 'Pembayaran Berhasil'
                };
            case 'order_cancelled':
                return {
                    icon: XCircle,
                    color: 'text-red-500',
                    bg: 'bg-red-500/10',
                    title: 'Pesanan Dibatalkan'
                };
        }
    };

    const handleNotificationClick = (notification: OrderNotification) => {
        markAsRead(notification.id);
        setIsOpen(false);
        navigate(`/order/${notification.orderId}`);
    };

    return (
        <div className="relative">
            {/* Trigger Button */}
            <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsOpen(!isOpen)}
                className="relative"
            >
                <AnimatePresence mode="wait">
                    {unreadCount > 0 ? (
                        <motion.div
                            key="ringing"
                            initial={{ scale: 0.5 }}
                            animate={{ scale: 1, rotate: [0, -10, 10, -10, 10, 0] }}
                            transition={{ duration: 0.5 }}
                        >
                            <BellRing className="w-5 h-5" />
                        </motion.div>
                    ) : (
                        <motion.div key="static" initial={{ scale: 0.5 }} animate={{ scale: 1 }}>
                            <Bell className="w-5 h-5" />
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Badge */}
                <AnimatePresence>
                    {unreadCount > 0 && (
                        <motion.span
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0 }}
                            className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center"
                        >
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </motion.span>
                    )}
                </AnimatePresence>
            </Button>

            {/* Dropdown Panel */}
            <AnimatePresence>
                {isOpen && (
                    <>
                        {/* Backdrop */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 z-40"
                            onClick={() => setIsOpen(false)}
                        />

                        {/* Panel */}
                        <motion.div
                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                            className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-card border border-border rounded-xl shadow-2xl z-50 overflow-hidden"
                        >
                            {/* Header */}
                            <div className="p-4 border-b border-border bg-muted/50">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-semibold">Notifikasi</h3>
                                        {/* Connection Status */}
                                        <div className={`flex items-center gap-1 text-xs ${isConnected ? 'text-emerald-500' : 'text-red-500'}`}>
                                            {isConnected ? (
                                                <Wifi className="w-3 h-3" />
                                            ) : (
                                                <WifiOff className="w-3 h-3" />
                                            )}
                                            <span>{isConnected ? 'Live' : 'Offline'}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        {unreadCount > 0 && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={markAllAsRead}
                                                className="h-8 px-2 text-xs gap-1"
                                            >
                                                <CheckCheck className="w-3.5 h-3.5" />
                                                <span className="hidden sm:inline">Baca Semua</span>
                                            </Button>
                                        )}
                                        {notifications.length > 0 && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={clearAll}
                                                className="h-8 px-2 text-xs text-red-500 hover:text-red-600 hover:bg-red-500/10"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        )}
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => setIsOpen(false)}
                                            className="h-8 w-8"
                                        >
                                            <X className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            {/* Notifications List */}
                            <div className="max-h-80 overflow-y-auto">
                                {notifications.length === 0 ? (
                                    <div className="p-8 text-center">
                                        <Bell className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                                        <p className="text-muted-foreground text-sm">Belum ada notifikasi</p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-border">
                                        {notifications.map((notification, index) => {
                                            const config = getNotificationConfig(notification.type);
                                            const Icon = config.icon;

                                            return (
                                                <motion.div
                                                    key={notification.id}
                                                    initial={{ opacity: 0, x: -20 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    transition={{ delay: index * 0.03 }}
                                                    onClick={() => handleNotificationClick(notification)}
                                                    className={`p-3 cursor-pointer hover:bg-muted/50 transition-colors ${!notification.isRead ? 'bg-primary/5' : ''}`}
                                                >
                                                    <div className="flex items-start gap-3">
                                                        <div className={`w-10 h-10 rounded-xl ${config.bg} flex items-center justify-center flex-shrink-0`}>
                                                            <Icon className={`w-5 h-5 ${config.color}`} />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-medium text-sm">{config.title}</span>
                                                                {!notification.isRead && (
                                                                    <span className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />
                                                                )}
                                                            </div>
                                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                                Order #{notification.orderId.slice(0, 8).toUpperCase()}
                                                            </p>
                                                            <p className={`text-sm font-bold mt-1 ${config.color}`}>
                                                                {formatPrice(notification.amount)}
                                                            </p>
                                                        </div>
                                                        <span className="text-[10px] text-muted-foreground flex-shrink-0">
                                                            {formatTime(notification.timestamp)}
                                                        </span>
                                                    </div>
                                                </motion.div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Footer */}
                            {notifications.length > 0 && (
                                <div className="p-3 border-t border-border bg-muted/30">
                                    <p className="text-xs text-muted-foreground text-center">
                                        {notifications.length} notifikasi
                                    </p>
                                </div>
                            )}
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    );
}
