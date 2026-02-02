import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getGuestId, hasGuestId } from "@/lib/guest";
import { Loader2, Package, Clock, CheckCircle2, XCircle, ChevronRight, History, ShoppingBag } from "lucide-react";

interface Order {
  id: string;
  total_amount: number;
  status: string;
  created_at: string;
}

const statusConfig = {
  pending: { label: "Menunggu", color: "bg-amber-500/10 text-amber-500 border-amber-500/20", icon: Clock },
  paid: { label: "Lunas", color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", icon: CheckCircle2 },
  completed: { label: "Selesai", color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", icon: CheckCircle2 },
  cancelled: { label: "Batal", color: "bg-red-500/10 text-red-500 border-red-500/20", icon: XCircle },
  expired: { label: "Expired", color: "bg-red-500/10 text-red-500 border-red-500/20", icon: XCircle },
};

const Orders = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    const user = getCurrentUser();

    let query = supabase.from('orders').select('id, total_amount, status, created_at');

    if (user && isAdmin()) {
      // Admin sees all
    } else if (user) {
      query = query.eq('user_id', user.id);
    } else if (hasGuestId()) {
      query = query.eq('guest_id', getGuestId());
    } else {
      setLoading(false);
      return;
    }

    const { data } = await query.order('created_at', { ascending: false });
    setOrders((data as Order[]) || []);
    setLoading(false);
  };

  const formatPrice = (price: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
  const formatDate = (dateString: string) => new Date(dateString).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const getStatusConfig = (status: string) => statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;

  if (loading) return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen">
      <Navbar />

      <div className="container mx-auto px-4 py-6 sm:py-8">
        {/* Header */}
        <div className="flex items-center gap-3 sm:gap-4 mb-6 sm:mb-8 animate-in">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gradient-primary flex items-center justify-center">
            <History className="w-5 h-5 sm:w-6 sm:h-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Riwayat Pesanan</h1>
            <p className="text-sm text-muted-foreground">{orders.length} pesanan</p>
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="text-center py-12 sm:py-20 bg-card border border-border rounded-xl sm:rounded-2xl animate-in">
            <ShoppingBag className="w-12 h-12 sm:w-16 sm:h-16 text-muted-foreground mx-auto mb-3 sm:mb-4" />
            <h3 className="text-lg sm:text-xl font-semibold mb-2">Belum Ada Pesanan</h3>
            <p className="text-sm text-muted-foreground mb-4 sm:mb-6">Ayo mulai belanja sekarang!</p>
            <Button onClick={() => navigate('/')}>Mulai Belanja</Button>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order, index) => {
              const config = getStatusConfig(order.status);
              const StatusIcon = config.icon;

              return (
                <Link
                  key={order.id}
                  to={`/order/${order.id}`}
                  className="block animate-in"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="bg-card border border-border rounded-xl p-3 sm:p-4 flex items-center gap-3 sm:gap-4 active:opacity-90">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Package className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="font-mono text-[10px] sm:text-xs text-muted-foreground mb-1">#{order.id.slice(0, 8).toUpperCase()}</p>
                      <p className="font-bold text-sm sm:text-base text-primary">{formatPrice(order.total_amount)}</p>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-medium border ${config.color}`}>
                        <StatusIcon className="w-3 h-3" />
                        {config.label}
                      </span>
                      <p className="text-[10px] sm:text-xs text-muted-foreground mt-1">{formatDate(order.created_at)}</p>
                    </div>

                    <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground flex-shrink-0" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Orders;
