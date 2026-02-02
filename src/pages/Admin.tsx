import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { NotificationPanel } from "@/components/NotificationPanel";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin } from "@/lib/auth";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import { apiService } from '@/lib/api-service';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
} from 'recharts';
import {
    Loader2,
    Package,
    CreditCard,
    ShoppingCart,
    TrendingUp,
    Settings,
    ChevronRight,
    Clock,
    CheckCircle2,
    Mail,
    DollarSign,
    Calendar,
    Zap,
    BookOpen,
    HelpCircle,
    PlusCircle,
    Trash2,
    Edit,
    Eye,
    Users,
    Instagram,
    Music2,
    Save,
    X,
    Hash,
    Globe,
    Star,
    AlertCircle,
    CheckCircle
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

interface DashboardStats {
    totalProducts: number;
    totalOrders: number;
    totalRevenue: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    todayRevenue: number;
    todayOrders: number;
    weekRevenue: number;
    monthRevenue: number;
    revenueGrowth: number;
}

interface RecentOrder {
    id: string;
    total_amount: number;
    status: string;
    created_at: string;
}

interface SalesData {
    date: string;
    displayDate: string;
    revenue: number;
    orders: number;
}

interface SocialBoostService {
    id: number;
    product_uuid?: string;
    service_name: string;
    description: string;
    platform: 'instagram' | 'tiktok';
    service_type: 'followers' | 'likes' | 'views' | 'comments' | 'shares';
    base_price: number;
    min_order: number;
    max_order: number;
    refill_days: number;
    speed: string;
    quality: string;
    country: string;
    is_best_seller: boolean;
    is_active: boolean;
    custom_pricing_enabled: boolean;
    multiplier_options: MultiplierOption[];
    created_at: string;
}

interface MultiplierOption {
    quantity: number;
    price: number;
    is_popular?: boolean;
}

const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-card border border-border rounded-lg p-2 text-xs">
                <p className="text-muted-foreground">{label}</p>
                <p className="font-bold text-primary">
                    {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(payload[0].value)}
                </p>
            </div>
        );
    }
    return null;
};

const Admin = () => {
    const navigate = useNavigate();
    const { showError, showSuccess } = useAlertPopup();
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState<DashboardStats>({
        totalProducts: 0, totalOrders: 0, totalRevenue: 0, pendingOrders: 0,
        completedOrders: 0, cancelledOrders: 0, todayRevenue: 0, todayOrders: 0,
        weekRevenue: 0, monthRevenue: 0, revenueGrowth: 0
    });
    const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
    const [salesData, setSalesData] = useState<SalesData[]>([]);
    const [chartRange, setChartRange] = useState<'7d' | '30d'>('7d');
    
    // Social Boost Services State
    const [socialBoostServices, setSocialBoostServices] = useState<SocialBoostService[]>([]);
    const [showServiceModal, setShowServiceModal] = useState(false);
    const [editingService, setEditingService] = useState<SocialBoostService | null>(null);
    const [loadingServices, setLoadingServices] = useState(false);
    
    // Service Form
    const [serviceForm, setServiceForm] = useState({
        service_name: '',
        description: '',
        platform: 'instagram' as 'instagram' | 'tiktok',
        service_type: 'followers' as 'followers' | 'likes' | 'views' | 'comments' | 'shares',
        base_price: 0,
        min_order: 100,
        max_order: 1000,
        refill_days: 0,
        speed: 'normal',
        quality: 'standard',
        country: 'Indonesia',
        is_best_seller: false,
        is_active: true,
        custom_pricing_enabled: true,
        multiplier_options: [] as MultiplierOption[]
    });
    
    // Multiplier Options Form
    const [multiplierForm, setMultiplierForm] = useState({
        quantity: 100,
        price: 0,
        is_popular: false
    });

    useEffect(() => {
        if (!isAdmin()) { showError("Akses Ditolak", ""); navigate('/'); return; }
        fetchDashboardData();
        fetchSocialBoostServices();
    }, []);

    const fetchDashboardData = async () => {
        try {
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
            const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
            const prevMonthStart = new Date(today.getTime() - 60 * 24 * 60 * 60 * 1000);

            const [productsRes, ordersRes, pendingRes, recentRes] = await Promise.all([
                supabase.from('products').select('id', { count: 'exact', head: true }),
                supabase.from('orders').select('id, total_amount, status, created_at'),
                supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
                supabase.from('orders').select('id, total_amount, status, created_at').order('created_at', { ascending: false }).limit(5)
            ]);

            const orders = ordersRes.data || [];
            const completedOrders = orders.filter(o => o.status === 'paid' || o.status === 'completed');
            const cancelledOrders = orders.filter(o => o.status === 'cancelled' || o.status === 'expired');

            const totalRevenue = completedOrders.reduce((sum, o) => sum + o.total_amount, 0);
            const todayOrders = completedOrders.filter(o => new Date(o.created_at) >= today);
            const todayRevenue = todayOrders.reduce((sum, o) => sum + o.total_amount, 0);
            const weekOrders = completedOrders.filter(o => new Date(o.created_at) >= weekAgo);
            const weekRevenue = weekOrders.reduce((sum, o) => sum + o.total_amount, 0);
            const monthOrders = completedOrders.filter(o => new Date(o.created_at) >= monthAgo);
            const monthRevenue = monthOrders.reduce((sum, o) => sum + o.total_amount, 0);
            const prevMonthOrders = completedOrders.filter(o => {
                const d = new Date(o.created_at);
                return d >= prevMonthStart && d < monthAgo;
            });
            const prevMonthRevenue = prevMonthOrders.reduce((sum, o) => sum + o.total_amount, 0);
            const revenueGrowth = prevMonthRevenue > 0 ? ((monthRevenue - prevMonthRevenue) / prevMonthRevenue) * 100 : 0;

            const salesMap = new Map<string, { revenue: number; orders: number }>();
            const daysBack = 30;
            for (let i = daysBack - 1; i >= 0; i--) {
                const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
                salesMap.set(d.toISOString().split('T')[0], { revenue: 0, orders: 0 });
            }
            completedOrders.forEach(o => {
                const dateKey = new Date(o.created_at).toISOString().split('T')[0];
                if (salesMap.has(dateKey)) {
                    const current = salesMap.get(dateKey)!;
                    salesMap.set(dateKey, { revenue: current.revenue + o.total_amount, orders: current.orders + 1 });
                }
            });

            const salesArray: SalesData[] = Array.from(salesMap.entries()).map(([date, data]) => ({
                date,
                displayDate: new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
                revenue: data.revenue,
                orders: data.orders
            }));

            setStats({
                totalProducts: productsRes.count || 0,
                totalOrders: orders.length,
                totalRevenue,
                pendingOrders: pendingRes.count || 0,
                completedOrders: completedOrders.length,
                cancelledOrders: cancelledOrders.length,
                todayRevenue,
                todayOrders: todayOrders.length,
                weekRevenue,
                monthRevenue,
                revenueGrowth
            });
            setRecentOrders(recentRes.data || []);
            setSalesData(salesArray);
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
        } finally {
            setLoading(false);
        }
    };

    // ============================================
    // SMART SOCIAL BOOST SERVICE MANAGEMENT
    // ============================================

const fetchSocialBoostServices = async () => {
  try {
    setLoadingServices(true);
    
    // Gunakan API service lokal
    const services = await apiService.getServices();
    
    if (services.length === 0) {
      // Fallback: coba dari localStorage
      const cachedServices = localStorage.getItem('social_boost_cache');
      if (cachedServices) {
        try {
          setSocialBoostServices(JSON.parse(cachedServices));
          console.log("Using cached services");
        } catch (e) {
          console.error("Failed to parse cache:", e);
        }
      }
    } else {
      setSocialBoostServices(services);
    }
    
  } catch (error: any) {
    console.error('Error fetching social boost services:', error);
    showError("Error", error.message || "Gagal mengambil data layanan");
  } finally {
    setLoadingServices(false);
  }
};

const handleAddOrUpdateService = async () => {
  try {
    console.log("=== ADD/UPDATE SERVICE ===");

    // Validasi
    if (!serviceForm.service_name.trim()) {
      showError("Error", "Nama layanan harus diisi");
      return;
    }

    if (serviceForm.base_price <= 0) {
      showError("Error", "Harga dasar harus lebih dari 0");
      return;
    }

    if (serviceForm.multiplier_options.length === 0) {
      showError("Error", "Minimal tambah satu paket harga");
      return;
    }

    // Jika editing, kita perlu product_uuid
    const productUuid = editingService?.product_uuid;

    let result;
    if (editingService && productUuid) {
      // TODO: Implement update jika perlu
      // Untuk sekarang, kita treat semua sebagai add
      result = await apiService.addService(serviceForm);
    } else {
      // Add new service
      result = await apiService.addService(serviceForm);
    }

    if (result.success) {
      showSuccess("Sukses", editingService ? "Layanan diperbarui" : "Layanan ditambahkan");
      
      // Refresh data
      await fetchSocialBoostServices();
      setShowServiceModal(false);
      resetServiceForm();
    } else {
      showError("Gagal", result.error || "Terjadi kesalahan");
    }

  } catch (error: any) {
    console.error("Error:", error);
    showError("Gagal", error.message || "Terjadi kesalahan");
  }
};

// GANTI fungsi handleDeleteService
const handleDeleteService = async (serviceId: number) => {
  if (!confirm("Yakin ingin menghapus layanan ini?")) return;

  try {
    const service = socialBoostServices.find(s => s.id === serviceId);
    if (!service || !service.product_uuid) {
      showError("Error", "Layanan tidak ditemukan atau tidak memiliki UUID");
      return;
    }

    const result = await apiService.deleteService(service.product_uuid);
    
    if (result.success) {
      showSuccess("Sukses", "Layanan berhasil dihapus");
      await fetchSocialBoostServices();
    } else {
      showError("Error", result.error || "Gagal menghapus layanan");
    }

  } catch (error: any) {
    console.error('Error deleting service:', error);
    showError("Error", error.message || "Gagal menghapus layanan");
  }
};

    const addMultiplierOption = () => {
        if (multiplierForm.quantity <= 0 || multiplierForm.price <= 0) {
            showError("Error", "Quantity dan harga harus lebih dari 0");
            return;
        }

        const newOption = { ...multiplierForm };
        setServiceForm(prev => ({
            ...prev,
            multiplier_options: [...prev.multiplier_options, newOption]
                .sort((a, b) => a.quantity - b.quantity)
        }));
        
        setMultiplierForm({
            quantity: 100,
            price: 0,
            is_popular: false
        });
    };

    const removeMultiplierOption = (index: number) => {
        setServiceForm(prev => ({
            ...prev,
            multiplier_options: prev.multiplier_options.filter((_, i) => i !== index)
        }));
    };

    const resetServiceForm = () => {
        setEditingService(null);
        setServiceForm({
            service_name: '',
            description: '',
            platform: 'instagram',
            service_type: 'followers',
            base_price: 0,
            min_order: 100,
            max_order: 1000,
            refill_days: 0,
            speed: 'normal',
            quality: 'standard',
            country: 'Indonesia',
            is_best_seller: false,
            is_active: true,
            custom_pricing_enabled: true,
            multiplier_options: []
        });
    };

    const handleEditService = (service: SocialBoostService) => {
        setEditingService(service);
        setServiceForm({
            service_name: service.service_name,
            description: service.description,
            platform: service.platform,
            service_type: service.service_type,
            base_price: service.base_price,
            min_order: service.min_order,
            max_order: service.max_order,
            refill_days: service.refill_days,
            speed: service.speed,
            quality: service.quality,
            country: service.country,
            is_best_seller: service.is_best_seller,
            is_active: service.is_active,
            custom_pricing_enabled: service.custom_pricing_enabled,
            multiplier_options: service.multiplier_options
        });
        setShowServiceModal(true);
    };

    // Helper functions
    const formatPrice = (price: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
    const formatCompact = (value: number) => {
        if (value >= 1000000) return `${(value / 1000000).toFixed(1)}jt`;
        if (value >= 1000) return `${(value / 1000).toFixed(0)}rb`;
        return value.toString();
    };
    const formatDate = (date: string) => new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

    const chartData = useMemo(() => chartRange === '7d' ? salesData.slice(-7) : salesData, [salesData, chartRange]);

    const platformOptions = [
        { value: 'instagram', label: 'Instagram', icon: Instagram },
        { value: 'tiktok', label: 'TikTok', icon: Music2 }
    ];

    const serviceTypeOptions = [
        { value: 'followers', label: 'Followers' },
        { value: 'likes', label: 'Likes' },
        { value: 'views', label: 'Views' },
        { value: 'comments', label: 'Comments' },
        { value: 'shares', label: 'Shares' }
    ];

    const quickActions = [
        { label: "Kelola Produk", desc: "Tambah, edit, hapus produk", icon: Package, to: "/admin/products", color: "text-blue-500", bg: "bg-blue-500/10" },
        { label: "Payment Gateway", desc: "Atur metode pembayaran", icon: CreditCard, to: "/admin/payment", color: "text-emerald-500", bg: "bg-emerald-500/10" },
        { label: "Preview Email", desc: "Lihat tampilan email stok", icon: Mail, to: "/admin/email-preview", color: "text-amber-500", bg: "bg-amber-500/10" },
    ];

    if (loading) return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

    return (
        <div className="min-h-screen bg-background">
            <Navbar />

            <div className="container mx-auto px-4 py-6 sm:px-6 sm:py-8">
                {/* Header */}
                <div className="flex items-center justify-between mb-6 sm:mb-8">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-primary/10 flex items-center justify-center">
                            <Settings className="w-6 h-6 sm:w-7 sm:h-7 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-xl sm:text-2xl font-bold">Admin Dashboard</h1>
                            <p className="text-muted-foreground text-sm">Kelola toko Anda</p>
                        </div>
                    </div>
                    <NotificationPanel />
                </div>

                {/* Hero Stats - Today Revenue */}
                <div className="bg-gradient-to-br from-primary via-primary to-primary/80 rounded-2xl p-5 sm:p-6 mb-6 text-white relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                    <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />

                    <div className="relative z-10">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                                    <DollarSign className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="text-white/70 text-xs">Pendapatan Hari Ini</p>
                                    <p className="text-2xl sm:text-3xl font-bold">{formatPrice(stats.todayRevenue)}</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <p className="text-xs text-white/70">Pesanan</p>
                                <p className="text-xl font-bold">{stats.todayOrders}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
                    {/* Total Produk */}
                    <div className="bg-card border border-border/50 rounded-xl p-4 hover:border-blue-500/30 transition-colors group">
                        <div className="flex items-center justify-between mb-3">
                            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                                <Package className="w-5 h-5 text-blue-500" />
                            </div>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 font-medium">Aktif</span>
                        </div>
                        <p className="text-2xl font-bold">{stats.totalProducts}</p>
                        <p className="text-xs text-muted-foreground mt-1">Total Produk</p>
                    </div>

                    {/* Total Pesanan */}
                    <div className="bg-card border border-border/50 rounded-xl p-4 hover:border-emerald-500/30 transition-colors group">
                        <div className="flex items-center justify-between mb-3">
                            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                                <ShoppingCart className="w-5 h-5 text-emerald-500" />
                            </div>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 font-medium">
                                +{stats.todayOrders} hari ini
                            </span>
                        </div>
                        <p className="text-2xl font-bold">{stats.totalOrders}</p>
                        <p className="text-xs text-muted-foreground mt-1">Total Pesanan</p>
                    </div>

                    {/* Total Pendapatan */}
                    <div className="bg-card border border-border/50 rounded-xl p-4 hover:border-amber-500/30 transition-colors group">
                        <div className="flex items-center justify-between mb-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                                <DollarSign className="w-5 h-5 text-amber-500" />
                            </div>
                        </div>
                        <p className="text-xl sm:text-2xl font-bold">{formatCompact(stats.totalRevenue)}</p>
                        <p className="text-xs text-muted-foreground mt-1">Total Pendapatan</p>
                    </div>

                    {/* Pesanan Sukses */}
                    <div className="bg-card border border-border/50 rounded-xl p-4 hover:border-primary/30 transition-colors group">
                        <div className="flex items-center justify-between mb-3">
                            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                                <CheckCircle2 className="w-5 h-5 text-primary" />
                            </div>
                            {stats.totalOrders > 0 && (
                                <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                                    {((stats.completedOrders / stats.totalOrders) * 100).toFixed(0)}%
                                </span>
                            )}
                        </div>
                        <p className="text-2xl font-bold">{stats.completedOrders}</p>
                        <p className="text-xs text-muted-foreground mt-1">Pesanan Sukses</p>
                    </div>
                </div>

                {/* ============================================ */}
                {/* SOCIAL BOOST SERVICES MANAGEMENT */}
                {/* ============================================ */}
                <div className="mb-6 bg-card border border-border/50 rounded-xl p-4 sm:p-6">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500/10 to-purple-500/10 flex items-center justify-center">
                                <Users className="w-5 h-5 text-pink-500" />
                            </div>
                            <div>
                                <h2 className="font-semibold text-base sm:text-lg">Kelola Social Boost</h2>
                                <p className="text-sm text-muted-foreground">Atur layanan untuk Instagram & TikTok</p>
                            </div>
                        </div>
                        <button
                            onClick={() => {
                                resetServiceForm();
                                setShowServiceModal(true);
                            }}
                            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
                        >
                            <PlusCircle className="w-4 h-4" />
                            Layanan Baru
                        </button>
                    </div>

                    {loadingServices ? (
                        <div className="flex justify-center py-8">
                            <Loader2 className="w-6 h-6 animate-spin text-primary" />
                        </div>
                    ) : socialBoostServices.length === 0 ? (
                        <div className="text-center py-8 bg-muted/30 rounded-lg">
                            <Users className="w-12 h-12 mx-auto mb-3 text-muted-foreground/50" />
                            <p className="text-muted-foreground mb-2">Belum ada layanan</p>
                            <p className="text-sm text-muted-foreground mb-4">Klik "Layanan Baru" untuk membuat layanan pertama</p>
                            <Button
                                onClick={() => setShowServiceModal(true)}
                                className="mt-2"
                            >
                                <PlusCircle className="w-4 h-4 mr-2" />
                                Buat Layanan Pertama
                            </Button>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {socialBoostServices.map((service) => (
                                <div key={service.id} className="bg-muted/30 border border-border/50 rounded-xl p-4 hover:border-primary/30 transition-colors">
                                    <div className="flex items-start justify-between mb-4">
                                        <div className="flex items-start gap-3 flex-1">
                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${service.platform === 'instagram' ? 'bg-pink-500/10' : 'bg-neutral-800/10'}`}>
                                                {service.platform === 'instagram' ? (
                                                    <Instagram className="w-5 h-5 text-pink-500" />
                                                ) : (
                                                    <Music2 className="w-5 h-5 text-neutral-800" />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <h3 className="font-semibold text-sm truncate">{service.service_name}</h3>
                                                    {service.is_best_seller && (
                                                        <Badge variant="secondary" className="bg-amber-500/10 text-amber-500 text-xs">
                                                            <Star className="w-3 h-3 mr-1" /> BEST
                                                        </Badge>
                                                    )}
                                                    {!service.is_active && (
                                                        <Badge variant="outline" className="text-red-500 border-red-500/30 text-xs">
                                                            NONAKTIF
                                                        </Badge>
                                                    )}
                                                </div>
                                                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground mb-1">
                                                    <span className="capitalize bg-blue-500/10 text-blue-500 px-1.5 py-0.5 rounded">
                                                        {service.service_type}
                                                    </span>
                                                    <span className={`inline-flex items-center gap-1 ${service.country === 'Indonesia' ? 'text-green-600' : 'text-blue-600'}`}>
                                                        <Globe className="w-3 h-3" />
                                                        {service.country}
                                                    </span>
                                                    <span>• Speed: {service.speed}</span>
                                                    {service.refill_days > 0 && (
                                                        <span className="text-emerald-500 font-medium">
                                                            🔄 Refill {service.refill_days}d
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-muted-foreground line-clamp-2">
                                                    {service.description}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleEditService(service)}
                                                className="h-8 w-8 p-0"
                                                title="Edit"
                                            >
                                                <Edit className="w-3.5 h-3.5" />
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleDeleteService(service.id)}
                                                className="h-8 w-8 p-0 text-red-500 hover:text-red-600 hover:border-red-300"
                                                title="Hapus"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        </div>
                                    </div>

                                    {/* Service Info Row */}
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3 text-xs">
                                        <div className="bg-card/50 p-2 rounded-lg">
                                            <div className="text-muted-foreground">Harga Dasar</div>
                                            <div className="font-bold text-emerald-600">{formatPrice(service.base_price)}</div>
                                        </div>
                                        <div className="bg-card/50 p-2 rounded-lg">
                                            <div className="text-muted-foreground">Order Range</div>
                                            <div className="font-bold">
                                                {service.min_order.toLocaleString()} - {service.max_order.toLocaleString()}
                                            </div>
                                        </div>
                                        <div className="bg-card/50 p-2 rounded-lg">
                                            <div className="text-muted-foreground">Quality</div>
                                            <div className="font-bold capitalize">{service.quality}</div>
                                        </div>
                                        <div className="bg-card/50 p-2 rounded-lg">
                                            <div className="text-muted-foreground">Status</div>
                                            <div className={`font-bold ${service.is_active ? 'text-emerald-500' : 'text-red-500'}`}>
                                                {service.is_active ? 'Aktif' : 'Nonaktif'}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Multiplier Options */}
                                    <div>
                                        <div className="flex items-center gap-2 mb-2">
                                            <Hash className="w-4 h-4 text-blue-500" />
                                            <span className="text-xs font-medium">Paket Harga:</span>
                                            <span className="text-xs text-muted-foreground">({service.multiplier_options.length} paket)</span>
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
                                            {service.multiplier_options.map((option, idx) => (
                                                <div
                                                    key={idx}
                                                    className={`p-2 rounded-lg border ${option.is_popular ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-500/10' : 'border-border bg-card/50'} hover:border-blue-300 transition-colors`}
                                                >
                                                    <div className="flex justify-between items-center mb-1">
                                                        <span className="text-xs font-medium">
                                                            {option.quantity.toLocaleString()} {service.service_type}
                                                        </span>
                                                        {option.is_popular && (
                                                            <Star className="w-3 h-3 text-blue-500 fill-blue-500" />
                                                        )}
                                                    </div>
                                                    <div className="text-xs font-bold text-emerald-600">
                                                        {formatPrice(option.price)}
                                                    </div>
                                                    <div className="text-[10px] text-muted-foreground mt-0.5">
                                                        {option.quantity >= 1000 
                                                            ? `${formatPrice(Math.round(option.price / (option.quantity / 1000)))}/k`
                                                            : `${formatPrice(Math.round(option.price / option.quantity * 1000))}/k`
                                                        }
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Chart + Summary */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 mb-6">
                    {/* Chart */}
                    <div className="lg:col-span-2 bg-card border border-border/50 rounded-xl p-4 sm:p-6">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h2 className="font-semibold text-base sm:text-lg">Grafik Pendapatan</h2>
                                <p className="text-sm text-muted-foreground hidden sm:block">Trend penjualan</p>
                            </div>
                            <div className="flex gap-1 bg-muted/50 rounded-lg p-1">
                                {(['7d', '30d'] as const).map((range) => (
                                    <Button
                                        key={range}
                                        size="sm"
                                        variant={chartRange === range ? "default" : "ghost"}
                                        onClick={() => setChartRange(range)}
                                        className="h-7 px-3 text-xs"
                                    >
                                        {range === '7d' ? '7 Hari' : '30 Hari'}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        {/* Chart */}
                        <div className="h-48 sm:h-56">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                                            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis
                                        dataKey="displayDate"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                                        interval="preserveStartEnd"
                                    />
                                    <YAxis
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                                        tickFormatter={(value) => formatCompact(value)}
                                        width={45}
                                    />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Area
                                        type="monotone"
                                        dataKey="revenue"
                                        stroke="hsl(var(--primary))"
                                        strokeWidth={2}
                                        fill="url(#revenueGradient)"
                                        dot={false}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Summary Cards */}
                    <div className="space-y-3 sm:space-y-4">
                        {/* Week Revenue */}
                        <div className="bg-card border border-border/50 rounded-xl p-4 hover:border-blue-500/30 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                                    <Calendar className="w-5 h-5 text-blue-500" />
                                </div>
                                <div className="flex-1">
                                    <p className="text-xs text-muted-foreground">7 Hari Terakhir</p>
                                    <p className="text-lg font-bold text-blue-500">{formatPrice(stats.weekRevenue)}</p>
                                </div>
                            </div>
                        </div>

                        {/* Month Revenue */}
                        <div className="bg-card border border-border/50 rounded-xl p-4 hover:border-emerald-500/30 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                                    <TrendingUp className="w-5 h-5 text-emerald-500" />
                                </div>
                                <div className="flex-1">
                                    <p className="text-xs text-muted-foreground">30 Hari Terakhir</p>
                                    <p className="text-lg font-bold text-emerald-500">{formatPrice(stats.monthRevenue)}</p>
                                </div>
                            </div>
                        </div>

                        {/* Order Status with Progress */}
                        <div className="bg-card border border-border/50 rounded-xl p-4">
                            <p className="text-sm font-medium mb-4">Status Pesanan</p>

                            {/* Progress Bar */}
                            {stats.totalOrders > 0 && (
                                <div className="h-2 rounded-full bg-muted overflow-hidden flex mb-4">
                                    <div
                                        className="bg-emerald-500 transition-all"
                                        style={{ width: `${(stats.completedOrders / stats.totalOrders) * 100}%` }}
                                    />
                                    <div
                                        className="bg-amber-500 transition-all"
                                        style={{ width: `${(stats.pendingOrders / stats.totalOrders) * 100}%` }}
                                    />
                                    <div
                                        className="bg-red-500 transition-all"
                                        style={{ width: `${(stats.cancelledOrders / stats.totalOrders) * 100}%` }}
                                    />
                                </div>
                            )}

                            <div className="space-y-2.5 text-sm">
                                <div className="flex justify-between items-center">
                                    <span className="text-muted-foreground flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                                        Sukses
                                    </span>
                                    <span className="font-bold text-emerald-500">{stats.completedOrders}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-muted-foreground flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                                        Pending
                                    </span>
                                    <span className="font-bold text-amber-500">{stats.pendingOrders}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-muted-foreground flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                                        Batal
                                    </span>
                                    <span className="font-bold text-red-500">{stats.cancelledOrders}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Quick Actions + Recent Orders */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                    {/* Quick Actions */}
                    <div>
                        <h2 className="font-semibold text-base sm:text-lg mb-4">Aksi Cepat</h2>
                        <div className="space-y-3">
                            {quickActions.map((action, index) => (
                                <Link key={index} to={action.to}>
                                    <div className="bg-card border border-border/50 rounded-xl p-4 flex items-center gap-4 hover:border-primary/30 transition-colors mb-3">
                                        <div className={`w-11 h-11 rounded-xl ${action.bg} flex items-center justify-center`}>
                                            <action.icon className={`w-5 h-5 ${action.color}`} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h3 className="font-semibold text-sm sm:text-base">{action.label}</h3>
                                            <p className="text-muted-foreground text-xs sm:text-sm">{action.desc}</p>
                                        </div>
                                        <ChevronRight className="w-5 h-5 text-muted-foreground" />
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* Recent Orders */}
                    <div>
                        <h2 className="font-semibold text-base sm:text-lg mb-4">Pesanan Terbaru</h2>
                        <div className="bg-card border border-border/50 rounded-xl overflow-hidden">
                            {recentOrders.length === 0 ? (
                                <div className="p-8 text-center">
                                    <ShoppingCart className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                                    <p className="text-muted-foreground">Belum ada pesanan</p>
                                </div>
                            ) : (
                                <div className="divide-y divide-border/50">
                                    {recentOrders.map((order) => {
                                        const status = order.status?.toLowerCase() || '';
                                        const isPending = status === 'pending' || status === 'unpaid';
                                        const isPaid = status === 'paid' || status === 'completed' || status === 'success';
                                        const isCancelled = status === 'cancelled' || status === 'canceled' || status === 'failed' || status === 'expired';

                                        return (
                                            <Link key={order.id} to={`/order/${order.id}`}>
                                                <div className="p-4 flex items-center gap-3 hover:bg-muted/30 transition-colors">
                                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isPending ? 'bg-amber-500/10' :
                                                        isCancelled ? 'bg-red-500/10' :
                                                            'bg-emerald-500/10'
                                                        }`}>
                                                        {isPending ? (
                                                            <Clock className="w-5 h-5 text-amber-500" />
                                                        ) : isCancelled ? (
                                                            <Clock className="w-5 h-5 text-red-500" />
                                                        ) : (
                                                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-mono text-xs text-muted-foreground">#{order.id.slice(0, 8).toUpperCase()}</p>
                                                        <p className="font-semibold text-primary">{formatPrice(order.total_amount)}</p>
                                                    </div>
                                                    <div className="text-right">
                                                        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${isPending ? 'bg-amber-500/10 text-amber-500' :
                                                            isCancelled ? 'bg-red-500/10 text-red-500' :
                                                                'bg-emerald-500/10 text-emerald-500'
                                                            }`}>
                                                            {isPending ? 'Pending' : isCancelled ? 'Batal' : 'Paid'}
                                                        </span>
                                                        <p className="text-xs text-muted-foreground mt-1">{formatDate(order.created_at)}</p>
                                                    </div>
                                                </div>
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* ============================================ */}
            {/* SERVICE MODAL */}
            {/* ============================================ */}
            {showServiceModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                    <div className="bg-card border border-border rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <div className="sticky top-0 bg-card border-b border-border p-4 flex items-center justify-between">
                            <h3 className="font-bold text-lg">
                                {editingService ? 'Edit Layanan' : 'Tambah Layanan Baru'}
                            </h3>
                            <button
                                onClick={() => {
                                    setShowServiceModal(false);
                                    resetServiceForm();
                                }}
                                className="p-1 rounded-lg hover:bg-muted"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-4 space-y-6">
                            {/* Basic Information */}
                            <div className="space-y-4">
                                <h4 className="font-semibold text-sm text-muted-foreground flex items-center gap-2">
                                    <Hash className="w-4 h-4" />
                                    Informasi Dasar
                                </h4>
                                
                                {/* Service Name */}
                                <div>
                                    <Label htmlFor="service_name" className="text-sm font-medium mb-1.5 block">
                                        Nama Layanan *
                                    </Label>
                                    <Input
                                        id="service_name"
                                        value={serviceForm.service_name}
                                        onChange={(e) => setServiceForm(prev => ({ ...prev, service_name: e.target.value }))}
                                        placeholder="Contoh: FOLLOWERS INSTAGRAM INDONESIA REAL"
                                    />
                                </div>

                                {/* Description */}
                                <div>
                                    <Label htmlFor="description" className="text-sm font-medium mb-1.5 block">
                                        Deskripsi
                                    </Label>
                                    <Textarea
                                        id="description"
                                        value={serviceForm.description}
                                        onChange={(e) => setServiceForm(prev => ({ ...prev, description: e.target.value }))}
                                        placeholder="Deskripsi layanan untuk ditampilkan ke customer..."
                                        rows={3}
                                    />
                                </div>

                                {/* Platform & Service Type */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <Label htmlFor="platform" className="text-sm font-medium mb-1.5 block">
                                            Platform *
                                        </Label>
                                        <Select
                                            value={serviceForm.platform}
                                            onValueChange={(value: 'instagram' | 'tiktok') => 
                                                setServiceForm(prev => ({ ...prev, platform: value }))
                                            }
                                        >
                                            <SelectTrigger>
                                                <SelectValue placeholder="Pilih platform..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {platformOptions.map((platform) => (
                                                    <SelectItem key={platform.value} value={platform.value}>
                                                        <div className="flex items-center gap-2">
                                                            <platform.icon className="w-4 h-4" />
                                                            <span>{platform.label}</span>
                                                        </div>
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div>
                                        <Label htmlFor="service_type" className="text-sm font-medium mb-1.5 block">
                                            Tipe Layanan *
                                        </Label>
                                        <Select
                                            value={serviceForm.service_type}
                                            onValueChange={(value: any) => 
                                                setServiceForm(prev => ({ ...prev, service_type: value }))
                                            }
                                        >
                                            <SelectTrigger>
                                                <SelectValue placeholder="Pilih tipe..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {serviceTypeOptions.map((type) => (
                                                    <SelectItem key={type.value} value={type.value}>
                                                        {type.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                            </div>

                            {/* Pricing & Configuration */}
                            <div className="space-y-4">
                                <h4 className="font-semibold text-sm text-muted-foreground flex items-center gap-2">
                                    <DollarSign className="w-4 h-4" />
                                    Harga & Konfigurasi
                                </h4>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    {/* Base Price */}
                                    <div>
                                        <Label htmlFor="base_price" className="text-sm font-medium mb-1.5 block">
                                            Harga Dasar *
                                        </Label>
                                        <Input
                                            id="base_price"
                                            type="number"
                                            value={serviceForm.base_price}
                                            onChange={(e) => setServiceForm(prev => ({ ...prev, base_price: parseInt(e.target.value) || 0 }))}
                                            placeholder="40091"
                                        />
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Harga dasar untuk layanan ini
                                        </p>
                                    </div>

                                    {/* Min Order */}
                                    <div>
                                        <Label htmlFor="min_order" className="text-sm font-medium mb-1.5 block">
                                            Min Order
                                        </Label>
                                        <Input
                                            id="min_order"
                                            type="number"
                                            value={serviceForm.min_order}
                                            onChange={(e) => setServiceForm(prev => ({ ...prev, min_order: parseInt(e.target.value) || 0 }))}
                                            placeholder="100"
                                        />
                                    </div>

                                    {/* Max Order */}
                                    <div>
                                        <Label htmlFor="max_order" className="text-sm font-medium mb-1.5 block">
                                            Max Order
                                        </Label>
                                        <Input
                                            id="max_order"
                                            type="number"
                                            value={serviceForm.max_order}
                                            onChange={(e) => setServiceForm(prev => ({ ...prev, max_order: parseInt(e.target.value) || 0 }))}
                                            placeholder="1000"
                                        />
                                    </div>
                                </div>

                                {/* Speed, Quality, Country */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <Label htmlFor="speed" className="text-sm font-medium mb-1.5 block">
                                            Kecepatan
                                        </Label>
                                        <Select
                                            value={serviceForm.speed}
                                            onValueChange={(value) => 
                                                setServiceForm(prev => ({ ...prev, speed: value }))
                                            }
                                        >
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="instant">Instant</SelectItem>
                                                <SelectItem value="fast">Fast (1-2 jam)</SelectItem>
                                                <SelectItem value="normal">Normal (3-6 jam)</SelectItem>
                                                <SelectItem value="slow">Slow (12-24 jam)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div>
                                        <Label htmlFor="quality" className="text-sm font-medium mb-1.5 block">
                                            Kualitas
                                        </Label>
                                        <Select
                                            value={serviceForm.quality}
                                            onValueChange={(value) => 
                                                setServiceForm(prev => ({ ...prev, quality: value }))
                                            }
                                        >
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="real">Real Account</SelectItem>
                                                <SelectItem value="high-quality">High Quality</SelectItem>
                                                <SelectItem value="standard">Standard</SelectItem>
                                                <SelectItem value="bot-hq">Bot HQ</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div>
                                        <Label htmlFor="country" className="text-sm font-medium mb-1.5 block">
                                            Negara
                                        </Label>
                                        <Select
                                            value={serviceForm.country}
                                            onValueChange={(value) => 
                                                setServiceForm(prev => ({ ...prev, country: value }))
                                            }
                                        >
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="Indonesia">Indonesia</SelectItem>
                                                <SelectItem value="International">International</SelectItem>
                                                <SelectItem value="Mix">Mix</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {/* Refill Days */}
                                <div>
                                    <Label htmlFor="refill_days" className="text-sm font-medium mb-1.5 block">
                                        Hari Refill
                                    </Label>
                                    <Input
                                        id="refill_days"
                                        type="number"
                                        value={serviceForm.refill_days}
                                        onChange={(e) => setServiceForm(prev => ({ ...prev, refill_days: parseInt(e.target.value) || 0 }))}
                                        placeholder="0 (no refill) atau 7, 30, dll"
                                    />
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Isi 0 jika tidak ada refill
                                    </p>
                                </div>
                            </div>

                            {/* Multiplier Options */}
                            <div className="space-y-4">
                                <h4 className="font-semibold text-sm text-muted-foreground flex items-center gap-2">
                                    <Hash className="w-4 h-4" />
                                    Paket Harga (Kelipatan)
                                </h4>

                                {/* Current Multiplier Options */}
                                {serviceForm.multiplier_options.length > 0 && (
                                    <div className="space-y-2">
                                        <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground font-medium">
                                            <div>Quantity</div>
                                            <div>Harga</div>
                                            <div>Actions</div>
                                        </div>
                                        {serviceForm.multiplier_options.map((option, index) => (
                                            <div key={index} className="grid grid-cols-3 gap-2 items-center">
                                                <div className="font-medium">{option.quantity.toLocaleString()}</div>
                                                <div className="font-bold text-emerald-600">
                                                    {formatPrice(option.price)}
                                                    <span className="text-xs text-muted-foreground ml-1">
                                                        ({formatPrice(Math.round(option.price / (option.quantity / 1000)))}/k)
                                                    </span>
                                                </div>
                                                <div className="flex gap-2">
                                                    {option.is_popular && (
                                                        <Badge variant="outline" className="text-blue-500 text-xs">
                                                            POPULAR
                                                        </Badge>
                                                    )}
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => removeMultiplierOption(index)}
                                                        className="h-7 w-7 p-0 text-red-500"
                                                    >
                                                        <X className="w-3.5 h-3.5" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Add New Multiplier Option */}
                                <div className="border border-border/50 rounded-lg p-4 space-y-3">
                                    <h5 className="font-medium text-sm">Tambah Paket Baru</h5>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                        <div>
                                            <Label htmlFor="multiplier_quantity" className="text-xs mb-1 block">
                                                Quantity *
                                            </Label>
                                            <Input
                                                id="multiplier_quantity"
                                                type="number"
                                                value={multiplierForm.quantity}
                                                onChange={(e) => setMultiplierForm(prev => ({ ...prev, quantity: parseInt(e.target.value) || 0 }))}
                                                placeholder="100"
                                            />
                                        </div>
                                        <div>
                                            <Label htmlFor="multiplier_price" className="text-xs mb-1 block">
                                                Harga (Total) *
                                            </Label>
                                            <Input
                                                id="multiplier_price"
                                                type="number"
                                                value={multiplierForm.price}
                                                onChange={(e) => setMultiplierForm(prev => ({ ...prev, price: parseInt(e.target.value) || 0 }))}
                                                placeholder="40091"
                                            />
                                        </div>
                                        <div className="flex items-end gap-2">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2">
                                                    <Switch
                                                        id="is_popular"
                                                        checked={multiplierForm.is_popular}
                                                        onCheckedChange={(checked) => 
                                                            setMultiplierForm(prev => ({ ...prev, is_popular: checked }))
                                                        }
                                                    />
                                                    <Label htmlFor="is_popular" className="text-xs cursor-pointer">
                                                        Mark as Popular
                                                    </Label>
                                                </div>
                                            </div>
                                            <Button
                                                onClick={addMultiplierOption}
                                                size="sm"
                                                className="h-9"
                                            >
                                                <PlusCircle className="w-4 h-4 mr-2" />
                                                Tambah
                                            </Button>
                                        </div>
                                    </div>
                                    {multiplierForm.price > 0 && multiplierForm.quantity > 0 && (
                                        <div className="text-xs text-muted-foreground bg-muted/30 p-2 rounded">
                                            Harga per 1000: {formatPrice(Math.round(multiplierForm.price / (multiplierForm.quantity / 1000)))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Status & Flags */}
                            <div className="space-y-4">
                                <h4 className="font-semibold text-sm text-muted-foreground flex items-center gap-2">
                                    <Settings className="w-4 h-4" />
                                    Status & Flags
                                </h4>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <Label className="text-sm font-medium">Status Aktif</Label>
                                            <p className="text-xs text-muted-foreground">Layanan akan muncul di frontend</p>
                                        </div>
                                        <Switch
                                            checked={serviceForm.is_active}
                                            onCheckedChange={(checked) => 
                                                setServiceForm(prev => ({ ...prev, is_active: checked }))
                                            }
                                        />
                                    </div>

                                    <div className="flex items-center justify-between">
                                        <div>
                                            <Label className="text-sm font-medium">Best Seller</Label>
                                            <p className="text-xs text-muted-foreground">Tandai sebagai produk terlaris</p>
                                        </div>
                                        <Switch
                                            checked={serviceForm.is_best_seller}
                                            onCheckedChange={(checked) => 
                                                setServiceForm(prev => ({ ...prev, is_best_seller: checked }))
                                            }
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center justify-between">
                                    <div>
                                        <Label className="text-sm font-medium">Custom Pricing</Label>
                                        <p className="text-xs text-muted-foreground">Aktifkan paket harga custom</p>
                                    </div>
                                    <Switch
                                        checked={serviceForm.custom_pricing_enabled}
                                        onCheckedChange={(checked) => 
                                            setServiceForm(prev => ({ ...prev, custom_pricing_enabled: checked }))
                                        }
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="sticky bottom-0 bg-card border-t border-border p-4 flex gap-3">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setShowServiceModal(false);
                                    resetServiceForm();
                                }}
                                className="flex-1"
                            >
                                Batal
                            </Button>
                            <Button
                                onClick={handleAddOrUpdateService}
                                className="flex-1"
                                disabled={serviceForm.multiplier_options.length === 0}
                            >
                                <Save className="w-4 h-4 mr-2" />
                                {editingService ? 'Update Layanan' : 'Simpan Layanan'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Admin;