import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { isAdmin } from "@/lib/auth";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { Loader2, ArrowLeft, Save, Snowflake, Sparkles, Grid } from "lucide-react";

const AdminThemeSettings = () => {
    const navigate = useNavigate();
    const { showSuccess, showError } = useAlertPopup();
    const { settings, updateSettings, loading: contextLoading } = useThemeSettings();

    const [saving, setSaving] = useState(false);
    const [snowfallEnabled, setSnowfallEnabled] = useState(true);
    const [gridEnabled, setGridEnabled] = useState(true);
    const [snowfallIntensity, setSnowfallIntensity] = useState<'low' | 'medium' | 'high'>('medium');

    useEffect(() => {
        if (!isAdmin()) {
            showError("Akses Ditolak", "");
            navigate('/');
            return;
        }
    }, []);

    useEffect(() => {
        if (!contextLoading) {
            setSnowfallEnabled(settings.snowfall_enabled);
            setGridEnabled(settings.grid_background_enabled);
            setSnowfallIntensity(settings.snowfall_intensity);
        }
    }, [contextLoading, settings]);

    const handleSave = async () => {
        setSaving(true);
        try {
            await updateSettings({
                snowfall_enabled: snowfallEnabled,
                grid_background_enabled: gridEnabled,
                snowfall_intensity: snowfallIntensity,
            });
            showSuccess("Berhasil", "Pengaturan tema disimpan!");
        } catch (error) {
            showError("Error", "Gagal menyimpan pengaturan");
        } finally {
            setSaving(false);
        }
    };

    const intensityOptions = [
        { id: 'low', label: 'Rendah', desc: '25 partikel', icon: '❄️' },
        { id: 'medium', label: 'Sedang', desc: '40 partikel', icon: '🌨️' },
        { id: 'high', label: 'Tinggi', desc: '60 partikel', icon: '⛷️' },
    ];

    if (contextLoading) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background">
            <Navbar />

            <div className="container mx-auto px-4 py-6 sm:py-8 relative z-10">
                {/* Header */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-3 sm:gap-4 mb-6 sm:mb-8"
                >
                    <Button variant="ghost" size="icon" onClick={() => navigate('/admin')}>
                        <ArrowLeft className="w-5 h-5" />
                    </Button>
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-cyan-500 flex items-center justify-center shadow-lg">
                        <Snowflake className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                    </div>
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold">Pengaturan Tema</h1>
                        <p className="text-muted-foreground text-sm sm:text-base">Tema Desember 🎄</p>
                    </div>
                </motion.div>

                {/* Desktop: 3 columns (2+1), Mobile: 1 column */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Main Settings - 2 columns on desktop */}
                    <div className="lg:col-span-2 space-y-4 sm:space-y-6">
                        {/* Snowfall Toggle */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 }}
                            className="bg-card border border-border rounded-xl p-4 sm:p-5"
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-cyan-500/10 flex items-center justify-center">
                                        <Snowflake className="w-5 h-5 text-cyan-500" />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold">Efek Salju</h3>
                                        <p className="text-sm text-muted-foreground">
                                            {snowfallEnabled ? 'Salju berjatuhan aktif' : 'Salju dinonaktifkan'}
                                        </p>
                                    </div>
                                </div>
                                <Switch
                                    checked={snowfallEnabled}
                                    onCheckedChange={setSnowfallEnabled}
                                />
                            </div>

                            <div className="mt-4 p-3 rounded-lg bg-muted/50 border border-border/50">
                                <div className="flex items-center gap-2">
                                    <Sparkles className="w-4 h-4 text-amber-500" />
                                    <span className="text-xs font-medium text-muted-foreground">
                                        Preview: Lihat halaman beranda untuk melihat efek salju
                                    </span>
                                </div>
                            </div>
                        </motion.div>

                        {/* Grid Toggle */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.15 }}
                            className="bg-card border border-border rounded-xl p-4 sm:p-5"
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                                        <Grid className="w-5 h-5 text-blue-500" />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold">Grid Background</h3>
                                        <p className="text-sm text-muted-foreground">
                                            {gridEnabled ? 'Background kotak-kotak aktif' : 'Background kotak-kotak nonaktif'}
                                        </p>
                                    </div>
                                </div>
                                <Switch
                                    checked={gridEnabled}
                                    onCheckedChange={setGridEnabled}
                                />
                            </div>
                        </motion.div>

                        {/* Intensity Selection */}
                        {snowfallEnabled && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                                className="bg-card border border-border rounded-xl p-4 sm:p-5"
                            >
                                <Label className="text-sm font-semibold mb-4 block">Intensitas Salju</Label>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                                    {intensityOptions.map((option) => (
                                        <motion.button
                                            key={option.id}
                                            onClick={() => setSnowfallIntensity(option.id as any)}
                                            whileHover={{ scale: 1.02 }}
                                            whileTap={{ scale: 0.98 }}
                                            className={`relative p-4 rounded-xl border text-center transition-all ${snowfallIntensity === option.id
                                                ? 'border-primary bg-primary/5'
                                                : 'border-border hover:border-muted-foreground'
                                                }`}
                                        >
                                            <span className="text-3xl block mb-2">{option.icon}</span>
                                            <p className="font-semibold">{option.label}</p>
                                            <p className="text-xs text-muted-foreground">{option.desc}</p>
                                            {snowfallIntensity === option.id && (
                                                <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                                                    <span className="text-primary-foreground text-xs">✓</span>
                                                </div>
                                            )}
                                        </motion.button>
                                    ))}
                                </div>
                            </motion.div>
                        )}

                        {/* Save Button */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.3 }}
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

                    {/* Sidebar - Info Card */}
                    <div className="lg:col-span-1">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.4 }}
                            className="bg-card border border-border rounded-xl p-5 lg:sticky lg:top-20"
                        >
                            <div className="text-center mb-4">
                                <p className="text-4xl mb-3">🎄🎅❄️</p>
                                <h4 className="font-bold text-lg">Tema Desember</h4>
                                <p className="text-sm text-muted-foreground mt-1">
                                    Selamat Natal & Tahun Baru!
                                </p>
                            </div>

                            <div className="border-t border-border pt-4 mt-4 space-y-3">
                                <div className="flex items-center gap-3 text-sm">
                                    <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center">
                                        <Snowflake className="w-4 h-4 text-cyan-500" />
                                    </div>
                                    <div>
                                        <p className="font-medium">Efek Salju</p>
                                        <p className="text-xs text-muted-foreground">
                                            {snowfallEnabled ? 'Aktif' : 'Nonaktif'}
                                        </p>
                                    </div>
                                </div>
                                {snowfallEnabled && (
                                    <div className="flex items-center gap-3 text-sm">
                                        <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                                            <span className="text-sm">
                                                {intensityOptions.find(o => o.id === snowfallIntensity)?.icon}
                                            </span>
                                        </div>
                                        <div>
                                            <p className="font-medium">Intensitas</p>
                                            <p className="text-xs text-muted-foreground">
                                                {intensityOptions.find(o => o.id === snowfallIntensity)?.label}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="mt-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                                <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                                    💡 Tip: Efek salju terlihat di semua halaman
                                </p>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminThemeSettings;
