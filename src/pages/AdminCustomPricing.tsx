import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin } from "@/lib/auth";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import { Loader2, Package, Plus, Save, Trash2, Edit, X, Check } from "lucide-react";

interface PriceRule {
  id: string;
  service_id: number;
  service_name: string;
  package_label: string;
  package_quantity: number;
  price_per_unit: number;
  is_active: boolean;
}

const AdminCustomPricing = () => {
  const navigate = useNavigate();
  const { showSuccess, showError } = useAlertPopup();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [priceRules, setPriceRules] = useState<PriceRule[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<PriceRule>>({});

  const [newRule, setNewRule] = useState({
    service_id: "",
    service_name: "",
    package_label: "",
    package_quantity: "",
    price_per_unit: ""
  });

  useEffect(() => {
    if (!isAdmin()) {
      showError("Akses Ditolak", "Hanya admin yang bisa mengakses halaman ini");
      navigate('/');
      return;
    }
    fetchPriceRules();
  }, []);

  const fetchPriceRules = async () => {
    try {
      const { data, error } = await supabase
        .from('social_boost_price_rules')
        .select('*')
        .order('service_id', { ascending: true })
        .order('package_quantity', { ascending: true });

      if (error) throw error;
      setPriceRules(data || []);
    } catch (error) {
      console.error('Error fetching price rules:', error);
      showError("Error", "Gagal memuat data pricing");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!editForm.id || !editForm.price_per_unit) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('social_boost_price_rules')
        .update({
          price_per_unit: parseInt(editForm.price_per_unit.toString()),
          package_label: editForm.package_label,
          updated_at: new Date().toISOString()
        })
        .eq('id', editForm.id);

      if (error) throw error;

      showSuccess("Berhasil", "Harga berhasil diperbarui");
      setEditingId(null);
      fetchPriceRules();
    } catch (error) {
      console.error('Error updating price:', error);
      showError("Error", "Gagal memperbarui harga");
    } finally {
      setSaving(false);
    }
  };

  const handleAddNew = async () => {
    if (!newRule.service_id || !newRule.service_name || !newRule.package_label || !newRule.price_per_unit) {
      showError("Error", "Harap isi semua field");
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('social_boost_price_rules')
        .insert({
          service_id: parseInt(newRule.service_id),
          service_name: newRule.service_name,
          package_label: newRule.package_label,
          package_quantity: parseInt(newRule.package_quantity) || 0,
          price_per_unit: parseInt(newRule.price_per_unit),
          is_active: true
        });

      if (error) throw error;

      showSuccess("Berhasil", "Rule harga baru ditambahkan");
      setNewRule({
        service_id: "",
        service_name: "",
        package_label: "",
        package_quantity: "",
        price_per_unit: ""
      });
      fetchPriceRules();
    } catch (error) {
      console.error('Error adding price rule:', error);
      showError("Error", "Gagal menambahkan rule harga");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (id: string, currentActive: boolean) => {
    try {
      const { error } = await supabase
        .from('social_boost_price_rules')
        .update({ is_active: !currentActive })
        .eq('id', id);

      if (error) throw error;

      showSuccess("Berhasil", `Rule ${!currentActive ? 'diaktifkan' : 'dinonaktifkan'}`);
      fetchPriceRules();
    } catch (error) {
      console.error('Error toggling active:', error);
      showError("Error", "Gagal mengubah status");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Yakin ingin menghapus rule harga ini?")) return;

    try {
      const { error } = await supabase
        .from('social_boost_price_rules')
        .delete()
        .eq('id', id);

      if (error) throw error;

      showSuccess("Berhasil", "Rule harga dihapus");
      fetchPriceRules();
    } catch (error) {
      console.error('Error deleting price rule:', error);
      showError("Error", "Gagal menghapus rule harga");
    }
  };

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

      <div className="container mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center">
            <Package className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Custom Pricing Social Boost</h1>
            <p className="text-sm text-muted-foreground">Kelola harga paket best seller</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Add New Rule Form */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="w-5 h-5" />
                Tambah Rule Harga
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Service ID</Label>
                <Input
                  value={newRule.service_id}
                  onChange={(e) => setNewRule({...newRule, service_id: e.target.value})}
                  placeholder="123"
                />
              </div>
              <div className="space-y-2">
                <Label>Nama Service</Label>
                <Input
                  value={newRule.service_name}
                  onChange={(e) => setNewRule({...newRule, service_name: e.target.value})}
                  placeholder="Instagram Followers Aktif Indonesia"
                />
              </div>
              <div className="space-y-2">
                <Label>Label Paket</Label>
                <Input
                  value={newRule.package_label}
                  onChange={(e) => setNewRule({...newRule, package_label: e.target.value})}
                  placeholder="500 Followers"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <Label>Quantity</Label>
                  <Input
                    value={newRule.package_quantity}
                    onChange={(e) => setNewRule({...newRule, package_quantity: e.target.value})}
                    placeholder="500"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Harga/Unit</Label>
                  <Input
                    value={newRule.price_per_unit}
                    onChange={(e) => setNewRule({...newRule, price_per_unit: e.target.value})}
                    placeholder="165"
                  />
                </div>
              </div>
              <Button
                onClick={handleAddNew}
                disabled={saving}
                className="w-full"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Tambah Rule
              </Button>
            </CardContent>
          </Card>

          {/* Price Rules Table */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Daftar Harga Paket</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Service</TableHead>
                      <TableHead>Paket</TableHead>
                      <TableHead>Quantity</TableHead>
                      <TableHead>Harga/Unit</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {priceRules.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-4">
                          Belum ada data harga
                        </TableCell>
                      </TableRow>
                    ) : (
                      priceRules.map((rule) => (
                        <TableRow key={rule.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">ID: {rule.service_id}</div>
                              <div className="text-sm text-muted-foreground truncate max-w-[200px]">
                                {rule.service_name}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{rule.package_label}</TableCell>
                          <TableCell>{rule.package_quantity}</TableCell>
                          <TableCell>
                            {editingId === rule.id ? (
                              <div className="flex items-center gap-2">
                                <Input
                                  value={editForm.price_per_unit || rule.price_per_unit}
                                  onChange={(e) => setEditForm({...editForm, price_per_unit: parseInt(e.target.value) || 0})}
                                  className="w-24"
                                />
                                <Button size="sm" onClick={handleSave} disabled={saving}>
                                  {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                                  <X className="w-3 h-3" />
                                </Button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span>Rp {rule.price_per_unit}</span>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setEditingId(rule.id);
                                    setEditForm(rule);
                                  }}
                                >
                                  <Edit className="w-3 h-3" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              variant={rule.is_active ? "default" : "outline"}
                              onClick={() => handleToggleActive(rule.id, rule.is_active)}
                            >
                              {rule.is_active ? 'Aktif' : 'Nonaktif'}
                            </Button>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleDelete(rule.id)}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AdminCustomPricing;