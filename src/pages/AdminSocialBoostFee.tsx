import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin } from "@/lib/auth";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import { Loader2, ArrowLeft, Save, Zap, Percent, AlertTriangle, Info, TrendingUp } from "lucide-react";

interface SocialBoostFeeSettings {
  fee_percentage: number; // Fee dalam persen (contoh: 3 = 3%)
  min_transaction_amount: number; // Minimum transaksi (default Rp 500)
}

const defaultSettings: SocialBoostFeeSettings = {
  fee_percentage: 0,
  min_transaction_amount: 500,
};

const AdminSocialBoostFee = () => {
  const navigate = useNavigate();
  const { showSuccess, showError } = useAlertPopup();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<SocialBoostFeeSettings>(defaultSettings);

  useEffect(() => {
    if (!isAdmin()) {
      showError("Akses Ditolak", "");
      navigate('/');
      return;
    }
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data, error } = await (supabase.from('site_settings' as any) as any)
        .select('*')
        .eq('key', 'social_boost_fee')
        .maybeSingle() as { data: { value: SocialBoostFeeSettings } | null; error: any };

      if (error) {
        console.log('Settings table error, using defaults');
      } else if (data?.value) {
        setSettings(data.value);
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Validate
      if (settings.fee_percentage < 0) {
        showError("Error", "Fee tidak boleh kurang dari 0%");
        setSaving(false);
        return;
      }
      if (settings.min_transaction_amount < 100) {
        showError("Error", "Minimum transaksi minimal Rp 100");
        setSaving(false);
        return;
      }

      await (supabase.from('site_settings' as any) as any).upsert(
        { key: 'social_boost_fee', value: settings },
        { onConflict: 'key' }
      );

      showSuccess("Berhasil", "Pengaturan fee Social Boost disimpan");
    } catch (error) {
      console.error('Error saving settings:', error);
      showError("Error", "Gagal menyimpan pengaturan");
    } finally {
      setSaving(false);
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(price);
  };

  // Example calculation with percentage
  const exampleBasePrice = 1000; // Rp per 1000 quantity
  const exampleQuantity = 100;
  const exampleSubtotal = (exampleBasePrice / 1000) * exampleQuantity; // Rp 100
  const exampleFee = exampleSubtotal * (settings.fee_percentage / 100);
  const exampleTotal = exampleSubtotal + exampleFee;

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
          className="flex items-center gap-3 sm:gap-4 mb-6 sm:mb-8"
        >
          <Button variant="ghost" size="icon" onClick={() => navigate('/admin')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-violet-500 flex items-center justify-center shadow-lg">
            <Zap className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Fee Social Boost</h1>
            <p className="text-muted-foreground text-sm sm:text-base">Atur fee keuntungan per transaksi</p>
          </div>
        </motion.div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Settings Form */}
          <div className="lg:col-span-2 space-y-4 sm:space-y-6">
            {/* Fee Setting */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-card border border-border rounded-xl p-4 sm:p-5"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
                  <Percent className="w-5 h-5 text-violet-500" />
                </div>
                <div>
                <h3 className="font-semibold">Fee Persentase</h3>
                  <p className="text-sm text-muted-foreground">Persentase keuntungan yang ditambahkan ke harga</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="fee">Fee Persentase (%)</Label>
                  <div className="relative">
                    <Input
                      id="fee"
                      type="text"
                      inputMode="decimal"
                      value={settings.fee_percentage === 0 ? '' : settings.fee_percentage}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '' || /^\d*\.?\d*$/.test(val)) {
                          setSettings(prev => ({
                            ...prev,
                            fee_percentage: val === '' ? 0 : parseFloat(val) || 0
                          }));
                        }
                      }}
                      onFocus={(e) => {
                        if (settings.fee_percentage === 0) {
                          e.target.value = '';
                        }
                      }}
                      className="pr-10"
                      placeholder="0"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">%</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Contoh: Fee 3% akan menaikkan harga produk Rp 1.000 menjadi Rp 1.030
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Minimum Transaction */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-card border border-border rounded-xl p-4 sm:p-5"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-amber-500" />
                </div>
                <div>
                  <h3 className="font-semibold">Minimum Transaksi</h3>
                  <p className="text-sm text-muted-foreground">Batas minimum total pembayaran</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="minAmount">Minimum Pembayaran (Rupiah)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">Rp</span>
                    <Input
                      id="minAmount"
                      type="text"
                      inputMode="numeric"
                      value={settings.min_transaction_amount === 0 ? '' : settings.min_transaction_amount}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '' || /^\d*$/.test(val)) {
                          setSettings(prev => ({
                            ...prev,
                            min_transaction_amount: val === '' ? 0 : parseInt(val) || 0
                          }));
                        }
                      }}
                      onFocus={(e) => {
                        if (settings.min_transaction_amount === 0) {
                          e.target.value = '';
                        }
                      }}
                      className="pl-10"
                      placeholder="500"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Jika total harga dibawah nilai ini, user harus menambah quantity agar total mencapai minimum
                  </p>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-amber-600 dark:text-amber-400">
                    Minimal pembayaran untuk payment gateway biasanya Rp 100 - Rp 500. 
                    Pastikan nilai ini sesuai dengan batas gateway yang digunakan.
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Save Button */}
            <motion.div
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              <Button
                onClick={handleSave}
                disabled={saving}
                className="w-full sm:w-auto h-11 sm:h-12 gap-2 px-8"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Simpan Pengaturan
                  </>
                )}
              </Button>
            </motion.div>
          </div>

          {/* Sidebar - Info & Preview */}
          <div className="lg:col-span-1">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-card border border-border rounded-xl p-5 lg:sticky lg:top-20"
            >
              <div className="text-center mb-4">
                <div className="w-16 h-16 rounded-2xl bg-violet-500/10 flex items-center justify-center mx-auto mb-3">
                  <Zap className="w-8 h-8 text-violet-500" />
                </div>
                <h4 className="font-bold text-lg">Fee Social Boost</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  Atur keuntungan per transaksi
                </p>
              </div>

              {/* Example Calculation */}
              <div className="border-t border-border pt-4 mt-4">
                <p className="text-sm font-medium mb-3 flex items-center gap-2">
                  <Info className="w-4 h-4 text-blue-500" />
                  Contoh Perhitungan
                </p>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Harga layanan:</span>
                    <span>Rp 1.000/1000</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Quantity:</span>
                    <span>100</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal:</span>
                    <span>{formatPrice((exampleBasePrice / 1000) * exampleQuantity)}</span>
                  </div>
                  <div className="flex justify-between text-violet-500">
                    <span>+ Fee {settings.fee_percentage}%:</span>
                    <span>{formatPrice(exampleFee)}</span>
                  </div>
                  <div className="border-t border-border pt-2 flex justify-between font-bold">
                    <span>Total:</span>
                    <span className="text-primary">{formatPrice(exampleTotal)}</span>
                  </div>
                </div>
              </div>

              {/* Current Settings */}
              <div className="border-t border-border pt-4 mt-4 space-y-3">
                <div className="flex items-center gap-3 text-sm">
                  <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
                    <Percent className="w-4 h-4 text-violet-500" />
                  </div>
                  <div>
                    <p className="font-medium">Fee Aktif</p>
                    <p className="text-xs text-muted-foreground">
                      {settings.fee_percentage}%
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4 text-amber-500" />
                  </div>
                  <div>
                    <p className="font-medium">Min. Transaksi</p>
                    <p className="text-xs text-muted-foreground">
                      {formatPrice(settings.min_transaction_amount)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                  💡 Fee akan otomatis diterapkan ke semua layanan Social Boost
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminSocialBoostFee;
