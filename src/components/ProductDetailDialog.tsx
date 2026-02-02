import { useState, useEffect } from "react";
import { Package, ShoppingBag, X, Sparkles, Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addToCart } from "@/lib/cart";
import { useNavigate } from "react-router-dom";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";

interface ProductVariant {
  id: string;
  name: string;
  price: number;
  stock: number;
  description?: string;
}

interface ProductDetailDialogProps {
  product: {
    id: string;
    name: string;
    description?: string;
    price: number;
    original_price?: number;
    image_url?: string;
    stock: number;
    category?: string;
    min_order?: number;
    max_order?: number;
    parent_id?: string | null;
    has_variants?: boolean;
  } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProductDetailDialog({ product, open, onOpenChange }: ProductDetailDialogProps) {
  const navigate = useNavigate();
  const { showWarning } = useAlertPopup();
  const [imageLoaded, setImageLoaded] = useState(false);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [loadingVariants, setLoadingVariants] = useState(false);
  const [showVariantDropdown, setShowVariantDropdown] = useState(false);

  // Fetch variants when product changes
  useEffect(() => {
    if (product && open && product.has_variants) {
      fetchVariants(product.id);
    } else {
      setVariants([]);
      setSelectedVariant(null);
    }
    setImageLoaded(false);
  }, [product, open]);

  const fetchVariants = async (parentId: string) => {
    setLoadingVariants(true);
    try {
      const { data: variantsData, error } = await supabase
        .from('products')
        .select('*')
        .eq('parent_id', parentId)
        .order('price', { ascending: true });

      if (error) throw error;

      // Get stock for each variant
      const variantsWithStock = await Promise.all(
        (variantsData || []).map(async (v) => {
          const { data: stockCount } = await supabase.rpc('get_product_stock_count', { p_product_id: v.id });
          return {
            id: v.id,
            name: v.name,
            price: v.price,
            stock: stockCount || 0,
            description: v.description
          };
        })
      );

      setVariants(variantsWithStock);
      // Auto-select first variant with stock
      const firstAvailable = variantsWithStock.find(v => v.stock > 0) || variantsWithStock[0];
      if (firstAvailable) setSelectedVariant(firstAvailable);
    } catch (error) {
      console.error('Error fetching variants:', error);
    } finally {
      setLoadingVariants(false);
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(price);
  };

  const handleBuyNow = () => {
    if (!product) return;

    const productToBuy = selectedVariant || product;
    const stockCheck = selectedVariant ? selectedVariant.stock : product.stock;

    if (stockCheck === 0) {
      showWarning("Stok Habis", "Produk ini sedang tidak tersedia");
      return;
    }

    addToCart({
      productId: selectedVariant ? selectedVariant.id : product.id,
      name: selectedVariant ? selectedVariant.name : product.name,
      price: selectedVariant ? selectedVariant.price : product.price,
      image_url: product.image_url,
      min_order: product.min_order,
      max_order: product.max_order
    });

    onOpenChange(false);
    navigate('/cart');
  };

  if (!product || !open) return null;

  const displayPrice = selectedVariant ? selectedVariant.price : product.price;
  const displayStock = selectedVariant ? selectedVariant.stock : product.stock;
  const displayName = selectedVariant ? selectedVariant.name : product.name;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/80 animate-in"
        onClick={() => onOpenChange(false)}
      />

      {/* Modal Container - Always Centered */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          className="relative w-full max-w-sm bg-card border border-border/50 rounded-2xl shadow-2xl overflow-hidden pointer-events-auto animate-scale-in max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close Button */}
          <button
            onClick={() => onOpenChange(false)}
            className="absolute top-3 right-3 z-30 w-7 h-7 shrink-0 aspect-square rounded-full bg-black/20 backdrop-blur-sm text-white/90 flex items-center justify-center hover:bg-black/40 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Product Image Section */}
          <div className="relative">
            <div className="relative aspect-[4/3] bg-muted overflow-hidden">
              {product.image_url ? (
                <>
                  {!imageLoaded && (
                    <div className="absolute inset-0 flex items-center justify-center bg-muted">
                      <Package className="w-12 h-12 text-muted-foreground/30" />
                    </div>
                  )}
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className={`w-full h-full object-cover ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
                    onLoad={() => setImageLoaded(true)}
                  />
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Package className="w-16 h-16 text-muted-foreground/30" />
                </div>
              )}

              {/* Gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent" />
            </div>

            {/* Category Badge */}
            {product.category && (
              <div className="absolute top-3 left-3 px-3 py-1.5 bg-primary/90 text-primary-foreground text-xs font-semibold rounded-full flex items-center gap-1.5">
                <Sparkles className="w-3 h-3" />
                {product.category}
              </div>
            )}

            {/* Stock Badge */}
            <div className={`absolute bottom-3 right-3 px-3 py-1.5 text-xs font-bold rounded-full flex items-center gap-1.5 ${displayStock > 0
              ? 'bg-emerald-500/90 text-white'
              : 'bg-red-500/90 text-white'
              }`}>
              {displayStock > 0 ? (
                <>
                  <Check className="w-3 h-3" />
                  Stok: {displayStock}
                </>
              ) : 'Habis'}
            </div>
          </div>

          {/* Content Section */}
          <div className="relative p-5 space-y-4">
            {/* Product Info */}
            <div>
              <h3 className="text-xl font-bold leading-tight mb-2 text-foreground">
                {product.name}
              </h3>
              <div className="flex items-baseline gap-3">
                {product.original_price && product.original_price > displayPrice && (
                  <span className="text-lg text-muted-foreground line-through decoration-red-500/50">
                    {formatPrice(product.original_price)}
                  </span>
                )}
                <span className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">
                  {formatPrice(displayPrice)}
                </span>
              </div>
            </div>

            {/* Variant Selector */}
            {product.has_variants && variants.length > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Pilih Varian</label>
                <div className="relative">
                  <button
                    onClick={() => setShowVariantDropdown(!showVariantDropdown)}
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-muted/50 border border-border hover:border-primary/50 transition-colors"
                  >
                    <div className="flex flex-col items-start">
                      <span className="font-medium text-sm">{selectedVariant?.name || 'Pilih varian'}</span>
                      {selectedVariant && (
                        <span className="text-xs text-muted-foreground">
                          {formatPrice(selectedVariant.price)} • Stok: {selectedVariant.stock}
                        </span>
                      )}
                    </div>
                    <ChevronDown className={`w-5 h-5 text-muted-foreground transition-transform ${showVariantDropdown ? 'rotate-180' : ''}`} />
                  </button>

                  <AnimatePresence>
                    {showVariantDropdown && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.15 }}
                        className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-xl shadow-xl overflow-hidden z-10"
                      >
                        {variants.map((variant) => (
                          <button
                            key={variant.id}
                            onClick={() => {
                              setSelectedVariant(variant);
                              setShowVariantDropdown(false);
                            }}
                            disabled={variant.stock === 0}
                            className={`w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors border-b border-border/50 last:border-0 ${selectedVariant?.id === variant.id ? 'bg-primary/10' : ''
                              } ${variant.stock === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                          >
                            <div className="flex flex-col items-start">
                              <span className="font-medium text-sm">{variant.name}</span>
                              <span className="text-xs text-muted-foreground">
                                Stok: {variant.stock}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-primary">{formatPrice(variant.price)}</span>
                              {selectedVariant?.id === variant.id && (
                                <Check className="w-4 h-4 text-primary" />
                              )}
                            </div>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* Description */}
            {(selectedVariant?.description || product.description) && (
              <div className="p-3 rounded-xl bg-muted/50 border border-border/50">
                <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3">
                  {selectedVariant?.description || product.description}
                </p>
              </div>
            )}

            {/* Buy Button */}
            <Button
              onClick={handleBuyNow}
              disabled={displayStock === 0 || (product.has_variants && !selectedVariant)}
              className="w-full h-12 text-base font-bold gap-2 rounded-xl bg-gradient-primary active:opacity-90"
              size="lg"
            >
              <ShoppingBag className="w-5 h-5" />
              {displayStock === 0 ? 'Stok Habis' : 'Beli Sekarang'}
            </Button>

            {/* Trust badges */}
            <div className="flex items-center justify-center gap-4 pt-2">
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <div className="w-4 h-4 rounded-full bg-emerald-500/20 flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 text-emerald-500" />
                </div>
                Instan
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <div className="w-4 h-4 rounded-full bg-primary/20 flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 text-primary" />
                </div>
                Garansi
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <div className="w-4 h-4 rounded-full bg-accent/20 flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 text-accent" />
                </div>
                Aman
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
