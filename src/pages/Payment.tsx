import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { clearCart } from "@/lib/cart";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import QRCode from 'qrcode';
import { Loader2, CheckCircle2, XCircle, Clock, Download, RefreshCw, ArrowLeft, CreditCard } from "lucide-react";

interface Order {
  id: string;
  total_amount: number;
  status: string;
  qr_link: string | null;
  trx_id: string | null;
  created_at: string;
  paid_at: string | null;
  is_guest: boolean | null;
  guest_email: string | null;
}

const Payment = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { showSuccess, showError } = useAlertPopup();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [qrCodeUrl, setQrCodeUrl] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'success' | 'expired'>('pending');

  const paymentCheckedRef = useRef(false);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  const handlePaymentSuccess = useCallback(async () => {
    if (paymentCheckedRef.current) return;
    paymentCheckedRef.current = true;

    console.log('[Payment] Starting handlePaymentSuccess for order:', orderId);

    try {
      // Catatan:
      // Fulfillment (assign stok + update status + kirim email) sekarang dilakukan server-side
      // di edge function `pakasir` saat status transaksi sudah `completed`.
      clearCart();
      setPaymentStatus('success');
      showSuccess("Pembayaran Berhasil!", "Pesanan Anda telah diproses");

      // Refresh data order dari DB (supaya status/order item sinkron)
      if (orderId) {
        const { data: updatedOrder } = await supabase
          .from('orders')
          .select('*')
          .eq('id', orderId)
          .maybeSingle();
        if (updatedOrder) setOrder(updatedOrder as Order);
      }
    } catch (error) {
      console.error('[Payment] Payment error:', error);
      paymentCheckedRef.current = false;
    }
  }, [orderId, showSuccess]);

  const checkPaymentStatus = useCallback(async () => {
    if (!order || paymentStatus !== 'pending') return;

    setVerifying(true);
    try {
      const payableAmount = Number(order.trx_id) || order.total_amount;
      // Menggunakan Pakasir untuk cek status pembayaran
      const { data, error } = await supabase.functions.invoke('pakasir', {
        body: {
          action: 'check',
          // IMPORTANT: amount must match Pakasir's transactiondetail amount.
          // We persist the correct amount to orders.trx_id during create.
          amount: payableAmount,
          order_id: order.id
        }
      });

      if (error) throw error;

       if (data?.paid && data?.status === 'completed') {
        await handlePaymentSuccess();
      }
    } catch (error) {
      console.error('Check status error:', error);
    } finally {
      setVerifying(false);
    }
  }, [order, paymentStatus, handlePaymentSuccess]);

  useEffect(() => {
    const loadOrder = async () => {
      if (!orderId) return;

      const { data, error } = await supabase.from('orders').select('*').eq('id', orderId).single();
      if (error || !data) {
        showError("Error", "Pesanan tidak ditemukan");
        navigate('/');
        return;
      }

      const orderData = data as Order;
      setOrder(orderData);

      if (orderData.status === 'paid') {
        setPaymentStatus('success');
        setLoading(false);
        return;
      }

      if (orderData.status === 'expired' || orderData.status === 'cancelled') {
        setPaymentStatus('expired');
        setLoading(false);
        return;
      }

      try {
        // Menggunakan Pakasir untuk membuat QRIS
        const { data: createData, error: createError } = await supabase.functions.invoke('pakasir', {
          body: {
            action: 'create',
            amount: orderData.total_amount,
            order_id: orderData.id
          }
        });

        if (createError) throw createError;

        if (createData?.success && createData?.qrString) {
          // Generate QR code dari QRIS string
          const qrDataUrl = await QRCode.toDataURL(createData.qrString, {
            width: 400,
            margin: 2,
            color: { dark: '#000000', light: '#ffffff' }
          });
           setQrCodeUrl(qrDataUrl);

          // Best-effort local state update: use Pakasir's payable amount if provided
          const checkAmount = Number(createData?.paymentMeta?.totalPayment ?? createData?.paymentMeta?.amount);
          if (Number.isFinite(checkAmount) && checkAmount > 0) {
            setOrder(prev => (prev ? ({ ...prev, trx_id: String(Math.trunc(checkAmount)), qr_link: createData.qrString }) : prev));
          }
        } else {
          throw new Error(createData?.error || 'Gagal membuat QRIS');
        }
      } catch (error: any) {
        console.error('QRIS error:', error);
        showError("Error", error.message || "Gagal membuat QRIS");
      }

      setLoading(false);
    };

    loadOrder();
  }, [orderId, navigate, showError]);

  // Auto-polling untuk cek status pembayaran setiap 5 detik
  useEffect(() => {
    if (paymentStatus === 'pending' && order) {
      pollingRef.current = setInterval(checkPaymentStatus, 5000);
      return () => {
        if (pollingRef.current) clearInterval(pollingRef.current);
      };
    }
  }, [paymentStatus, order, checkPaymentStatus]);

  const handleCancelOrder = async () => {
    if (!orderId) return;
    await supabase.from('orders').update({ status: 'cancelled' }).eq('id', orderId);
    showSuccess("Dibatalkan", "Pesanan dibatalkan");
    navigate('/');
  };

  const downloadQRCode = () => {
    if (!qrCodeUrl) return;
    const link = document.createElement('a');
    link.download = `QRIS-${orderId?.slice(0, 8)}.png`;
    link.href = qrCodeUrl;
    link.click();
  };

  const formatPrice = (price: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <div className="container mx-auto px-4 py-6 sm:py-8">
        <div className="max-w-md mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6 animate-in">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gradient-primary flex items-center justify-center">
              <CreditCard className="w-5 h-5 sm:w-6 sm:h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Pembayaran QRIS</h1>
              <p className="text-muted-foreground text-sm">#{orderId?.slice(0, 8).toUpperCase()}</p>
            </div>
          </div>

          {/* Success State */}
          {paymentStatus === 'success' && (
            <div className="bg-card border border-border rounded-xl p-6 sm:p-8 text-center animate-in">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10 text-emerald-500" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-emerald-500 mb-2">Pembayaran Berhasil!</h2>
              <p className="text-muted-foreground mb-6 text-sm sm:text-base">Pesanan Anda telah diproses.</p>
              <Button onClick={() => navigate(`/order/${orderId}`)} className="w-full">
                Lihat Detail Pesanan
              </Button>
            </div>
          )}

          {/* Expired State */}
          {paymentStatus === 'expired' && (
            <div className="bg-card border border-border rounded-xl p-6 sm:p-8 text-center animate-in">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4">
                <XCircle className="w-8 h-8 sm:w-10 sm:h-10 text-red-500" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-red-500 mb-2">Pembayaran Kedaluwarsa</h2>
              <p className="text-muted-foreground mb-6 text-sm sm:text-base">Waktu pembayaran telah habis.</p>
              <Button variant="outline" onClick={() => navigate('/')} className="w-full gap-2">
                <ArrowLeft className="w-4 h-4" /> Kembali
              </Button>
            </div>
          )}

          {/* Pending State */}
          {paymentStatus === 'pending' && (
            <div className="bg-card border border-border rounded-xl overflow-hidden animate-in">
              {/* Amount */}
              <div className="p-4 sm:p-6 text-center bg-muted/30 border-b border-border">
                <p className="text-sm text-muted-foreground mb-1">Total Pembayaran</p>
                 <p className="text-2xl sm:text-3xl font-bold text-primary">
                   {formatPrice((Number(order?.trx_id) || order?.total_amount || 0))}
                 </p>
              </div>

              {/* QR Code */}
              <div className="p-4 sm:p-6">
                <div className="bg-white rounded-xl p-3 sm:p-4 mb-4">
                  {qrCodeUrl ? (
                    <img src={qrCodeUrl} alt="QRIS" className="w-full max-w-[280px] mx-auto" />
                  ) : (
                    <div className="h-[280px] flex items-center justify-center">
                      <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
                    </div>
                  )}
                </div>

                <p className="text-center text-xs sm:text-sm text-muted-foreground mb-4">
                  Scan dengan aplikasi e-wallet atau mobile banking
                </p>

                <div className="grid grid-cols-2 gap-2 sm:gap-3 mb-4">
                  <Button variant="outline" onClick={downloadQRCode} disabled={!qrCodeUrl} className="gap-2 h-10 sm:h-11">
                    <Download className="w-4 h-4" /> Download
                  </Button>
                  <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-muted-foreground border border-border rounded-md h-10 sm:h-11">
                    <Loader2 className="w-4 h-4 animate-spin" /> Auto-check
                  </div>
                </div>

                {/* Manual Check Button */}
                <Button
                  variant="outline"
                  onClick={checkPaymentStatus}
                  disabled={verifying}
                  className="w-full gap-2 mb-4"
                >
                  {verifying ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  Cek Status Pembayaran
                </Button>

                <div className="flex items-center justify-center gap-2 py-2.5 sm:py-3 px-4 rounded-lg bg-amber-500/10 border border-amber-500/20 mb-4">
                  <Clock className="w-4 h-4 text-amber-500" />
                  <span className="text-xs sm:text-sm text-amber-500">Menunggu Pembayaran</span>
                </div>

                <Button variant="ghost" onClick={handleCancelOrder} className="w-full text-destructive h-10 sm:h-11">
                  Batalkan Pesanan
                </Button>
              </div>
            </div>
          )}

          {/* Footer */}
          <p className="text-center text-xs text-muted-foreground mt-6">
            Pembayaran diproses oleh{' '}
            <a
              href="https://pakasir.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              Pakasir
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Payment;
