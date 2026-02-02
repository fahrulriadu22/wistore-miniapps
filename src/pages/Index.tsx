import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDialog } from "@/components/ProductDetailDialog";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Package, Shield, Zap, Clock, ChevronRight, Search, Sparkles, ShoppingBag, Send, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Footer } from "@/components/Footer";
import { ProductGridSkeleton } from "@/components/Skeleton";

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  original_price?: number;
  image_url: string | null;
  category: string | null;
  stock: number;
  min_order?: number;
  max_order?: number;
  parent_id?: string | null;
  has_variants?: boolean;
  variant_count?: number;
}

// Banner images from public folder
const bannerImages = ["/banner.jpeg", "/banner-2.jpeg"];

const Index = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [currentBanner, setCurrentBanner] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("Semua");

  useEffect(() => {
    fetchProducts();
  }, []);

  // Optimized Banner Rotation
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentBanner((prev) => (prev + 1) % bannerImages.length);
    }, 4000); // 4 seconds for better readability
    return () => clearInterval(interval);
  }, []);

  const fetchProducts = async () => {
    try {
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

      if (productsError) throw productsError;

      const allProducts = productsData || [];

      // Get products with stock and variant info
      const productsWithStock = await Promise.all(
        allProducts.map(async (product) => {
          const { data: stockCount } = await supabase.rpc('get_product_stock_count', { p_product_id: product.id });

          // Check if this product has variants (children)
          const hasVariants = allProducts.some(p => p.parent_id === product.id);

          // For parent products, calculate total stock from variants
          let totalStock = stockCount || 0;
          if (hasVariants) {
            const variantIds = allProducts.filter(p => p.parent_id === product.id).map(p => p.id);
            const stockPromises = variantIds.map(vid => supabase.rpc('get_product_stock_count', { p_product_id: vid }));
            const stockResults = await Promise.all(stockPromises);
            totalStock = stockResults.reduce((sum, res) => sum + (res.data || 0), 0);
          }

          // Count variants
          const variantCount = allProducts.filter(p => p.parent_id === product.id).length;

          return {
            ...product,
            stock: totalStock,
            has_variants: hasVariants,
            variant_count: variantCount
          };
        })
      );

      // Only show parent products (products without parent_id)
      // Hide variant products from main listing
      const parentProducts = productsWithStock.filter(p => !p.parent_id);

      setProducts(parentProducts);
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleProductClick = (product: Product) => {
    setSelectedProduct(product);
    setDialogOpen(true);
  };

  const categories = useMemo(() => {
    const cats = new Set(products.map(p => p.category || "Lainnya"));
    return ["Semua", ...Array.from(cats).sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = activeCategory === "Semua" || (product.category || "Lainnya") === activeCategory;
      return matchesSearch && matchesCategory;
    }).sort((a, b) => {
      // Prioritize items with stock > 0
      const aHasStock = a.stock > 0;
      const bHasStock = b.stock > 0;

      if (aHasStock && !bHasStock) return -1;
      if (!aHasStock && bHasStock) return 1;
      return 0;
    });
  }, [products, searchQuery, activeCategory]);

  const features = [
    { icon: Shield, label: "100% Aman", color: "text-emerald-500" },
    { icon: Zap, label: "Proses Kilat", color: "text-amber-500" },
    { icon: Clock, label: "Layanan 24/7", color: "text-blue-500" },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section with Banner */}
        <section className="pt-4 pb-2 sm:pt-6 sm:pb-4">
          <div className="container mx-auto px-4">
            <div className="relative rounded-2xl overflow-hidden aspect-[2.5/1] sm:aspect-[3/1] bg-muted shadow-sm border border-border/50">
              {/* Optimized Image Loading */}
              {bannerImages.map((src, index) => (
                <div
                  key={src}
                  className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${index === currentBanner ? 'opacity-100 z-10' : 'opacity-0 z-0'
                    }`}
                >
                  <img
                    src={src}
                    alt="Banner"
                    className="w-full h-full object-cover"
                    loading={index === 0 ? "eager" : "lazy"}
                  />
                </div>
              ))}

              {/* Banner Indicators - Pill Style (Hidden on Mobile) */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 hidden sm:flex items-center gap-1.5 py-1 px-2 rounded-full bg-black/50 border border-white/10">
                {bannerImages.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentBanner(index)}
                    className={`rounded-full transition-all duration-300 ${index === currentBanner
                      ? 'bg-white w-5 h-1'
                      : 'bg-white/50 w-1 h-1 hover:bg-white'
                      }`}
                    aria-label={`Go to slide ${index + 1}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Description & Features */}
        <section className="py-4">
          <div className="container mx-auto px-4 text-center">
            <p className="text-sm sm:text-base text-muted-foreground mb-4 max-w-xl mx-auto leading-relaxed">
              Temukan berbagai akun premium dengan harga terbaik. Proses cepat, aman, dan terpercaya.
            </p>

            <div className="flex flex-wrap justify-center gap-3 sm:gap-4">
              {[
                { icon: Shield, label: "100% Aman", color: "text-emerald-400" },
                { icon: Zap, label: "Proses Kilat", color: "text-amber-400" },
                { icon: Clock, label: "24/7 Support", color: "text-blue-400" },
              ].map((feature, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 px-4 py-2 rounded-full bg-card/50 border border-border/30"
                >
                  <feature.icon className={`w-4 h-4 ${feature.color}`} />
                  <span className="text-sm font-medium text-foreground/80">{feature.label}</span>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col items-center gap-3">
              <p className="text-xs font-medium text-muted-foreground/80">Jika ada masalah hubungi:</p>
              <div className="flex gap-3">
                <a
                  href="https://t.me/wimedia_id"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#229ED9]/10 text-[#229ED9] hover:bg-[#229ED9]/20 transition-all border border-[#229ED9]/20 hover:scale-105 active:scale-95"
                >
                  <Send className="w-4 h-4" />
                  <span className="text-xs font-bold">@wimedia_id</span>
                </a>
              </div>
            </div>

            {/* Social Boost Banner */}
            <Link to="/social-boost" className="block mt-6">
              <div className="flex items-center justify-center gap-3 px-5 py-3 rounded-xl bg-gradient-to-r from-pink-500/10 to-purple-500/10 border border-pink-500/20 active:opacity-80 transition-all">
                <Users className="w-5 h-5 text-pink-500" />
                <span className="text-sm font-semibold text-foreground">Jasa Followers & Likes</span>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </div>
            </Link>

            {/* Langganan Aplikasi Premium Banner */}
            <button 
              onClick={() => {
                // Scroll ke section products
                document.getElementById('products-section')?.scrollIntoView({ 
                  behavior: 'smooth',
                  block: 'start' // atau 'center'
                });
              }} 
              className="block mt-6 w-full"
            >
              <div className="flex items-center justify-center gap-3 px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-500/10 to-green-500/10 border border-emerald-500/20 active:opacity-80 transition-all hover:scale-[1.02]">
                <Package className="w-5 h-5 text-emerald-500" />
                <span className="text-sm font-semibold text-foreground">Langganan Aplikasi Premium</span>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </div>
            </button>
          </div>
        </section>

        {/* Search & Categories */}
        <section className="py-3 sm:py-6">
          <div className="container mx-auto px-4 space-y-3 sm:space-y-6">
            {/* Header Title Section */}
            <div className="flex items-center gap-3 px-1">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
                <ShoppingBag className="w-6 h-6 text-white fill-white/20" />
              </div>
              <div>
                <h2 className="font-bold text-lg leading-tight">Produk Tersedia</h2>
                <p className="text-xs text-muted-foreground">Pilih produk yang kamu inginkan</p>
              </div>
            </div>

            {/* Search Bar */}
            <div className="relative max-w-lg mx-auto">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Cari produk..."
                className="pl-10 h-10 sm:h-11 rounded-xl bg-card border-border/50 focus:bg-background transition-colors text-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {/* Category Pills - Horizontal Scroll on Mobile */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0 sm:justify-center sm:flex-wrap">
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => setActiveCategory(category)}
                  className={`flex-shrink-0 h-7 px-5 rounded-full text-[11px] font-bold flex items-center justify-center transition-all border ${activeCategory === category
                    ? "bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-500/20"
                    : "bg-card/50 text-muted-foreground border-border/50 hover:bg-muted"
                    }`}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Products Grid */}
        <section id="products-section" className="py-4 sm:py-6">
          <div className="container mx-auto px-4">
            <div className="flex items-center justify-between mb-4 border-b border-border/40 pb-2">
              <h2 className="text-lg font-bold flex items-center gap-2 uppercase tracking-wide">
                <ChevronRight className="w-5 h-5 text-primary" />
                {activeCategory === "Semua" ? "Semua Produk" : activeCategory}
              </h2>
              <span className="text-xs font-medium text-muted-foreground bg-muted/50 px-2 py-1 rounded-md">
                {filteredProducts.length} produk
              </span>
            </div>

            {loading ? (
              <ProductGridSkeleton count={12} />
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-20 bg-card/50 rounded-2xl border border-dashed border-border/50">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                  <Search className="w-8 h-8 text-muted-foreground" />
                </div>
                <h3 className="font-semibold text-lg mb-1">Tidak Ditemukan</h3>
                <p className="text-muted-foreground text-sm">Coba kata kunci atau kategori lain</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    id={product.id}
                    name={product.name}
                    description={product.description || undefined}
                    price={product.price}
                    original_price={product.original_price}
                    image_url={product.image_url || undefined}
                    stock={product.stock}
                    has_variants={product.has_variants}
                    variant_count={product.variant_count}
                    onClick={() => handleProductClick(product)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Product Modal */}
      <ProductDetailDialog product={selectedProduct} open={dialogOpen} onOpenChange={setDialogOpen} />

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default Index;
