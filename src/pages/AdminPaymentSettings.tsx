import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin } from "@/lib/auth";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import { Loader2, CreditCard, ArrowLeft, Save, CheckCircle2, AlertTriangle, Zap, QrCode, Shield } from "lucide-react";

type PaymentGateway = 'tokopay' | 'orderkuota';

interface PaymentGatewayRow {
  id: string;
  gateway_name: string;
  is_active: boolean;
  settings: Record<string, any>;
}

const AdminPaymentSettings = () => {
  const navigate = useNavigate();
  const { showSuccess, showError } = useAlertPopup();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeGateway, setActiveGateway] = useState<PaymentGateway>('tokopay');

  const [okUsername, setOkUsername] = useState('');
  const [okToken, setOkToken] = useState('');
  const [okQrisString, setOkQrisString] = useState('');

  useEffect(() => { if (!isAdmin()) { showError("Akses Ditolak", ""); navigate('/'); return; } fetchSettings(); }, []);

  const fetchSettings = async () => {
    try {
      const { data } = await (supabase.from('payment_gateway_settings' as any) as any).select('*') as { data: PaymentGatewayRow[] | null };
      if (data) {
        const activeRow = data.find((row) => row.is_active);
        if (activeRow) setActiveGateway(activeRow.gateway_name as PaymentGateway);
        const okRow = data.find((row) => row.gateway_name === 'orderkuota');
        if (okRow?.settings) { setOkUsername(okRow.settings.username || ''); setOkToken(okRow.settings.token || ''); setOkQrisString(okRow.settings.qris_string || ''); }
      }
    } catch (error) { console.error('Error:', error); }
    finally { setLoading(false); }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await (supabase.from('payment_gateway_settings' as any) as any).update({ is_active: false }).neq('gateway_name', '');
      await (supabase.from('payment_gateway_settings' as any) as any).upsert({ gateway_name: 'tokopay', is_active: activeGateway === 'tokopay', settings: {} }, { onConflict: 'gateway_name' });
      await (supabase.from('payment_gateway_settings' as any) as any).upsert({ gateway_name: 'orderkuota', is_active: activeGateway === 'orderkuota', settings: { username: okUsername, token: okToken, qris_string: okQrisString } }, { onConflict: 'gateway_name' });
      showSuccess("Berhasil", "Pengaturan disimpan");
    } catch (error) { showError("Error", "Gagal menyimpan"); }
    finally { setSaving(false); }
  };

  const gateways = [
    { id: 'tokopay' as PaymentGateway, name: 'TokoPay', desc: 'QRIS Real-time verifikasi otomatis', icon: Zap, color: 'bg-amber-500' },
    { id: 'orderkuota' as PaymentGateway, name: 'OrderKuota', desc: 'QRIS Dinamis verifikasi manual', icon: QrCode, color: 'bg-blue-500' },
  ];

  if (loading) return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <div className="container mx-auto px-4 py-6 sm:py-8">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 sm:gap-4 mb-6 sm:mb-8">
          <Button variant="ghost" size="icon" onClick={() => navigate('/admin')}><ArrowLeft className="w-5 h-5" /></Button>
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-500 flex items-center justify-center shadow-lg">
            <CreditCard className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Payment Gateway</h1>
            <p className="text-muted-foreground text-sm sm:text-base">Atur metode pembayaran</p>
          </div>
        </motion.div>

        {/* Desktop: 3 columns (2+1), Mobile: 1 column */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Settings - 2 columns on desktop */}
          <div className="lg:col-span-2 space-y-4 sm:space-y-6">
            {/* Gateway Selection */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-card border border-border rounded-xl p-4 sm:p-5">
              <h3 className="font-semibold mb-4">Pilih Gateway Aktif</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {gateways.map((gateway) => (
                  <motion.button
                    key={gateway.id}
                    onClick={() => setActiveGateway(gateway.id)}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className={`relative p-4 rounded-xl border text-left transition-all ${activeGateway === gateway.id ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground'}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-xl ${gateway.color} flex items-center justify-center`}>
                        <gateway.icon className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold">{gateway.name}</p>
                          {activeGateway === gateway.id && <CheckCircle2 className="w-4 h-4 text-primary" />}
                        </div>
                        <p className="text-sm text-muted-foreground">{gateway.desc}</p>
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </motion.div>

            {/* OrderKuota Settings */}
            {activeGateway === 'orderkuota' && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-card border border-border rounded-xl p-4 sm:p-5">
                <h3 className="font-semibold mb-4">Kredensial OrderKuota</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Username</Label>
                    <Input placeholder="Username OrderKuota" value={okUsername} onChange={(e) => setOkUsername(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Token Login</Label>
                    <Input type="password" placeholder="Token" value={okToken} onChange={(e) => setOkToken(e.target.value)} />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label>QRIS String</Label>
                    <Textarea placeholder="String QRIS" value={okQrisString} onChange={(e) => setOkQrisString(e.target.value)} className="font-mono text-xs" rows={3} />
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 mt-4">
                  <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-amber-600 dark:text-amber-400">OrderKuota memiliki rate limit. Verifikasi dilakukan manual.</p>
                </div>
              </motion.div>
            )}

            {activeGateway === 'tokopay' && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-card border border-border rounded-xl p-4 sm:p-5">
                <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                  <p className="font-medium">TokoPay sudah dikonfigurasi di server. Pembayaran diverifikasi otomatis.</p>
                </div>
              </motion.div>
            )}

            {/* Save Button */}
            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
              <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto h-11 sm:h-12 gap-2 px-8">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" />Simpan Pengaturan</>}
              </Button>
            </motion.div>
          </div>

          {/* Sidebar - Info */}
          <div className="lg:col-span-1">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-card border border-border rounded-xl p-5 lg:sticky lg:top-20"
            >
              <div className="text-center mb-4">
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-3">
                  <Shield className="w-8 h-8 text-emerald-500" />
                </div>
                <h4 className="font-bold text-lg">Payment Gateway</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  Kelola metode pembayaran
                </p>
              </div>

              <div className="border-t border-border pt-4 mt-4 space-y-3">
                <div className="flex items-center gap-3 text-sm">
                  <div className={`w-8 h-8 rounded-lg ${activeGateway === 'tokopay' ? 'bg-amber-500' : 'bg-blue-500'} flex items-center justify-center`}>
                    {activeGateway === 'tokopay' ? <Zap className="w-4 h-4 text-white" /> : <QrCode className="w-4 h-4 text-white" />}
                  </div>
                  <div>
                    <p className="font-medium">Gateway Aktif</p>
                    <p className="text-xs text-muted-foreground">
                      {activeGateway === 'tokopay' ? 'TokoPay' : 'OrderKuota'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                  💡 Pastikan kredensial sudah benar sebelum menyimpan
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminPaymentSettings;
