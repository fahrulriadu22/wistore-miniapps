import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Trash2, Plus, Minus, ArrowRight, Package, Loader2, ShoppingBag } from "lucide-react";
import { getCart, removeFromCart, updateQuantity, CartItem, getCartTotal } from "@/lib/cart";
import { getCurrentUser } from "@/lib/auth";
import { getGuestId } from "@/lib/guest";
import { supabase } from "@/integrations/supabase/client";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import { GuestEmailDialog } from "@/components/GuestEmailDialog";

type PaymentGateway = 'tokopay' | 'orderkuota';

interface PaymentGatewayRow {
  id: string;
  gateway_name: string;
  is_active: boolean;
  settings: Record<string, any>;
}

function QuantityControl({ value, min, max, onChange }: { value: number, min: number, max: number, onChange: (val: number) => void }) {
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const currentVal = useRef(value);

  useEffect(() => { currentVal.current = value; }, [value]);

  const stop = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  };

  const start = (diff: number) => {
    stop();
    const nextVal = currentVal.current + diff;
    if (nextVal >= min && nextVal <= max) onChange(nextVal);

    timeoutRef.current = setTimeout(() => {
      intervalRef.current = setInterval(() => {
        const rapidNext = currentVal.current + diff;
        if (rapidNext >= min && rapidNext <= max) {
          onChange(rapidNext);
        } else {
          stop();
        }
      }, 80);
    }, 400);
  };

  return (
    <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-1 border border-border/50">
      <Button
        variant="ghost"
        size="icon"
        disabled={value <= min}
        className="h-7 w-7 rounded-md hover:bg-background shadow-sm disabled:opacity-30 flex-shrink-0 cursor-pointer select-none"
        onMouseDown={() => start(-1)}
        onMouseUp={stop}
        onMouseLeave={stop}
        onTouchStart={() => start(-1)}
        onTouchEnd={stop}
      >
        <Minus className="w-3 h-3" />
      </Button>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          const val = parseInt(e.target.value);
          if (!isNaN(val)) onChange(val);
        }}
        className="w-12 text-center text-sm font-semibold bg-transparent border-none focus:ring-0 p-0 m-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <Button
        variant="ghost"
        size="icon"
        disabled={value >= max}
        className="h-7 w-7 rounded-md hover:bg-background shadow-sm disabled:opacity-30 flex-shrink-0 cursor-pointer select-none"
        onMouseDown={() => start(1)}
        onMouseUp={stop}
        onMouseLeave={stop}
        onTouchStart={() => start(1)}
        onTouchEnd={stop}
      >
        <Plus className="w-3 h-3" />
      </Button>
    </div>
  );
}

const Cart = () => {
  const navigate = useNavigate();
  const { showSuccess, showError, showWarning } = useAlertPopup();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [stockAvailable, setStockAvailable] = useState<Record<string, number>>({});
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);

  useEffect(() => {
    loadCart();
    const handleCartUpdate = () => loadCart();
    window.addEventListener('cart-updated', handleCartUpdate);
    return () => window.removeEventListener('cart-updated', handleCartUpdate);
  }, []);

  const loadCart = async () => {
    const cartItems = getCart();
    setCart(cartItems);

    const stockMap: Record<string, number> = {};
    for (const item of cartItems) {
      const { data: stockCount } = await supabase.rpc('get_product_stock_count', { p_product_id: item.productId });
      stockMap[item.productId] = stockCount || 0;
    }
    setStockAvailable(stockMap);
  };

  const handleRemove = (productId: string) => {
    removeFromCart(productId);
    showSuccess("Dihapus", "Produk dihapus dari keranjang");
  };

  const handleUpdateQuantity = (productId: string, newQuantity: number) => {
    const item = cart.find(i => i.productId === productId);
    if (!item) return;

    const min = item.min_order || 1;
    if (newQuantity < min) {
      updateQuantity(productId, min);
      return;
    }

    const maxStock = stockAvailable[productId] || 0;
    const maxOrder = item.max_order || 1000;
    const limit = Math.min(maxStock, maxOrder);

    if (newQuantity > limit) {
      if (limit === maxStock) showWarning("Stok Terbatas", `Stok tersedia hanya ${maxStock}`);
      else showWarning("Batas Pembelian", `Maksimal pembelian ${maxOrder} item`);

      updateQuantity(productId, limit);
      return;
    }
    updateQuantity(productId, newQuantity);
  };

  const handleCheckoutClick = () => {
    for (const item of cart) {
      const available = stockAvailable[item.productId] || 0;
      if (item.quantity > available) {
        showError("Stok Tidak Cukup", `Stok ${item.name} tidak mencukupi`);
        return;
      }
    }
    const user = getCurrentUser();
    if (!user) setEmailDialogOpen(true);
    else processCheckout(user.email || null);
  };

  const fetchActiveGateway = async (): Promise<PaymentGateway> => {
    try {
      const { data } = await (supabase.from('payment_gateway_settings' as any) as any).select('*').eq('is_active', true).maybeSingle() as { data: PaymentGatewayRow | null };
      if (!data) return 'tokopay';
      return data.gateway_name as PaymentGateway;
    } catch { return 'tokopay'; }
  };

  const processCheckout = async (guestEmail: string | null) => {
    setLoading(true);
    setEmailDialogOpen(false);

    try {
      const user = getCurrentUser();
      const isGuest = !user;
      const guestId = isGuest ? getGuestId() : null;
      let finalUserId: string | null = null;

      if (user) {
        // Logged in user - cek apakah admin (admin tidak ada di DB)
        if (user.is_admin) {
          // Admin checkout - buat sebagai guest dengan email admin
          const { data: order, error: orderError } = await supabase.from('orders').insert([{
            user_id: user.id,
            total_amount: getCartTotal(),
            status: 'pending',
            is_guest: true,
            guest_email: user.email,
          }]).select().single();

          if (orderError) throw orderError;
          if (!order) throw new Error("Failed to create order");

          for (const item of cart) {
            const { error: itemError } = await supabase.from('order_items').insert({
              order_id: order.id,
              product_id: item.productId,
              quantity: item.quantity,
              price_at_time: item.price,
              price: item.price * item.quantity
            });
            if (itemError) throw itemError;
          }

          navigate(`/payment/${order.id}`);
          return;
        }

        // Regular user - use their ID
        finalUserId = user.id;
      } else {
        // Guest user - create or find guest
        const guestPhone = `guest_${guestId}`;
        const { data: existingGuest } = await supabase.from('users').select('id').eq('phone', guestPhone).maybeSingle();

        if (existingGuest) {
          finalUserId = existingGuest.id;
        } else {
          const { data: newGuest, error: guestError } = await supabase.from('users').insert({
            name: 'Guest',
            phone: guestPhone,
            password_hash: 'guest',
            is_admin: false
          }).select().single();

          if (guestError) throw guestError;
          finalUserId = newGuest?.id || null;
        }
      }

      // Create order
      const { data: order, error: orderError } = await supabase.from('orders').insert([{
        user_id: finalUserId,
        total_amount: getCartTotal(),
        status: 'pending',
        is_guest: isGuest,
        guest_id: guestId,
        guest_email: guestEmail
      }]).select().single();

      if (orderError) throw orderError;
      if (!order) throw new Error("Failed to create order");

      for (const item of cart) {
        const { error: itemError } = await supabase.from('order_items').insert({
          order_id: order.id,
          product_id: item.productId,
          quantity: item.quantity,
          price_at_time: item.price,
          price: item.price * item.quantity
        });
        if (itemError) throw itemError;
      }

      navigate(`/payment/${order.id}`);
    } catch (error: any) {
      console.error('Checkout error:', error);
      showError("Gagal", error.message || "Gagal memproses pesanan");
      setLoading(false);
    }
  };

  const formatPrice = (price: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
  const total = getCartTotal();

  return (
    <div className="min-h-screen bg-background pb-32 sm:pb-10">
      <Navbar />

      <div className="container mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6 animate-in">
          <div className="w-12 h-12 rounded-xl bg-gradient-primary flex items-center justify-center shadow-lg shadow-primary/20">
            <ShoppingCart className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Keranjang</h1>
            <p className="text-sm text-muted-foreground">{cart.length} produk tersimpan</p>
          </div>
        </div>

        {cart.length === 0 ? (
          <div className="text-center py-16 bg-card border border-border border-dashed rounded-2xl animate-in">
            <div className="w-20 h-20 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <ShoppingBag className="w-10 h-10 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Keranjang Kosong</h3>
            <p className="text-muted-foreground mb-6">Belum ada produk yang ditambahkan</p>
            <Button onClick={() => navigate('/')} className="h-11 px-8 rounded-xl">Mulai Belanja</Button>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Cart Items List */}
            <div className="flex-1 space-y-4">
              {cart.map((item, index) => (
                <div
                  key={item.productId}
                  className="bg-card border border-border rounded-2xl p-4 flex gap-4 animate-in"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  {/* Image */}
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl bg-muted overflow-hidden flex-shrink-0 border border-border/50">
                    {item.image_url ? (
                      <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="w-8 h-8 text-muted-foreground/30" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between py-1">
                    <div>
                      <h3 className="font-semibold text-base sm:text-lg line-clamp-2 leading-tight mb-1">{item.name}</h3>
                      <p className="text-primary font-bold text-lg">{formatPrice(item.price)}</p>
                    </div>

                    <div className="flex items-center justify-between mt-3">
                      <QuantityControl
                        value={item.quantity}
                        min={item.min_order || 1}
                        max={Math.min(item.max_order || 1000, stockAvailable[item.productId] || 0)}
                        onChange={(val) => handleUpdateQuantity(item.productId, val)}
                      />

                      <button
                        onClick={() => handleRemove(item.productId)}
                        className="w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-full transition-colors flex-shrink-0"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Summary (Sticky) */}
            <div className="hidden lg:block w-96 flex-shrink-0">
              <div className="sticky top-24 bg-card border border-border rounded-2xl p-6 shadow-sm">
                <h3 className="text-lg font-bold mb-4">Ringkasan Pesanan</h3>
                <div className="space-y-3 mb-6">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Total Item</span>
                    <span>{cart.reduce((acc, item) => acc + item.quantity, 0)} pcs</span>
                  </div>
                  <div className="h-px bg-border/50" />
                  <div className="flex justify-between items-center text-lg font-bold text-foreground">
                    <span>Total Harga</span>
                    <span className="text-primary">{formatPrice(total)}</span>
                  </div>
                </div>
                <Button
                  onClick={handleCheckoutClick}
                  disabled={loading}
                  className="w-full h-12 text-base font-bold bg-gradient-primary rounded-xl shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Checkout Sekarang"}
                </Button>
              </div>
            </div>

            {/* Mobile Fixed Bottom Bar */}
            <div className="lg:hidden fixed bottom-0 left-0 right-0 p-4 bg-background border-t border-border z-40 safe-area-bottom">
              <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground">Total Pembayaran</span>
                  <span className="text-xl font-bold text-primary">{formatPrice(total)}</span>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  {cart.reduce((acc, item) => acc + item.quantity, 0)} Item
                </div>
              </div>
              <Button
                onClick={handleCheckoutClick}
                disabled={loading}
                className="w-full h-12 text-base font-bold bg-gradient-primary rounded-xl shadow-lg shadow-primary/20 active:scale-[0.98] transition-transform"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Checkout"}
              </Button>
            </div>
          </div>
        )}
      </div>

      <GuestEmailDialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen} onConfirm={(email) => processCheckout(email)} loading={loading} />
    </div >
  );
};

export default Cart;
