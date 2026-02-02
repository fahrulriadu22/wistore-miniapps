import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin } from "@/lib/auth";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import {
    ArrowLeft,
    TrendingUp,
    TrendingDown,
    DollarSign,
    ShoppingCart,
    Package,
    Users,
    Calendar,
    BarChart3,
    Loader2,
    RefreshCw
} from "lucide-react";

interface SalesData {
    date: string;
    revenue: number;
    orders: number;
}

interface ProductStats {
    id: string;
    name: string;
    total_sold: number;
    total_revenue: number;
}

interface Statistics {
    totalRevenue: number;
    totalOrders: number;
    totalProducts: number;
    totalCustomers: number;
    averageOrderValue: number;
    completedOrders: number;
    pendingOrders: number;
    cancelledOrders: number;
    todayRevenue: number;
    todayOrders: number;
    weekRevenue: number;
    weekOrders: number;
    monthRevenue: number;
    monthOrders: number;
    revenueGrowth: number;
    orderGrowth: number;
}

const AdminStatistics = () => {
    const navigate = useNavigate();
    const { showError } = useAlertPopup();
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [stats, setStats] = useState<Statistics | null>(null);
    const [salesData, setSalesData] = useState<SalesData[]>([]);
    const [topProducts, setTopProducts] = useState<ProductStats[]>([]);
    const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('30d');

    useEffect(() => {
        if (!isAdmin()) {
            showError("Akses Ditolak", "");
            navigate('/');
            return;
        }
        fetchStatistics();
    }, [timeRange]);

    const fetchStatistics = async () => {
        try {
            setRefreshing(true);

            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
            const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
            const prevMonthStart = new Date(today.getTime() - 60 * 24 * 60 * 60 * 1000);
            const prevMonthEnd = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

            // Fetch all data in parallel
            const [
                ordersRes,
                productsRes,
                customersRes,
                todayOrdersRes,
                weekOrdersRes,
                monthOrdersRes,
                prevMonthOrdersRes,
                orderItemsRes
            ] = await Promise.all([
                supabase.from('orders').select('id, total_amount, status, created_at'),
                supabase.from('products').select('id', { count: 'exact', head: true }),
                supabase.from('users').select('id', { count: 'exact', head: true }),
                supabase.from('orders').select('total_amount').gte('created_at', today.toISOString()).in('status', ['paid', 'completed']),
                supabase.from('orders').select('total_amount').gte('created_at', weekAgo.toISOString()).in('status', ['paid', 'completed']),
                supabase.from('orders').select('total_amount').gte('created_at', monthAgo.toISOString()).in('status', ['paid', 'completed']),
                supabase.from('orders').select('total_amount').gte('created_at', prevMonthStart.toISOString()).lt('created_at', prevMonthEnd.toISOString()).in('status', ['paid', 'completed']),
                supabase.from('order_items').select('product_id, price, products:product_id(name)')
            ]);

            const orders = ordersRes.data || [];
            const completedOrders = orders.filter(o => o.status === 'paid' || o.status === 'completed');
            const pendingOrders = orders.filter(o => o.status === 'pending');
            const cancelledOrders = orders.filter(o => o.status === 'cancelled' || o.status === 'expired');

            const totalRevenue = completedOrders.reduce((sum, o) => sum + o.total_amount, 0);
            const todayRevenue = (todayOrdersRes.data || []).reduce((sum, o) => sum + o.total_amount, 0);
            const weekRevenue = (weekOrdersRes.data || []).reduce((sum, o) => sum + o.total_amount, 0);
            const monthRevenue = (monthOrdersRes.data || []).reduce((sum, o) => sum + o.total_amount, 0);
            const prevMonthRevenue = (prevMonthOrdersRes.data || []).reduce((sum, o) => sum + o.total_amount, 0);

            // Calculate growth
            const revenueGrowth = prevMonthRevenue > 0 ? ((monthRevenue - prevMonthRevenue) / prevMonthRevenue) * 100 : 0;
            const orderGrowth = (prevMonthOrdersRes.data?.length || 0) > 0
                ? (((monthOrdersRes.data?.length || 0) - (prevMonthOrdersRes.data?.length || 0)) / (prevMonthOrdersRes.data?.length || 1)) * 100
                : 0;

            setStats({
                totalRevenue,
                totalOrders: orders.length,
                totalProducts: productsRes.count || 0,
                totalCustomers: customersRes.count || 0,
                averageOrderValue: completedOrders.length > 0 ? totalRevenue / completedOrders.length : 0,
                completedOrders: completedOrders.length,
                pendingOrders: pendingOrders.length,
                cancelledOrders: cancelledOrders.length,
                todayRevenue,
                todayOrders: todayOrdersRes.data?.length || 0,
                weekRevenue,
                weekOrders: weekOrdersRes.data?.length || 0,
                monthRevenue,
                monthOrders: monthOrdersRes.data?.length || 0,
                revenueGrowth,
                orderGrowth
            });

            // Generate daily sales data
            const daysToShow = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
            const dailySales: SalesData[] = [];

            for (let i = daysToShow - 1; i >= 0; i--) {
                const date = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
                const dateStr = date.toISOString().split('T')[0];
                const dayOrders = completedOrders.filter(o => o.created_at.startsWith(dateStr));

                dailySales.push({
                    date: dateStr,
                    revenue: dayOrders.reduce((sum, o) => sum + o.total_amount, 0),
                    orders: dayOrders.length
                });
            }
            setSalesData(dailySales);

            // Calculate top products
            const productSales: Record<string, ProductStats> = {};
            (orderItemsRes.data || []).forEach((item: any) => {
                const productId = item.product_id;
                const productName = item.products?.name || 'Unknown';
                if (!productSales[productId]) {
                    productSales[productId] = { id: productId, name: productName, total_sold: 0, total_revenue: 0 };
                }
                productSales[productId].total_sold += 1;
                productSales[productId].total_revenue += item.price;
            });

            const sortedProducts = Object.values(productSales)
                .sort((a, b) => b.total_revenue - a.total_revenue)
                .slice(0, 5);
            setTopProducts(sortedProducts);

        } catch (error) {
            console.error('Error fetching statistics:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const formatPrice = (price: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
    const formatCompact = (num: number) => {
        if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
        if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
        return num.toString();
    };

    // Calculate max for chart scaling
    const maxRevenue = useMemo(() => Math.max(...salesData.map(d => d.revenue), 1), [salesData]);

    if (loading) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background">
            <Navbar />

            <div className="container mx-auto px-4 py-6 sm:py-8">
                {/* Header */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6 sm:mb-8"
                >
                    <div className="flex items-center gap-3 sm:gap-4">
                        <Button variant="ghost" size="icon" onClick={() => navigate('/admin')}>
                            <ArrowLeft className="w-5 h-5" />
                        </Button>
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg">
                            <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-xl sm:text-2xl font-bold">Statistik Penjualan</h1>
                            <p className="text-muted-foreground text-sm sm:text-base">Analitik dan performa toko</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 sm:ml-auto">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={fetchStatistics}
                            disabled={refreshing}
                            className="gap-2"
                        >
                            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                            <span className="hidden sm:inline">Refresh</span>
                        </Button>
                    </div>
                </motion.div>

                {stats && (
                    <>
                        {/* Overview Cards */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 }}
                            className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6"
                        >
                            {/* Today Revenue */}
                            <div className="bg-card border border-border rounded-xl p-4 sm:p-5">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                                        <DollarSign className="w-5 h-5 text-emerald-500" />
                                    </div>
                                    <span className="text-xs sm:text-sm text-muted-foreground">Hari Ini</span>
                                </div>
                                <p className="text-lg sm:text-2xl font-bold text-emerald-500">{formatPrice(stats.todayRevenue)}</p>
                                <p className="text-xs text-muted-foreground mt-1">{stats.todayOrders} pesanan</p>
                            </div>

                            {/* Week Revenue */}
                            <div className="bg-card border border-border rounded-xl p-4 sm:p-5">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                                        <Calendar className="w-5 h-5 text-blue-500" />
                                    </div>
                                    <span className="text-xs sm:text-sm text-muted-foreground">7 Hari</span>
                                </div>
                                <p className="text-lg sm:text-2xl font-bold text-blue-500">{formatPrice(stats.weekRevenue)}</p>
                                <p className="text-xs text-muted-foreground mt-1">{stats.weekOrders} pesanan</p>
                            </div>

                            {/* Month Revenue */}
                            <div className="bg-card border border-border rounded-xl p-4 sm:p-5">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center">
                                        <TrendingUp className="w-5 h-5 text-violet-500" />
                                    </div>
                                    <span className="text-xs sm:text-sm text-muted-foreground">30 Hari</span>
                                </div>
                                <p className="text-lg sm:text-2xl font-bold text-violet-500">{formatPrice(stats.monthRevenue)}</p>
                                <div className="flex items-center gap-1 mt-1">
                                    {stats.revenueGrowth >= 0 ? (
                                        <TrendingUp className="w-3 h-3 text-emerald-500" />
                                    ) : (
                                        <TrendingDown className="w-3 h-3 text-red-500" />
                                    )}
                                    <span className={`text-xs font-medium ${stats.revenueGrowth >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {stats.revenueGrowth >= 0 ? '+' : ''}{stats.revenueGrowth.toFixed(1)}%
                                    </span>
                                </div>
                            </div>

                            {/* Total Revenue */}
                            <div className="bg-card border border-border rounded-xl p-4 sm:p-5">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                                        <Package className="w-5 h-5 text-amber-500" />
                                    </div>
                                    <span className="text-xs sm:text-sm text-muted-foreground">Total</span>
                                </div>
                                <p className="text-lg sm:text-2xl font-bold text-amber-500">{formatPrice(stats.totalRevenue)}</p>
                                <p className="text-xs text-muted-foreground mt-1">{stats.completedOrders} selesai</p>
                            </div>
                        </motion.div>

                        {/* Charts Section */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                            {/* Revenue Chart */}
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                                className="lg:col-span-2 bg-card border border-border rounded-xl p-4 sm:p-6"
                            >
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="font-semibold">Grafik Pendapatan</h3>
                                    <div className="flex gap-1 bg-muted rounded-lg p-1">
                                        {(['7d', '30d', '90d'] as const).map((range) => (
                                            <button
                                                key={range}
                                                onClick={() => setTimeRange(range)}
                                                className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${timeRange === range
                                                    ? 'bg-primary text-primary-foreground'
                                                    : 'text-muted-foreground hover:text-foreground'
                                                    }`}
                                            >
                                                {range === '7d' ? '7H' : range === '30d' ? '30H' : '90H'}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Simple Bar Chart */}
                                <div className="h-48 sm:h-64 flex items-end gap-1">
                                    {salesData.map((day, index) => {
                                        const height = maxRevenue > 0 ? (day.revenue / maxRevenue) * 100 : 0;
                                        return (
                                            <motion.div
                                                key={day.date}
                                                initial={{ height: 0 }}
                                                animate={{ height: `${Math.max(height, 2)}%` }}
                                                transition={{ delay: index * 0.02, type: 'spring', stiffness: 100, damping: 15 }}
                                                className="flex-1 bg-gradient-to-t from-primary/80 to-primary rounded-t-sm cursor-pointer hover:from-primary hover:to-primary/90 transition-colors group relative"
                                                title={`${day.date}: ${formatPrice(day.revenue)}`}
                                            >
                                                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-foreground text-background text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                                                    {formatCompact(day.revenue)}
                                                </div>
                                            </motion.div>
                                        );
                                    })}
                                </div>

                                <div className="flex justify-between text-[10px] text-muted-foreground mt-2">
                                    <span>{salesData[0]?.date.split('-').slice(1).join('/')}</span>
                                    <span>{salesData[salesData.length - 1]?.date.split('-').slice(1).join('/')}</span>
                                </div>
                            </motion.div>

                            {/* Order Stats */}
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.3 }}
                                className="bg-card border border-border rounded-xl p-4 sm:p-6"
                            >
                                <h3 className="font-semibold mb-4">Status Pesanan</h3>
                                <div className="space-y-4">
                                    <div>
                                        <div className="flex justify-between text-sm mb-1">
                                            <span className="text-muted-foreground">Selesai</span>
                                            <span className="font-medium text-emerald-500">{stats.completedOrders}</span>
                                        </div>
                                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: `${(stats.completedOrders / Math.max(stats.totalOrders, 1)) * 100}%` }}
                                                className="h-full bg-emerald-500 rounded-full"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <div className="flex justify-between text-sm mb-1">
                                            <span className="text-muted-foreground">Pending</span>
                                            <span className="font-medium text-amber-500">{stats.pendingOrders}</span>
                                        </div>
                                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: `${(stats.pendingOrders / Math.max(stats.totalOrders, 1)) * 100}%` }}
                                                className="h-full bg-amber-500 rounded-full"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <div className="flex justify-between text-sm mb-1">
                                            <span className="text-muted-foreground">Batal/Expired</span>
                                            <span className="font-medium text-red-500">{stats.cancelledOrders}</span>
                                        </div>
                                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: `${(stats.cancelledOrders / Math.max(stats.totalOrders, 1)) * 100}%` }}
                                                className="h-full bg-red-500 rounded-full"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-6 pt-4 border-t border-border">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <p className="text-xs text-muted-foreground">Rata-rata Order</p>
                                            <p className="font-bold text-primary">{formatPrice(stats.averageOrderValue)}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-muted-foreground">Total Pelanggan</p>
                                            <p className="font-bold">{stats.totalCustomers}</p>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        </div>

                        {/* Top Products */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.4 }}
                            className="bg-card border border-border rounded-xl p-4 sm:p-6"
                        >
                            <h3 className="font-semibold mb-4">Produk Terlaris</h3>
                            {topProducts.length === 0 ? (
                                <p className="text-center text-muted-foreground py-8">Belum ada data penjualan</p>
                            ) : (
                                <div className="space-y-3">
                                    {topProducts.map((product, index) => (
                                        <motion.div
                                            key={product.id}
                                            initial={{ opacity: 0, x: -20 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={{ delay: 0.5 + index * 0.05 }}
                                            className="flex items-center gap-4 p-3 rounded-xl bg-muted/50 hover:bg-muted transition-colors"
                                        >
                                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${index === 0 ? 'bg-amber-500 text-white' :
                                                index === 1 ? 'bg-gray-400 text-white' :
                                                    index === 2 ? 'bg-amber-700 text-white' :
                                                        'bg-muted-foreground/20 text-muted-foreground'
                                                }`}>
                                                {index + 1}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-medium truncate">{product.name}</p>
                                                <p className="text-xs text-muted-foreground">{product.total_sold} terjual</p>
                                            </div>
                                            <p className="font-bold text-primary">{formatPrice(product.total_revenue)}</p>
                                        </motion.div>
                                    ))}
                                </div>
                            )}
                        </motion.div>
                    </>
                )}
            </div>
        </div>
    );
};

export default AdminStatistics;
