import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getGuestId, hasGuestId } from "@/lib/guest";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import { Loader2, Package, Copy, CheckCircle2, Clock, XCircle, ArrowLeft, FileText, BookOpen, ChevronDown, AlertTriangle, Users, Heart, Eye, MessageCircle, Share, RefreshCw } from "lucide-react";

interface OrderItem {
  id: string;
  price: number;
  product_id: string;
  products: { name: string; login_instructions?: string | null } | null;
  product_stocks: { content: string } | null;
}

interface SocialBoostOrder {
  id: string;
  order_id: number;
  service_id: number;
  service_name: string;
  category: string;
  target: string;
  quantity: number;
  price: number;
  status: string;
  created_at: string;
  updated_at: string;
}

interface Order {
  id: string;
  total_amount: number;
  status: string;
  created_at: string;
  paid_at: string | null;
  user_id: string;
  guest_id: string | null;
}

const statusConfig = {
  pending: { label: "Menunggu", color: "bg-amber-500/10 text-amber-500 border-amber-500/20", icon: Clock },
  pending_payment: { label: "Menunggu Bayar", color: "bg-amber-500/10 text-amber-500 border-amber-500/20", icon: Clock },
  processing: { label: "Diproses", color: "bg-blue-500/10 text-blue-500 border-blue-500/20", icon: RefreshCw },
  paid: { label: "Lunas", color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", icon: CheckCircle2 },
  completed: { label: "Selesai", color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", icon: CheckCircle2 },
  cancelled: { label: "Batal", color: "bg-red-500/10 text-red-500 border-red-500/20", icon: XCircle },
  expired: { label: "Expired", color: "bg-red-500/10 text-red-500 border-red-500/20", icon: XCircle },
  failed: { label: "Gagal", color: "bg-red-500/10 text-red-500 border-red-500/20", icon: XCircle },
};

const OrderDetail = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { showError, showSuccess } = useAlertPopup();

  const [order, setOrder] = useState<Order | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [socialBoostOrders, setSocialBoostOrders] = useState<SocialBoostOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [checkingBoostStatus, setCheckingBoostStatus] = useState(false);

  useEffect(() => { fetchOrderDetails(); }, [orderId]);

  const fetchOrderDetails = async () => {
    if (!orderId) return;

    try {
      const { data: orderData } = await supabase.from('orders').select('*').eq('id', orderId).single();
      if (!orderData) { showError("Error", "Tidak ditemukan"); navigate('/orders'); return; }

      const user = getCurrentUser();
      if (!(user && orderData.user_id === user.id) && !(!user && hasGuestId() && orderData.guest_id === getGuestId()) && !isAdmin()) {
        showError("Akses Ditolak", ""); navigate('/orders'); return;
      }

      setOrder(orderData as Order);
      
      // Fetch digital order items
      const { data: itemsData } = await supabase.from('order_items').select(`id, price, product_id, products:product_id (name), product_stocks:product_stock_id (content)`).eq('order_id', orderId);
      setOrderItems((itemsData as unknown as OrderItem[]) || []);

      // Fetch social boost orders linked to this payment
      const { data: boostData } = await (supabase as any)
        .from('social_boost_orders')
        .select('*')
        .eq('payment_order_id', orderId)
        .order('created_at', { ascending: false });
      
      setSocialBoostOrders((boostData as SocialBoostOrder[]) || []);
    } catch (error) { console.error('Error:', error); }
    finally { setLoading(false); }
  };

  // Check boost order status from Medanpedia
  const checkBoostStatus = async (boostOrder: SocialBoostOrder) => {
    if (!boostOrder.order_id || boostOrder.order_id === 0) {
      showError("Error", "Order ID Medanpedia tidak tersedia");
      return;
    }

    try {
      setCheckingBoostStatus(true);
      const { data, error } = await supabase.functions.invoke('medanpedia', {
        body: { action: 'status', order_id: boostOrder.order_id }
      });

      if (error) throw error;

      if (data?.status && data?.data) {
        const medanStatus = data.data.status?.toLowerCase();
        let newStatus = boostOrder.status;
        
        if (medanStatus === 'completed') newStatus = 'completed';
        else if (medanStatus === 'in progress' || medanStatus === 'processing') newStatus = 'processing';
        else if (medanStatus === 'partial') newStatus = 'completed';
        else if (medanStatus === 'canceled' || medanStatus === 'cancelled') newStatus = 'failed';

        // Update local state
        setSocialBoostOrders(prev => 
          prev.map(o => o.id === boostOrder.id ? { ...o, status: newStatus } : o)
        );

        showSuccess("Status Update", `Status: ${data.data.status}`);
      } else {
        showError("Error", data?.msg || "Gagal cek status");
      }
    } catch (err) {
      console.error('Check boost status error:', err);
      showError("Error", "Gagal cek status order");
    } finally {
      setCheckingBoostStatus(false);
    }
  };

  const copyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    showSuccess("Disalin", "");
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const formatPrice = (price: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
  const formatDate = (dateString: string) => new Date(dateString).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const formatNumber = (num: number) => new Intl.NumberFormat('id-ID').format(num);
  const getStatusConfig = (status: string) => statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;

  // Get icon for boost category
  const getBoostIcon = (category: string) => {
    const cat = category.toLowerCase();
    if (cat.includes('follower')) return Users;
    if (cat.includes('like')) return Heart;
    if (cat.includes('view')) return Eye;
    if (cat.includes('comment')) return MessageCircle;
    if (cat.includes('share')) return Share;
    return Users;
  };

  if (loading) return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (!order) return null;

  const config = getStatusConfig(order.status);
  const StatusIcon = config.icon;
  const isPaid = order.status === 'paid' || order.status === 'completed';
  const hasDigitalItems = orderItems.length > 0;
  const hasBoostOrders = socialBoostOrders.length > 0;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <div className="container mx-auto px-4 py-6 sm:py-8">
        <div className="max-w-2xl mx-auto">
          <Link to="/orders" className="inline-flex items-center gap-2 text-sm text-muted-foreground active:text-foreground mb-4 sm:mb-6">
            <ArrowLeft className="w-4 h-4" /> Kembali
          </Link>

          {/* Header */}
          <div className="flex items-center gap-3 sm:gap-4 mb-4 sm:mb-6 animate-in">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gradient-primary flex items-center justify-center">
              <FileText className="w-5 h-5 sm:w-6 sm:h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Detail Pesanan</h1>
              <p className="font-mono text-xs sm:text-sm text-muted-foreground">#{orderId?.slice(0, 8).toUpperCase()}</p>
            </div>
          </div>

          {/* Order Summary */}
          <div className="bg-card border border-border rounded-xl p-4 sm:p-5 mb-4 sm:mb-6 animate-in">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <div>
                <p className="text-xs sm:text-sm text-muted-foreground mb-1">Total</p>
                <p className="text-xl sm:text-2xl font-bold text-primary">{formatPrice(order.total_amount)}</p>
              </div>
              <span className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-xs sm:text-sm font-medium border ${config.color}`}>
                <StatusIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                {config.label}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">{formatDate(order.created_at)}</p>
          </div>

          {/* Panduan Login - Above Products (only for digital items) */}
          {isPaid && hasDigitalItems && orderItems.some(item => item.products?.login_instructions) && (
            <div className="mb-4 sm:mb-6 rounded-xl overflow-hidden border-2 border-orange-400/50 bg-gradient-to-br from-amber-500/10 via-orange-500/10 to-red-500/10 animate-in">
              {/* Header - Clickable */}
              <button
                onClick={() => setShowInstructions(!showInstructions)}
                className="w-full flex items-center justify-between p-3 sm:p-4 hover:bg-orange-500/5 transition-colors"
              >
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-500 via-orange-500 to-red-500 flex items-center justify-center shadow-lg shadow-orange-500/30">
                    <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                  </div>
                  <div className="text-left">
                    <h5 className="text-sm sm:text-base font-bold text-orange-600">⚠️ PANDUAN LOGIN - WAJIB BACA!</h5>
                    <p className="text-[10px] sm:text-xs text-orange-500/80">
                      {showInstructions ? 'Klik untuk sembunyikan' : 'Klik untuk lihat panduan penting'}
                    </p>
                  </div>
                </div>
                <ChevronDown className={`w-5 h-5 sm:w-6 sm:h-6 text-orange-500 transition-transform duration-300 ${showInstructions ? 'rotate-180' : ''}`} />
              </button>

              {/* Content - Collapsible & Scrollable */}
              {showInstructions && (
                <div className="px-3 sm:px-4 pb-3 sm:pb-4 animate-in">
                  <div className="space-y-3">
                    {orderItems.filter(item => item.products?.login_instructions).map((item, idx) => (
                      <div key={idx} className="bg-white/90 dark:bg-slate-900/90 rounded-lg border-2 border-orange-300/50 overflow-hidden">
                        <div className="bg-gradient-to-r from-amber-500/20 to-orange-500/20 px-3 sm:px-4 py-2 border-b border-orange-300/30">
                          <h6 className="text-xs sm:text-sm font-bold text-orange-700 dark:text-orange-400">
                            📦 {item.products?.name}
                          </h6>
                        </div>
                        <div className="p-3 sm:p-4 max-h-48 sm:max-h-64 overflow-y-auto">
                          <pre className="text-xs sm:text-sm font-mono whitespace-pre-wrap break-all text-foreground leading-relaxed">
                            {item.products?.login_instructions}
                          </pre>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 p-2 sm:p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                    <p className="text-xs sm:text-sm text-red-600 dark:text-red-400 text-center font-medium">
                      🚨 Ikuti panduan dengan benar untuk menghindari masalah login!
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Digital Order Items */}
          {hasDigitalItems && (
            <div className="space-y-3 sm:space-y-4 mb-6">
              <h3 className="font-semibold text-sm sm:text-base flex items-center gap-2">
                <Package className="w-4 h-4 text-primary" />
                Produk Digital ({orderItems.length})
              </h3>

              {orderItems.map((item, index) => (
                <div
                  key={item.id}
                  className="bg-card border border-border rounded-xl p-3 sm:p-4 animate-in"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="flex justify-between mb-2 sm:mb-3">
                    <h4 className="font-medium text-sm sm:text-base">{item.products?.name || 'Unknown'}</h4>
                    <span className="font-bold text-sm sm:text-base text-primary">{formatPrice(item.price)}</span>
                  </div>

                  {isPaid && item.product_stocks?.content && (
                    <div className="bg-muted rounded-lg p-2.5 sm:p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] sm:text-xs uppercase text-muted-foreground">Data Akun</span>
                        <Button variant="ghost" size="sm" onClick={() => copyToClipboard(item.product_stocks!.content, index)} className="h-6 sm:h-7 gap-1 text-[10px] sm:text-xs">
                          {copiedIndex === index ? <CheckCircle2 className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                          {copiedIndex === index ? 'Disalin' : 'Salin'}
                        </Button>
                      </div>
                      <pre className="text-xs sm:text-sm font-mono whitespace-pre-wrap break-all bg-background p-2.5 sm:p-3 rounded">
                        {item.product_stocks.content}
                      </pre>
                    </div>
                  )}

                  {!isPaid && (
                    <div className="flex items-center gap-2 p-2.5 sm:p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                      <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500" />
                      <span className="text-xs sm:text-sm text-amber-500">Bayar untuk melihat data akun</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Social Boost Orders */}
          {hasBoostOrders && (
            <div className="space-y-3 sm:space-y-4">
              <h3 className="font-semibold text-sm sm:text-base flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-500" />
                Social Boost ({socialBoostOrders.length})
              </h3>

              {socialBoostOrders.map((boost, index) => {
                const boostConfig = getStatusConfig(boost.status);
                const BoostStatusIcon = boostConfig.icon;
                const BoostIcon = getBoostIcon(boost.category);

                return (
                  <div
                    key={boost.id}
                    className="bg-card border border-border rounded-xl p-3 sm:p-4 animate-in"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                          <BoostIcon className="w-4 h-4 text-blue-500" />
                        </div>
                        <div>
                          <h4 className="font-medium text-sm sm:text-base line-clamp-1">{boost.service_name}</h4>
                          <p className="text-[10px] sm:text-xs text-muted-foreground">{boost.category}</p>
                        </div>
                      </div>
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] sm:text-xs font-medium border ${boostConfig.color}`}>
                        <BoostStatusIcon className="w-3 h-3" />
                        {boostConfig.label}
                      </span>
                    </div>

                    {/* Details */}
                    <div className="grid grid-cols-2 gap-2 text-xs sm:text-sm mb-3">
                      <div className="bg-muted/50 rounded-lg p-2">
                        <span className="text-muted-foreground block text-[10px] sm:text-xs">Target</span>
                        <span className="font-mono break-all">{boost.target}</span>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-2">
                        <span className="text-muted-foreground block text-[10px] sm:text-xs">Quantity</span>
                        <span className="font-bold">{formatNumber(boost.quantity)}</span>
                      </div>
                    </div>

                    {/* Order ID & Price */}
                    <div className="flex items-center justify-between pt-2 border-t border-border/50">
                      <div className="text-xs text-muted-foreground">
                        {boost.order_id > 0 ? (
                          <span className="font-mono">ID: {boost.order_id}</span>
                        ) : (
                          <span className="italic">Menunggu proses...</span>
                        )}
                      </div>
                      <span className="font-bold text-sm text-primary">{formatPrice(boost.price)}</span>
                    </div>

                    {/* Check Status Button (only for processing orders with order_id) */}
                    {boost.order_id > 0 && boost.status === 'processing' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => checkBoostStatus(boost)}
                        disabled={checkingBoostStatus}
                        className="w-full mt-3 gap-2 h-8 text-xs"
                      >
                        {checkingBoostStatus ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3 h-3" />
                        )}
                        Cek Status Terbaru
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Empty State */}
          {!hasDigitalItems && !hasBoostOrders && (
            <div className="text-center py-8 bg-muted/30 rounded-xl border border-border">
              <Package className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">Tidak ada item dalam pesanan ini</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OrderDetail;
