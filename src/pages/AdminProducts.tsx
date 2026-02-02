import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin } from "@/lib/auth";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import {
  Loader2, Package, Plus, Trash2, Edit2, Save, X, Box, Search, ArrowLeft,
  ChevronLeft, ChevronRight, Upload, Link as LinkIcon, Image, ShoppingBag,
  Check, TrendingUp, Archive, Tag, DollarSign, Layers, FileText, BookOpen, AlertCircle
} from "lucide-react";

interface Product { id: string; name: string; description: string | null; price: number; original_price?: number; image_url: string | null; category: string | null; login_instructions: string | null; min_order?: number; max_order?: number; parent_id?: string | null; }
interface ProductStock { id: string; content: string; is_sold: boolean; }

// Upload to Deline API
const uploadToDeline = async (file: File): Promise<string> => {
  const buffer = await file.arrayBuffer();
  const ext = file.name.split('.').pop() || 'png';
  const mime = file.type || 'image/png';

  const fd = new FormData();
  fd.append("file", new Blob([buffer], { type: mime }), `file.${ext}`);

  const res = await fetch("https://api.deline.web.id/uploader", {
    method: "POST",
    body: fd,
  });

  const data = await res.json();
  if (data.status === false) {
    throw new Error(data.message || data.error || "Upload failed");
  }

  const link = data?.result?.link || data?.url || data?.path;
  if (!link) throw new Error("Invalid response (no link found)");
  return link;
};

const AdminProducts = () => {
  const navigate = useNavigate();
  const { showSuccess, showError, showWarning } = useAlertPopup();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const txtFileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeTab, setActiveTab] = useState<'products' | 'stock' | 'variants'>('products');

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState({ name: '', description: '', price: '', fake_price: '', image_url: '', category: '', login_instructions: '', min_order: '1', max_order: '1000', parent_id: '' });
  const [instructionMode, setInstructionMode] = useState<'write' | 'upload'>('write');
  const [saving, setSaving] = useState(false);
  const [imageMode, setImageMode] = useState<'url' | 'upload'>('url');
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [stocks, setStocks] = useState<ProductStock[]>([]);
  const [stocksLoading, setStocksLoading] = useState(false);
  const [newStockContent, setNewStockContent] = useState('');
  const [stockSearch, setStockSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'available' | 'sold'>('all');
  const [stockPage, setStockPage] = useState(1);
  const [selectedStocks, setSelectedStocks] = useState<string[]>([]);
  const stocksPerPage = 20;

  // Variant states
  const [variantParent, setVariantParent] = useState<Product | null>(null);
  const [variants, setVariants] = useState<Product[]>([]);
  const [variantForm, setVariantForm] = useState({ name: '', price: '', description: '' });
  const [editingVariant, setEditingVariant] = useState<Product | null>(null);
  const [savingVariant, setSavingVariant] = useState(false);
  const [variantStocks, setVariantStocks] = useState<Record<string, { available: number; total: number }>>({});

  useEffect(() => { if (!isAdmin()) { showError("Akses Ditolak", ""); navigate('/'); return; } fetchProducts(); }, []);

  const fetchProducts = async () => { const { data } = await supabase.from('products').select('*').order('created_at', { ascending: false }); setProducts((data as unknown as Product[]) || []); setLoading(false); };
  const fetchStocks = async (productId: string) => { setStocksLoading(true); const { data } = await supabase.from('product_stocks').select('*').eq('product_id', productId).order('created_at', { ascending: false }); setStocks(data || []); setStocksLoading(false); };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFile(file);
  };

  const processFile = async (file: File) => {
    if (!file.type.startsWith('image/')) { showError("Error", "File harus berupa gambar"); return; }
    if (file.size > 10 * 1024 * 1024) { showError("Error", "Ukuran file maksimal 10MB"); return; }
    setUploading(true);
    try {
      const url = await uploadToDeline(file);
      setFormData({ ...formData, image_url: url });
      showSuccess("Berhasil", "Gambar berhasil diupload");
    } catch (error: any) {
      showError("Gagal Upload", error.message || "Terjadi kesalahan saat upload");
    } finally {
      setUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      setImageMode('upload');
      await processFile(file);
    }
  };

  const handleTxtFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.txt')) { showError("Error", "File harus berformat .txt"); return; }
    try {
      const text = await file.text();
      setFormData({ ...formData, login_instructions: text });
      showSuccess("Berhasil", "File panduan berhasil dimuat");
    } catch (error) {
      showError("Gagal", "Gagal membaca file");
    }
  };

  const handleSaveProduct = async () => {
    if (!formData.name || !formData.price) { showWarning("Perhatian", "Nama dan harga wajib diisi"); return; }
    setSaving(true);

    const productData = {
      name: formData.name,
      description: formData.description || null,
      price: parseFloat(formData.price),
      image_url: formData.image_url || null,
      login_instructions: formData.login_instructions || null,
      min_order: parseInt(formData.min_order) || 1,
      max_order: parseInt(formData.max_order) || 1000,
      parent_id: formData.parent_id || null,
      is_active: true
    };

    try {
      if (editingProduct) {
        const { error } = await supabase.from('products').update(productData).eq('id', editingProduct.id);
        if (error) {
          console.error('Update error:', error);
          showWarning("Error", error.message || "Gagal memperbarui produk");
          setSaving(false);
          return;
        }
        showSuccess("Berhasil", "Produk diperbarui");
      } else {
        const { error } = await supabase.from('products').insert(productData);
        if (error) {
          console.error('Insert error:', error);
          showWarning("Error", error.message || "Gagal menambah produk");
          setSaving(false);
          return;
        }
        showSuccess("Berhasil", "Produk ditambahkan");
      }
      resetForm();
      fetchProducts();
    } catch (err) {
      console.error('Save product error:', err);
      showWarning("Error", "Terjadi kesalahan");
    }
    setSaving(false);
  };

  const handleDeleteProduct = async (productId: string) => { await supabase.from('products').delete().eq('id', productId); showSuccess("Berhasil", "Produk dihapus"); fetchProducts(); };

  const handleAddStocks = async () => {
    if (!selectedProduct || !newStockContent.trim()) return;
    const contents = newStockContent.split(',').map(s => s.trim()).filter(s => s);
    if (contents.length === 0) return;
    await supabase.from('product_stocks').insert(contents.map(content => ({ product_id: selectedProduct.id, content, is_sold: false })));
    showSuccess("Berhasil", `${contents.length} stok ditambahkan`);
    setNewStockContent(''); fetchStocks(selectedProduct.id);
  };

  const handleBulkDelete = async () => { if (selectedStocks.length === 0) return; await supabase.from('product_stocks').delete().in('id', selectedStocks); showSuccess("Berhasil", `${selectedStocks.length} stok dihapus`); setSelectedStocks([]); if (selectedProduct) fetchStocks(selectedProduct.id); };
  const handleBulkMarkSold = async () => { if (selectedStocks.length === 0) return; await supabase.from('product_stocks').update({ is_sold: true, sold_at: new Date().toISOString() }).in('id', selectedStocks); showSuccess("Berhasil", `${selectedStocks.length} stok ditandai terjual`); setSelectedStocks([]); if (selectedProduct) fetchStocks(selectedProduct.id); };

  const resetForm = () => { setEditingProduct(null); setFormData({ name: '', description: '', price: '', fake_price: '', image_url: '', category: '', login_instructions: '', min_order: '1', max_order: '1000', parent_id: '' }); };
  const editProduct = (product: Product) => { setEditingProduct(product); setFormData({ name: product.name, description: product.description || '', price: String(product.price), fake_price: product.original_price ? String(product.original_price) : '', image_url: product.image_url || '', category: product.category || '', login_instructions: product.login_instructions || '', min_order: String(product.min_order || 1), max_order: String(product.max_order || 1000), parent_id: product.parent_id || '' }); };
  const selectProductForStock = (product: Product) => { setSelectedProduct(product); fetchStocks(product.id); setActiveTab('stock'); };

  // Variant functions
  const fetchVariants = async (parentId: string) => {
    const { data } = await supabase.from('products').select('*').eq('parent_id', parentId).order('price', { ascending: true });
    const variantsList = (data as unknown as Product[]) || [];
    setVariants(variantsList);

    // Fetch stock counts for each variant
    if (variantsList.length > 0) {
      const stockCounts: Record<string, { available: number; total: number }> = {};
      await Promise.all(variantsList.map(async (variant) => {
        const { data: stockData } = await supabase
          .from('product_stocks')
          .select('is_sold')
          .eq('product_id', variant.id);
        const stocks = stockData || [];
        stockCounts[variant.id] = {
          available: stocks.filter(s => !s.is_sold).length,
          total: stocks.length
        };
      }));
      setVariantStocks(stockCounts);
    }
  };

  const selectProductForVariants = (product: Product) => {
    setVariantParent(product);
    fetchVariants(product.id);
    setActiveTab('variants');
    resetVariantForm();
  };

  const resetVariantForm = () => {
    setEditingVariant(null);
    setVariantForm({ name: '', price: '', description: '' });
  };

  const handleSaveVariant = async () => {
    if (!variantParent || !variantForm.name || !variantForm.price) {
      showWarning("Perhatian", "Nama varian dan harga wajib diisi");
      return;
    }
    setSavingVariant(true);

    // Gabungkan nama produk induk dengan nama varian
    // Contoh: "Alight Motion" + "1 Bulan" = "Alight Motion - 1 Bulan"
    const fullVariantName = `${variantParent.name} - ${variantForm.name}`;

    const variantData = {
      name: fullVariantName,
      description: variantForm.description || null,
      price: parseFloat(variantForm.price),
      parent_id: variantParent.id,
      image_url: variantParent.image_url, // inherit from parent
      category: variantParent.category, // inherit from parent
    };

    if (editingVariant) {
      await supabase.from('products').update(variantData).eq('id', editingVariant.id);
      showSuccess("Berhasil", "Varian diperbarui");
    } else {
      await supabase.from('products').insert(variantData);
      showSuccess("Berhasil", "Varian ditambahkan");
    }
    resetVariantForm();
    fetchVariants(variantParent.id);
    fetchProducts();
    setSavingVariant(false);
  };

  const handleDeleteVariant = async (variantId: string) => {
    await supabase.from('products').delete().eq('id', variantId);
    showSuccess("Berhasil", "Varian dihapus");
    if (variantParent) fetchVariants(variantParent.id);
    fetchProducts();
  };

  const editVariant = (variant: Product) => {
    setEditingVariant(variant);
    // Strip nama produk induk dari nama varian untuk ditampilkan di form
    // Contoh: "Alight Motion - 1 Bulan" -> "1 Bulan"
    const variantSuffix = variantParent
      ? variant.name.replace(`${variantParent.name} - `, '')
      : variant.name;
    setVariantForm({
      name: variantSuffix,
      price: String(variant.price),
      description: variant.description || ''
    });
  };

  // Get only parent products (no parent_id) for main list
  const parentProducts = useMemo(() => products.filter(p => !p.parent_id), [products]);

  const filteredStocks = useMemo(() => {
    let filtered = stocks;
    if (stockFilter === 'available') filtered = stocks.filter(s => !s.is_sold);
    if (stockFilter === 'sold') filtered = stocks.filter(s => s.is_sold);
    if (stockSearch) filtered = filtered.filter(s => s.content.toLowerCase().includes(stockSearch.toLowerCase()));
    return filtered;
  }, [stocks, stockFilter, stockSearch]);

  const paginatedStocks = useMemo(() => filteredStocks.slice((stockPage - 1) * stocksPerPage, stockPage * stocksPerPage), [filteredStocks, stockPage]);
  const totalPages = Math.ceil(filteredStocks.length / stocksPerPage);
  const availableCount = stocks.filter(s => !s.is_sold).length;
  const soldCount = stocks.filter(s => s.is_sold).length;

  const formatPrice = (price: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);

  if (loading) return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <div className="container mx-auto px-4 py-6 sm:py-8 max-w-6xl">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <div className="flex items-center gap-3 sm:gap-4 mb-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/admin')} className="shrink-0">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-primary flex items-center justify-center">
              <Package className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground">Kelola Produk</h1>
              <p className="text-sm text-muted-foreground">{products.length} produk tersedia</p>
            </div>
          </div>

          {/* Stats Cards - Simplified */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-card border border-border rounded-xl p-3">
              <div className="flex items-center gap-2 mb-1">
                <ShoppingBag className="w-4 h-4 text-primary" />
                <span className="text-xs text-muted-foreground">Total Produk</span>
              </div>
              <p className="text-xl font-bold">{products.length}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-3">
              <div className="flex items-center gap-2 mb-1">
                <TrendingUp className="w-4 h-4 text-emerald-500" />
                <span className="text-xs text-muted-foreground">Stok Tersedia</span>
              </div>
              <p className="text-xl font-bold">{availableCount}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-3">
              <div className="flex items-center gap-2 mb-1">
                <Archive className="w-4 h-4 text-amber-500" />
                <span className="text-xs text-muted-foreground">Terjual</span>
              </div>
              <p className="text-xl font-bold">{soldCount}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-3">
              <div className="flex items-center gap-2 mb-1">
                <Layers className="w-4 h-4 text-violet-500" />
                <span className="text-xs text-muted-foreground">Total Stok</span>
              </div>
              <p className="text-xl font-bold">{availableCount + soldCount}</p>
            </div>
          </div>
        </div>

        {/* Tabs - Simplified */}
        <div className="flex gap-1 p-1.5 bg-card border border-border rounded-xl mb-6 w-full sm:w-fit">
          {[
            { id: 'products', label: 'Produk', icon: Package },
            { id: 'stock', label: 'Kelola Stok', icon: Box }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === tab.id
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
                }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Products Tab */}
        {activeTab === 'products' && (
          <div className="grid lg:grid-cols-5 gap-6">
            {/* Form */}
            <div className="lg:col-span-2 order-2 lg:order-1">
              <div className="bg-card border border-border rounded-xl overflow-hidden sticky top-24">
                <div className="border-b border-border px-4 sm:px-5 py-3 sm:py-4">
                  <h3 className="font-semibold flex items-center gap-2 text-sm sm:text-base">
                    {editingProduct ? <Edit2 className="w-4 h-4 text-primary" /> : <Plus className="w-4 h-4 text-primary" />}
                    {editingProduct ? 'Edit Produk' : 'Tambah Produk'}
                  </h3>
                  <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5 sm:mt-1">
                    {editingProduct ? 'Perbarui informasi' : 'Isi form untuk menambah'}
                  </p>
                </div>

                <div className="p-4 sm:p-5 space-y-4 sm:space-y-5">
                  {/* Image Preview */}
                  <div className="flex justify-center">
                    <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-lg sm:rounded-xl bg-muted border-2 border-dashed border-border overflow-hidden flex items-center justify-center group">
                      {formData.image_url ? (
                        <>
                          <img src={formData.image_url} alt="Preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, image_url: '' })}
                            className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                          >
                            <Trash2 className="w-5 h-5 text-white" />
                          </button>
                        </>
                      ) : (
                        <div className="text-center">
                          <Image className="w-8 h-8 text-muted-foreground/30 mx-auto mb-1" />
                          <span className="text-[10px] text-muted-foreground">No Image</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Form Fields */}
                  <div className="space-y-3 sm:space-y-4">
                    <div className="space-y-1.5 sm:space-y-2">
                      <Label className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wide">Nama Produk *</Label>
                      <Input
                        placeholder="Contoh: Netflix Premium"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="h-9 sm:h-11 text-sm rounded-lg"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                      <div className="space-y-1.5 sm:space-y-2">
                        <Label className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wide">Harga *</Label>
                        <div className="relative">
                          <DollarSign className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground" />
                          <Input
                            type="number"
                            placeholder="50000"
                            value={formData.price}
                            onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                            className="h-9 sm:h-11 pl-8 sm:pl-9 text-sm rounded-lg"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5 sm:space-y-2">
                        <Label className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wide">Harga Coret (Fake)</Label>
                        <div className="relative">
                          <DollarSign className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground" />
                          <Input
                            type="number"
                            placeholder="Contoh: 100000"
                            value={formData.fake_price}
                            onChange={(e) => setFormData({ ...formData, fake_price: e.target.value })}
                            className="h-9 sm:h-11 pl-8 sm:pl-9 text-sm rounded-lg"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5 sm:space-y-2">
                        <Label className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wide">Kategori</Label>
                        <div className="relative">
                          <Tag className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground" />
                          <Input
                            placeholder="Game, Voucher, dll"
                            value={formData.category}
                            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                            className="h-9 sm:h-11 pl-8 sm:pl-9 text-sm rounded-lg"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Limit Order Fields */}
                    <div className="grid grid-cols-2 gap-3 sm:gap-4">
                      <div className="space-y-1.5 sm:space-y-2">
                        <Label className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wide">Min Order</Label>
                        <div className="relative">
                          <AlertCircle className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground" />
                          <Input
                            type="number"
                            placeholder="1"
                            value={formData.min_order}
                            onChange={(e) => setFormData({ ...formData, min_order: e.target.value })}
                            className="h-9 sm:h-11 pl-8 sm:pl-9 text-sm rounded-lg"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5 sm:space-y-2">
                        <Label className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wide">Max Order</Label>
                        <div className="relative">
                          <AlertCircle className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground" />
                          <Input
                            type="number"
                            placeholder="1000"
                            value={formData.max_order}
                            onChange={(e) => setFormData({ ...formData, max_order: e.target.value })}
                            className="h-9 sm:h-11 pl-8 sm:pl-9 text-sm rounded-lg"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Image Upload */}
                    <div className="space-y-2">
                      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Gambar Produk</Label>
                      <div className="flex gap-1 p-1 bg-muted rounded-lg w-full">
                        <button
                          type="button"
                          onClick={() => setImageMode('url')}
                          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors ${imageMode === 'url' ? 'bg-background shadow-sm' : 'text-muted-foreground'
                            }`}
                        >
                          <LinkIcon className="w-3 h-3" />URL
                        </button>
                        <button
                          type="button"
                          onClick={() => setImageMode('upload')}
                          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors ${imageMode === 'upload' ? 'bg-background shadow-sm' : 'text-muted-foreground'
                            }`}
                        >
                          <Upload className="w-3 h-3" />Upload
                        </button>
                      </div>

                      {imageMode === 'url' && (
                        <Input placeholder="https://example.com/image.jpg" value={formData.image_url} onChange={(e) => setFormData({ ...formData, image_url: e.target.value })} className="h-11 rounded-lg" />
                      )}

                      {imageMode === 'upload' && (
                        <>
                          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                          <div
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            onClick={() => !uploading && fileInputRef.current?.click()}
                            className={`relative w-full p-4 sm:p-6 rounded-lg sm:rounded-xl border-2 border-dashed cursor-pointer transition-all ${isDragging
                              ? 'border-primary bg-primary/10'
                              : uploading
                                ? 'border-border bg-muted/50 cursor-wait'
                                : 'border-border hover:border-primary/50 hover:bg-muted/30'
                              }`}
                          >
                            <div className="flex flex-col items-center justify-center gap-1.5 sm:gap-2 text-center">
                              {uploading ? (
                                <>
                                  <Loader2 className="w-6 h-6 sm:w-8 sm:h-8 text-primary animate-spin" />
                                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Uploading...</p>
                                </>
                              ) : isDragging ? (
                                <>
                                  <Upload className="w-6 h-6 sm:w-8 sm:h-8 text-primary" />
                                  <p className="text-xs sm:text-sm font-medium text-primary">Lepaskan gambar</p>
                                </>
                              ) : (
                                <>
                                  <Upload className="w-6 h-6 sm:w-8 sm:h-8 text-muted-foreground" />
                                  <div>
                                    <p className="text-xs sm:text-sm font-medium">Drag & drop atau klik</p>
                                    <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5">untuk upload gambar</p>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="space-y-1.5 sm:space-y-2">
                      <Label className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wide">Deskripsi</Label>
                      <Textarea placeholder="Deskripsi (opsional)" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="min-h-[60px] sm:min-h-[80px] text-sm rounded-lg resize-none" />
                    </div>

                    {/* Panduan Login */}
                    <div className="space-y-1.5 sm:space-y-2">
                      <Label className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                        <BookOpen className="w-3 h-3" />
                        Panduan Login
                      </Label>
                      <div className="flex gap-1 p-1 bg-muted rounded-lg w-full">
                        <button
                          type="button"
                          onClick={() => setInstructionMode('write')}
                          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors ${instructionMode === 'write' ? 'bg-background shadow-sm' : 'text-muted-foreground'
                            }`}
                        >
                          <FileText className="w-3 h-3" />Tulis
                        </button>
                        <button
                          type="button"
                          onClick={() => setInstructionMode('upload')}
                          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors ${instructionMode === 'upload' ? 'bg-background shadow-sm' : 'text-muted-foreground'
                            }`}
                        >
                          <Upload className="w-3 h-3" />.txt
                        </button>
                      </div>

                      {instructionMode === 'write' && (
                        <Textarea
                          placeholder="Contoh:&#10;1. Buka netflix.com&#10;2. Klik Login&#10;3. Masukkan email:password&#10;4. Pilih profile sesuai info"
                          value={formData.login_instructions}
                          onChange={(e) => setFormData({ ...formData, login_instructions: e.target.value })}
                          className="min-h-[100px] sm:min-h-[120px] text-sm rounded-lg resize-none font-mono"
                        />
                      )}

                      {instructionMode === 'upload' && (
                        <>
                          <input ref={txtFileInputRef} type="file" accept=".txt" onChange={handleTxtFileUpload} className="hidden" />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => txtFileInputRef.current?.click()}
                            className="w-full h-9 sm:h-11 rounded-lg border-dashed text-xs sm:text-sm"
                          >
                            <Upload className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
                            {formData.login_instructions ? 'Ganti File .txt' : 'Upload File .txt'}
                          </Button>
                          {formData.login_instructions && (
                            <div className="bg-muted/50 rounded-lg p-2 sm:p-3">
                              <p className="text-[10px] sm:text-xs text-muted-foreground mb-1">Preview:</p>
                              <pre className="text-xs font-mono whitespace-pre-wrap max-h-20 overflow-y-auto">{formData.login_instructions}</pre>
                            </div>
                          )}
                        </>
                      )}
                      <p className="text-[10px] text-muted-foreground">Panduan ini akan muncul di detail pesanan customer</p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 sm:gap-3 pt-1 sm:pt-2">
                    {editingProduct && <Button variant="outline" onClick={resetForm} className="flex-1 h-9 sm:h-11 rounded-lg text-xs sm:text-sm"><X className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />Batal</Button>}
                    <Button onClick={handleSaveProduct} disabled={saving} className="flex-1 h-9 sm:h-11 rounded-lg text-xs sm:text-sm">
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />{editingProduct ? 'Update' : 'Simpan'}</>}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Product List */}
            <div className="lg:col-span-3 order-1 lg:order-2">
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="border-b border-border px-4 sm:px-5 py-3 sm:py-4">
                  <h3 className="font-semibold text-sm sm:text-base">Daftar Produk</h3>
                  <p className="text-[10px] sm:text-xs text-muted-foreground">{parentProducts.length} produk terdaftar</p>
                </div>

                <div className="p-3 sm:p-5">
                  {parentProducts.length === 0 ? (
                    <div className="text-center py-8 sm:py-12">
                      <Package className="w-10 h-10 sm:w-12 sm:h-12 text-muted-foreground/20 mx-auto mb-3" />
                      <p className="font-medium text-muted-foreground text-sm">Belum ada produk</p>
                      <p className="text-xs text-muted-foreground/70 mt-1">Tambah produk dari form di bawah</p>
                    </div>
                  ) : (
                    <div className="space-y-2 sm:space-y-3">
                      {parentProducts.map((product) => {
                        const variantCount = products.filter(p => p.parent_id === product.id).length;
                        return (
                          <div key={product.id} className="group flex items-center gap-2 sm:gap-4 p-2.5 sm:p-4 rounded-lg sm:rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors">
                            {/* Image */}
                            <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-lg bg-muted overflow-hidden flex-shrink-0">
                              {product.image_url ? (
                                <img src={product.image_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center"><Package className="w-4 h-4 sm:w-6 sm:h-6 text-muted-foreground/30" /></div>
                              )}
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <h4 className="font-semibold text-xs sm:text-sm truncate">{product.name}</h4>
                                {variantCount > 0 && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-blue-500/10 text-blue-500 text-[9px] font-medium rounded">
                                    <Layers className="w-2.5 h-2.5" />{variantCount} Varian
                                  </span>
                                )}
                              </div>
                              <p className="text-xs sm:text-sm font-bold text-primary">{formatPrice(product.price)}</p>
                              {product.category && (
                                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 mt-1 bg-primary/10 text-primary text-[10px] font-medium rounded-full">
                                  <Tag className="w-2.5 h-2.5" />{product.category}
                                </span>
                              )}
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-0.5 sm:gap-1">
                              <Button variant="ghost" size="icon" onClick={() => selectProductForVariants(product)} className="h-7 w-7 sm:h-9 sm:w-9 rounded-md sm:rounded-lg text-blue-500" title="Kelola Varian"><Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4" /></Button>
                              <Button variant="ghost" size="icon" onClick={() => selectProductForStock(product)} className="h-7 w-7 sm:h-9 sm:w-9 rounded-md sm:rounded-lg" title="Kelola Stok"><Box className="w-3.5 h-3.5 sm:w-4 sm:h-4" /></Button>
                              <Button variant="ghost" size="icon" onClick={() => editProduct(product)} className="h-7 w-7 sm:h-9 sm:w-9 rounded-md sm:rounded-lg" title="Edit"><Edit2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /></Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDeleteProduct(product.id)} className="h-7 w-7 sm:h-9 sm:w-9 rounded-md sm:rounded-lg text-destructive" title="Hapus"><Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /></Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Stock Tab */}
        {activeTab === 'stock' && (
          <div>
            {!selectedProduct ? (
              <div className="bg-card border border-border rounded-xl p-8 text-center">
                <ShoppingBag className="w-16 h-16 text-muted-foreground/20 mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">Pilih Produk</h3>
                <p className="text-muted-foreground mb-6 max-w-sm mx-auto">Pilih produk yang ingin dikelola stok-nya</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-w-3xl mx-auto">
                  {products.map((product) => (
                    <button
                      key={product.id}
                      onClick={() => selectProductForStock(product)}
                      className="flex items-center gap-3 p-4 rounded-xl bg-muted/50 hover:bg-muted border border-border text-left transition-colors"
                    >
                      <div className="w-12 h-12 rounded-lg bg-muted overflow-hidden flex-shrink-0">
                        {product.image_url ? (
                          <img src={product.image_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><Package className="w-5 h-5 text-muted-foreground/30" /></div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{product.name}</p>
                        <p className="text-xs text-muted-foreground">{formatPrice(product.price)}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Selected Product Header */}
                <div className="bg-card border border-border rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-lg bg-muted overflow-hidden flex-shrink-0">
                      {selectedProduct.image_url ? (
                        <img src={selectedProduct.image_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center"><Package className="w-6 h-6 text-muted-foreground/30" /></div>
                      )}
                    </div>
                    <div>
                      <h3 className="font-bold text-lg">{selectedProduct.name}</h3>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 text-emerald-500 text-xs font-medium rounded-full">
                          <Check className="w-3 h-3" />{availableCount} tersedia
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-red-500/10 text-red-500 text-xs font-medium rounded-full">
                          <Archive className="w-3 h-3" />{soldCount} terjual
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setSelectedProduct(null)} className="rounded-lg">
                    <ArrowLeft className="w-4 h-4 mr-2" />Ganti Produk
                  </Button>
                </div>

                {/* Add Stock */}
                <div className="bg-card border border-border rounded-xl p-5">
                  <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3 block">Tambah Stok Baru (pisahkan dengan koma)</Label>
                  <div className="flex gap-3">
                    <Textarea placeholder="akun1@email.com:pass, akun2@email.com:pass" value={newStockContent} onChange={(e) => setNewStockContent(e.target.value)} className="min-h-[60px] rounded-lg resize-none" />
                    <Button onClick={handleAddStocks} className="h-auto px-6 rounded-lg"><Plus className="w-5 h-5" /></Button>
                  </div>
                </div>

                {/* Stock List */}
                <div className="bg-card border border-border rounded-xl overflow-hidden">
                  <div className="p-5 border-b border-border">
                    <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                      <div className="relative w-full sm:w-72">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input placeholder="Cari stok..." value={stockSearch} onChange={(e) => setStockSearch(e.target.value)} className="pl-10 h-11 rounded-lg" />
                      </div>
                      <div className="flex gap-1 bg-muted p-1 rounded-lg w-full sm:w-auto">
                        {[{ id: 'all', label: 'Semua' }, { id: 'available', label: 'Tersedia' }, { id: 'sold', label: 'Terjual' }].map((f) => (
                          <Button
                            key={f.id}
                            variant="ghost"
                            size="sm"
                            onClick={() => { setStockFilter(f.id as any); setStockPage(1); }}
                            className={`flex-1 sm:flex-none rounded text-xs font-medium ${stockFilter === f.id ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}
                          >
                            {f.label}
                          </Button>
                        ))}
                      </div>
                    </div>

                    {selectedStocks.length > 0 && (
                      <div className="flex items-center gap-3 mt-4 p-3 bg-primary/5 border border-primary/20 rounded-lg">
                        <span className="text-sm font-medium text-primary">{selectedStocks.length} stok dipilih</span>
                        <div className="flex-1" />
                        <Button size="sm" variant="outline" className="h-8 rounded-lg" onClick={handleBulkMarkSold}><Check className="w-3 h-3 mr-1.5" />Tandai Terjual</Button>
                        <Button size="sm" variant="destructive" className="h-8 rounded-lg" onClick={handleBulkDelete}><Trash2 className="w-3 h-3 mr-1.5" />Hapus</Button>
                      </div>
                    )}
                  </div>

                  <div className="p-5">
                    {stocksLoading ? (
                      <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary/50" /></div>
                    ) : paginatedStocks.length === 0 ? (
                      <div className="text-center py-12">
                        <Box className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
                        <p className="font-medium text-muted-foreground">Tidak ada stok ditemukan</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {paginatedStocks.map((stock) => (
                          <div
                            key={stock.id}
                            className={`flex items-center gap-4 p-4 rounded-lg border transition-colors ${stock.is_sold ? 'bg-red-500/5 border-red-500/10' : 'bg-emerald-500/5 border-emerald-500/10'
                              }`}
                          >
                            <input
                              type="checkbox"
                              checked={selectedStocks.includes(stock.id)}
                              onChange={(e) => setSelectedStocks(e.target.checked ? [...selectedStocks, stock.id] : selectedStocks.filter(id => id !== stock.id))}
                              className="w-5 h-5 rounded accent-primary cursor-pointer"
                            />
                            <div className="flex-1 min-w-0">
                              <span className={`block font-mono text-sm truncate ${stock.is_sold ? 'text-muted-foreground line-through' : ''}`}>{stock.content}</span>
                            </div>
                            <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${stock.is_sold ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'}`}>
                              {stock.is_sold ? 'Terjual' : 'Tersedia'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {totalPages > 1 && (
                      <div className="flex items-center justify-center gap-2 mt-6 pt-4 border-t border-border">
                        <Button variant="outline" size="icon" className="h-9 w-9 rounded-lg" disabled={stockPage === 1} onClick={() => setStockPage(p => p - 1)}><ChevronLeft className="w-4 h-4" /></Button>
                        <span className="text-sm font-medium px-4 py-2 bg-muted rounded-lg">{stockPage} / {totalPages}</span>
                        <Button variant="outline" size="icon" className="h-9 w-9 rounded-lg" disabled={stockPage === totalPages} onClick={() => setStockPage(p => p + 1)}><ChevronRight className="w-4 h-4" /></Button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Variants Tab */}
        {activeTab === 'variants' && (
          <div>
            {!variantParent ? (
              <div className="bg-card border border-border rounded-xl p-8 text-center">
                <ShoppingBag className="w-16 h-16 text-muted-foreground/20 mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">Pilih Produk</h3>
                <p className="text-muted-foreground mb-6 max-w-sm mx-auto">Pilih produk yang ingin dikelola varian-nya</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-w-3xl mx-auto">
                  {parentProducts.map((product) => (
                    <button
                      key={product.id}
                      onClick={() => selectProductForVariants(product)}
                      className="flex items-center gap-3 p-4 rounded-xl bg-muted/50 hover:bg-muted border border-border text-left transition-colors"
                    >
                      <div className="w-12 h-12 rounded-lg bg-muted overflow-hidden flex-shrink-0">
                        {product.image_url ? (
                          <img src={product.image_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><Package className="w-5 h-5 text-muted-foreground/30" /></div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-sm truncate">{product.name}</h4>
                        <p className="text-xs text-muted-foreground">{products.filter(p => p.parent_id === product.id).length} varian</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Variant Header */}
                <div className="flex items-center gap-4">
                  <Button variant="ghost" size="icon" onClick={() => { setVariantParent(null); setActiveTab('products'); }} className="shrink-0">
                    <ArrowLeft className="w-5 h-5" />
                  </Button>
                  <div className="flex items-center gap-3 flex-1">
                    <div className="w-12 h-12 rounded-lg bg-muted overflow-hidden flex-shrink-0">
                      {variantParent.image_url ? (
                        <img src={variantParent.image_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center"><Package className="w-5 h-5 text-muted-foreground/30" /></div>
                      )}
                    </div>
                    <div>
                      <h2 className="text-lg font-bold">Varian: {variantParent.name}</h2>
                      <p className="text-sm text-muted-foreground">{variants.length} varian terdaftar</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Add Variant Form */}
                  <div className="bg-card border border-border rounded-xl overflow-hidden">
                    <div className="border-b border-border px-5 py-4 flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold">{editingVariant ? 'Edit Varian' : 'Tambah Varian'}</h3>
                        <p className="text-xs text-muted-foreground">Varian akan menggunakan gambar produk induk</p>
                      </div>
                      {editingVariant && (
                        <Button variant="ghost" size="sm" onClick={resetVariantForm} className="text-muted-foreground">
                          <X className="w-4 h-4 mr-1" />Batal
                        </Button>
                      )}
                    </div>
                    <div className="p-5 space-y-4">
                      <div className="space-y-2">
                        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Nama Varian *</Label>
                        <Input
                          placeholder="Contoh: 1 Bulan, 1 Tahun, Lifetime"
                          value={variantForm.name}
                          onChange={(e) => setVariantForm({ ...variantForm, name: e.target.value })}
                          className="h-11"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Harga Varian *</Label>
                        <div className="relative">
                          <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            type="number"
                            placeholder="15000"
                            value={variantForm.price}
                            onChange={(e) => setVariantForm({ ...variantForm, price: e.target.value })}
                            className="h-11 pl-9"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Deskripsi (Opsional)</Label>
                        <Textarea
                          placeholder="Deskripsi khusus untuk varian ini..."
                          value={variantForm.description}
                          onChange={(e) => setVariantForm({ ...variantForm, description: e.target.value })}
                          rows={2}
                        />
                      </div>
                      <Button onClick={handleSaveVariant} disabled={savingVariant} className="w-full h-11 gap-2">
                        {savingVariant ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                        {editingVariant ? 'Update Varian' : 'Tambah Varian'}
                      </Button>
                    </div>
                  </div>

                  {/* Variant List */}
                  <div className="bg-card border border-border rounded-xl overflow-hidden">
                    <div className="border-b border-border px-5 py-4">
                      <h3 className="font-semibold">Daftar Varian</h3>
                      <p className="text-xs text-muted-foreground">Kelola varian produk ini</p>
                    </div>
                    <div className="p-5">
                      {variants.length === 0 ? (
                        <div className="text-center py-8">
                          <Layers className="w-12 h-12 text-muted-foreground/20 mx-auto mb-3" />
                          <p className="font-medium text-muted-foreground text-sm">Belum ada varian</p>
                          <p className="text-xs text-muted-foreground/70 mt-1">Tambah varian dari form di samping</p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {variants.map((variant) => {
                            // Tampilkan hanya suffix varian di list (lebih ringkas)
                            const displayName = variantParent
                              ? variant.name.replace(`${variantParent.name} - `, '')
                              : variant.name;
                            const stock = variantStocks[variant.id] || { available: 0, total: 0 };
                            return (
                              <div key={variant.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <h4 className="font-semibold text-sm truncate">{displayName}</h4>
                                    <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${stock.available > 0 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                                      {stock.available}/{stock.total}
                                    </span>
                                  </div>
                                  <p className="text-sm font-bold text-primary">{formatPrice(variant.price)}</p>
                                  {variant.description && (
                                    <p className="text-xs text-muted-foreground truncate mt-0.5">{variant.description}</p>
                                  )}
                                </div>
                                <div className="flex items-center gap-1">
                                  <Button variant="ghost" size="icon" onClick={() => selectProductForStock(variant)} className="h-8 w-8 rounded-lg" title="Kelola Stok"><Box className="w-4 h-4" /></Button>
                                  <Button variant="ghost" size="icon" onClick={() => editVariant(variant)} className="h-8 w-8 rounded-lg" title="Edit"><Edit2 className="w-4 h-4" /></Button>
                                  <Button variant="ghost" size="icon" onClick={() => handleDeleteVariant(variant.id)} className="h-8 w-8 rounded-lg text-destructive" title="Hapus"><Trash2 className="w-4 h-4" /></Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminProducts;
