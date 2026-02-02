import { useState } from "react";
import { Package, Layers } from "lucide-react";

interface ProductCardProps {
  id: string;
  name: string;
  description?: string;
  price: number;
  original_price?: number;
  image_url?: string;
  stock: number;
  onClick?: () => void;
  has_variants?: boolean;
  variant_count?: number;
}

export function ProductCard({ name, price, original_price, image_url, stock, onClick, has_variants, variant_count }: ProductCardProps) {
  const [imageError, setImageError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(price);
  };

  const showImage = image_url && image_url.length > 0 && !imageError;
  const hasDiscount = original_price && original_price > price;

  // Calculate discount percentage
  const discountPercent = hasDiscount
    ? Math.round(((original_price - price) / original_price) * 100)
    : 0;

  return (
    <div
      onClick={onClick}
      className="group relative rounded-xl overflow-hidden cursor-pointer active:opacity-90"
    >
      {/* Card Container */}
      <div className="relative aspect-square bg-card border border-border/30 rounded-xl overflow-hidden">
        {/* Image or Placeholder */}
        {showImage ? (
          <>
            {!imageLoaded && (
              <div className="absolute inset-0 flex items-center justify-center bg-muted">
                <Package className="w-8 h-8 text-muted-foreground/30" />
              </div>
            )}
            <img
              src={image_url}
              alt={name}
              className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageError(true)}
            />
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-muted to-card">
            <Package className="w-10 h-10 text-muted-foreground/30" />
          </div>
        )}

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent pointer-events-none" />

        {/* Stock Badge - Top right */}
        <div className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold ${stock > 0
          ? 'bg-emerald-500/90 text-white'
          : 'bg-red-500/90 text-white'
          }`}>
          {stock > 0 ? stock : 'Habis'}
        </div>

        {/* Discount Badge - Top Left */}
        {hasDiscount && !has_variants && (
          <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-red-500/90 text-white shadow-sm">
            -{discountPercent}%
          </div>
        )}

        {/* Content overlay - Bottom */}
        <div className="absolute bottom-0 left-0 right-0 p-2">
          <h3 className="font-semibold text-white text-[10px] sm:text-xs leading-tight line-clamp-2 mb-0.5">
            {name}
          </h3>
          <div className="flex flex-col items-start leading-none">
            {has_variants && variant_count && variant_count > 0 ? (
              // Jika punya varian, tampilkan jumlah varian
              <p className="text-xs sm:text-sm font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-400 flex items-center gap-1">
                <Layers className="w-3 h-3 text-blue-400" />
                {variant_count} Varian
              </p>
            ) : (
              // Jika tidak punya varian, tampilkan harga
              <>
                {hasDiscount && (
                  <span className="text-[10px] text-white/60 line-through decoration-white/40 mb-0.5">
                    {formatPrice(original_price)}
                  </span>
                )}
                <p className="text-xs sm:text-sm font-bold text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">
                  {formatPrice(price)}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
