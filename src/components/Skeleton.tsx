import { cn } from "@/lib/utils";

interface SkeletonProps {
    className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
    return (
        <div
            className={cn(
                "animate-pulse rounded-lg bg-muted/50",
                className
            )}
        />
    );
}

// Product Card Skeleton
export function ProductCardSkeleton() {
    return (
        <div className="bg-card border border-border/50 rounded-xl overflow-hidden">
            <Skeleton className="aspect-square w-full rounded-none" />
            <div className="p-3 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-5 w-1/2" />
            </div>
        </div>
    );
}

// Product Grid Skeleton
export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
    return (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
            {Array.from({ length: count }).map((_, i) => (
                <ProductCardSkeleton key={i} />
            ))}
        </div>
    );
}

// Cart Item Skeleton
export function CartItemSkeleton() {
    return (
        <div className="bg-card border border-border rounded-2xl p-4 flex gap-4 animate-pulse">
            <Skeleton className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl flex-shrink-0" />
            <div className="flex-1 space-y-3 py-1">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-6 w-1/3" />
                <div className="flex items-center gap-2 mt-4">
                    <Skeleton className="h-8 w-24 rounded-lg" />
                </div>
            </div>
        </div>
    );
}

// Order Card Skeleton
export function OrderCardSkeleton() {
    return (
        <div className="bg-card border border-border rounded-xl p-4 animate-pulse">
            <div className="flex items-center justify-between mb-3">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <div className="space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-6 w-1/3" />
            </div>
        </div>
    );
}

// Text Line Skeleton
export function TextSkeleton({ lines = 3 }: { lines?: number }) {
    return (
        <div className="space-y-2">
            {Array.from({ length: lines }).map((_, i) => (
                <Skeleton
                    key={i}
                    className={cn("h-4", i === lines - 1 ? "w-2/3" : "w-full")}
                />
            ))}
        </div>
    );
}

// Avatar Skeleton
export function AvatarSkeleton({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
    const sizeClasses = {
        sm: "w-8 h-8",
        md: "w-10 h-10",
        lg: "w-16 h-16"
    };

    return <Skeleton className={cn("rounded-full", sizeClasses[size])} />;
}
