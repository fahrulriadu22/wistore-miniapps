import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Instagram, Music2, Users, Heart, Eye, MessageCircle, Share, ChevronRight, Search, X, CheckCircle2, AlertCircle, ClipboardList, Clock, RefreshCw, Star, Package, TrendingUp, Crown, Zap } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import { socialBoostService } from '@/lib/social-boost-service';

interface Service {
    id: number;
    name: string;
    type: string;
    category: string;
    price: number;
    min: number;
    max: number;
    refill: number;
    average_time: string;
    description: string;
    is_best_seller?: boolean;
    package_options?: PackageOption[];
}

interface PackageOption {
    label: string;
    quantity: number;
    pricePerUnit: number;
    custom?: boolean;
    is_popular?: boolean;
}

interface SocialBoostFeeSettings {
    fee_percentage: number; // Fee dalam persen
    min_transaction_amount: number;
}

const defaultFeeSettings: SocialBoostFeeSettings = {
    fee_percentage: 20, // 🔥 DEFAULT 20% BUKAN 120%
    min_transaction_amount: 5000, // 🔥 MINIMAL TRANSAKSI Rp 5,000
};

interface OrderStatus {
    id: number;
    service: string;
    target: string;
    quantity: number;
    start_count: number;
    status: string;
    remains: number;
    created_at: string;
}

const ITEMS_PER_PAGE = 12;

const SocialBoost = () => {
    const navigate = useNavigate();
    const { showSuccess, showError } = useAlertPopup();
    const [services, setServices] = useState<Service[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'instagram' | 'tiktok'>('instagram');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('Semua');
    const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>('default');

    // Infinite scroll state
    const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);
    const [loadingMore, setLoadingMore] = useState(false);
    const loadMoreRef = useRef<HTMLDivElement>(null);

    // User session
    const [userId, setUserId] = useState<string | null>(null);

    // Order Modal State
    const [selectedService, setSelectedService] = useState<Service | null>(null);
    const [selectedPackage, setSelectedPackage] = useState<string>('');
    const [orderTarget, setOrderTarget] = useState('');
    const [orderQuantity, setOrderQuantity] = useState('');
    const [ordering, setOrdering] = useState(false);

    // Check Status Modal State
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [statusOrderId, setStatusOrderId] = useState('');
    const [checkingStatus, setCheckingStatus] = useState(false);
    const [orderStatus, setOrderStatus] = useState<OrderStatus | null>(null);

    // Order History State
    const [orderHistory, setOrderHistory] = useState<Array<{
        id?: string;
        payment_order_id?: string;
        order_id: number;
        service_name: string;
        target: string;
        quantity: number;
        price: number;
        status: string;
        created_at: string;
    }>>([]);
    const [showHistoryModal, setShowHistoryModal] = useState(false);

    // Fee Settings State
    const [feeSettings, setFeeSettings] = useState<SocialBoostFeeSettings>(defaultFeeSettings);

// Sample data sebagai fallback - INSTAGRAM & TIKTOK
const sampleServices: Service[] = [
    // ============ INSTAGRAM ============
    { 
        id: 1, 
        name: "FOLLOWERS INSTAGRAM INDONESIA REAL", 
        type: "default", 
        category: "Instagram Followers", 
        price: 40091, // Rp 40,091 per 1000 followers
        min: 200, 
        max: 2000, 
        refill: 7, 
        average_time: "30-60 menit", 
        description: "Followers Indonesia, low drop, high quality",
        is_best_seller: true,
        package_options: [
            { label: "200 Followers", quantity: 200, pricePerUnit: 40091, is_popular: true },
            { label: "500 Followers", quantity: 500, pricePerUnit: 38000, is_popular: false },
            { label: "1000 Followers", quantity: 1000, pricePerUnit: 35000, is_popular: false },
            { label: "Custom (Min 100)", quantity: 0, pricePerUnit: 40091, custom: true }
        ]
    },
    { 
        id: 2, 
        name: "FOLLOWERS INSTAGRAM LUAR NEGERI", 
        type: "default", 
        category: "Instagram Followers", 
        price: 10355, // Rp 10,355 per 1000 followers
        min: 200, 
        max: 10000, 
        refill: 0, 
        average_time: "15-30 menit", 
        description: "Followers luar negeri, no drop, high quality",
        is_best_seller: false,
        package_options: [
            { label: "1000 Followers", quantity: 1000, pricePerUnit: 10355, is_popular: true },
            { label: "5000 Followers", quantity: 5000, pricePerUnit: 9800, is_popular: false },
            { label: "10000 Followers", quantity: 10000, pricePerUnit: 9200, is_popular: false },
            { label: "Custom (Min 100)", quantity: 0, pricePerUnit: 10355, custom: true }
        ]
    },
    { 
        id: 3, 
        name: "LIKE INSTAGRAM INDONESIA REAL", 
        type: "default", 
        category: "Instagram Likes", 
        price: 14625, // Rp 14,625 per 1000 likes
        min: 200, 
        max: 500, 
        refill: 0, 
        average_time: "15-30 menit", 
        description: "Likes dari akun real indonesia, instant delivery",
        is_best_seller: true,
        package_options: [
            { label: "100 Likes", quantity: 100, pricePerUnit: 14625, is_popular: true },
            { label: "200 Likes", quantity: 200, pricePerUnit: 14000, is_popular: false },
            { label: "500 Likes", quantity: 500, pricePerUnit: 13500, is_popular: false },
            { label: "Custom (Min 10)", quantity: 0, pricePerUnit: 14625, custom: true }
        ]
    },
    { 
        id: 4, 
        name: "VIEWS INSTAGRAM INDONESIA", 
        type: "default", 
        category: "Instagram Views", 
        price: 37, // Rp 37 per 1000 views
        min: 1000, 
        max: 100000, 
        refill: 0, 
        average_time: "Instant", 
        description: "instagram view Server 14 [ INSTANT ] [ Works for Reels ]",
        is_best_seller: false,
        package_options: [
            { label: "5000 Views", quantity: 5000, pricePerUnit: 37, is_popular: true },
            { label: "10000 Views", quantity: 10000, pricePerUnit: 35, is_popular: false },
            { label: "50000 Views", quantity: 50000, pricePerUnit: 32, is_popular: false },
            { label: "Custom (Min 1000)", quantity: 0, pricePerUnit: 37, custom: true }
        ]
    },
    
    // ============ TIKTOK ============
    { 
        id: 5, 
        name: "FOLLOWERS TIKTOK INDONESIA REAL", 
        type: "default", 
        category: "TikTok Followers", 
        price: 46000, // Rp 46,000 per 1000 followers
        min: 200, 
        max: 5000, 
        refill: 30, 
        average_time: "500/day", 
        description: "Followers Indonesia, low drop, high quality",
        is_best_seller: true,
        package_options: [
            { label: "500 Followers", quantity: 500, pricePerUnit: 46000, is_popular: true },
            { label: "1000 Followers", quantity: 1000, pricePerUnit: 44000, is_popular: false },
            { label: "5000 Followers", quantity: 5000, pricePerUnit: 42000, is_popular: false },
            { label: "Custom (Min 100)", quantity: 0, pricePerUnit: 46000, custom: true }
        ]
    },
    { 
        id: 6, 
        name: "FOLLOWERS TIKTOK LUAR NEGERI", 
        type: "default", 
        category: "TikTok Followers", 
        price: 14468, // Rp 14,468 per 1000 followers
        min: 200, 
        max: 10000, 
        refill: 0, 
        average_time: "2k-3k/days", 
        description: "Followers luar negeri, no drop, high quality",
        is_best_seller: false,
        package_options: [
            { label: "1000 Followers", quantity: 1000, pricePerUnit: 14468, is_popular: true },
            { label: "5000 Followers", quantity: 5000, pricePerUnit: 13800, is_popular: false },
            { label: "10000 Followers", quantity: 10000, pricePerUnit: 13000, is_popular: false },
            { label: "Custom (Min 100)", quantity: 0, pricePerUnit: 14468, custom: true }
        ]
    },
    { 
        id: 7, 
        name: "LIKE TIKTOK REAL ACCOUNT", 
        type: "default", 
        category: "TikTok Likes", 
        price: 2384, // Rp 2,384 per 1000 likes
        min: 200, 
        max: 10000, 
        refill: 999, // Lifetime refill
        average_time: "1K/30 minutes", 
        description: "Likes TikTok mix, high quality, instant delivery",
        is_best_seller: true,
        package_options: [
            { label: "1000 Likes", quantity: 1000, pricePerUnit: 2384, is_popular: true },
            { label: "5000 Likes", quantity: 5000, pricePerUnit: 2300, is_popular: false },
            { label: "10000 Likes", quantity: 10000, pricePerUnit: 2200, is_popular: false },
            { label: "Custom (Min 100)", quantity: 0, pricePerUnit: 2384, custom: true }
        ]
    },
    { 
        id: 8, 
        name: "TIKTOK VIEWS INDONESIA", 
        type: "default", 
        category: "TikTok Views", 
        price: 150, // Rp 150 per 1000 views
        min: 1000, 
        max: 10000000, // Unlimited
        refill: 30, 
        average_time: "Instant", 
        description: "TikTok View [ Server 6 ] [ 30 Days Refill ] [ Max Unlimited ] [ Instant Start ] [ 10M/Day ]",
        is_best_seller: false,
        package_options: [
            { label: "10K Views", quantity: 10000, pricePerUnit: 150, is_popular: true },
            { label: "50K Views", quantity: 50000, pricePerUnit: 140, is_popular: false },
            { label: "100K Views", quantity: 100000, pricePerUnit: 130, is_popular: false },
            { label: "Custom (Min 1K)", quantity: 0, pricePerUnit: 150, custom: true }
        ]
    }
];

const fetchServices = async () => {
  try {
    setLoading(true);
    setError(null);

    // Gunakan service lokal
    const services = await socialBoostService.getServices();
    
    // Filter hanya best sellers jika perlu, atau tampilkan semua
    const bestSellers = services.filter(service => service.is_best_seller);
    
    // Gunakan best sellers jika ada, jika tidak gunakan semua
    setServices(bestSellers.length > 0 ? bestSellers : services.slice(0, 8));
    
  } catch (err) {
    console.error('Error fetching services:', err);
    // Fallback ke sample data dari service
    const fallbackServices = socialBoostService.getSampleServices();
    setServices(fallbackServices.filter(s => s.is_best_seller));
    setError('Menggunakan data sample');
  } finally {
    setLoading(false);
  }
};

    // Load order history
    const loadOrderHistory = async (uid: string | null) => {
        if (uid) {
            // User logged in - load from database
            const { data, error } = await (supabase as any)
                .from('social_boost_orders')
                .select('*')
                .eq('user_id', uid)
                .order('created_at', { ascending: false })
                .limit(50);

            if (!error && data) {
                setOrderHistory(data);
            }
        } else {
            // Not logged in - load from localStorage
            const savedOrders = JSON.parse(localStorage.getItem('social_boost_orders') || '[]');
            setOrderHistory(savedOrders);
        }
    };

    // Fetch fee settings from database
    const fetchFeeSettings = async () => {
        try {
            const { data, error } = await (supabase.from('site_settings' as any) as any)
                .select('*')
                .eq('key', 'social_boost_fee')
                .maybeSingle() as { data: { value: SocialBoostFeeSettings } | null; error: any };

            if (!error && data?.value) {
                setFeeSettings(data.value);
            } else {
                // 🔥 Gunakan default fee 20% jika tidak ada setting
                setFeeSettings(defaultFeeSettings);
            }
        } catch (err) {
            console.log('Using default fee settings');
        }
    };

    useEffect(() => {
        fetchServices();
        fetchFeeSettings();

        // Check user session
        const checkUser = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            const uid = user?.id || null;
            setUserId(uid);
            await loadOrderHistory(uid);
        };
        checkUser();

        // Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
            const uid = session?.user?.id || null;
            setUserId(uid);
            await loadOrderHistory(uid);
        });

        return () => subscription.unsubscribe();
    }, []);

    const formatPrice = (price: number) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(price);
    };

    const formatNumber = (num: number) => {
        if (num >= 1000000) return `${(num / 1000000).toFixed(1)}jt`;
        if (num >= 1000) return `${(num / 1000).toFixed(0)}rb`;
        return num.toString();
    };

    // Strip HTML tags from description
    const stripHtml = (html: string) => {
        if (!html) return '';
        return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    };

// 🔥 PERBAIKAN PERHITUNGAN HARGA
const calculateTotal = () => {
  if (!selectedService || !orderQuantity) return 0;
  
  const qty = parseInt(orderQuantity) || 0;
  
  // Harga per unit (sudah per 1000)
  let pricePerUnit = selectedService.price;
  
  // Jika paket dipilih, gunakan harga dari paket
  if (selectedPackage && selectedService.package_options) {
    const selectedPkg = selectedService.package_options.find(
      (p: PackageOption) => p.label === selectedPackage
    );
    if (selectedPkg?.pricePerUnit) {
      pricePerUnit = selectedPkg.pricePerUnit;
    }
  }
  
  // Formula: (harga per 1000) * (quantity / 1000)
  const basePrice = (pricePerUnit * qty) / 1000;
  const feeAmount = basePrice * (feeSettings.fee_percentage / 100);
  
  return Math.max(
    Math.ceil(basePrice + feeAmount),
    feeSettings.min_transaction_amount
  );
};

const calculateBasePrice = () => {
  if (!selectedService || !orderQuantity) return 0;
  
  const qty = parseInt(orderQuantity) || 0;
  let pricePerUnit = selectedService.price;
  
  if (selectedPackage && selectedService.package_options) {
    const selectedPkg = selectedService.package_options.find(
      (p: PackageOption) => p.label === selectedPackage
    );
    if (selectedPkg?.pricePerUnit) {
      pricePerUnit = selectedPkg.pricePerUnit;
    }
  }
  
  return (pricePerUnit * qty) / 1000;
};

    // Calculate fee amount
    const calculateFeeAmount = () => {
        const basePrice = calculateBasePrice();
        return Math.ceil(basePrice * (feeSettings.fee_percentage / 100));
    };

    // Calculate minimum quantity needed to reach minimum transaction
    const getMinQuantityForMinTransaction = () => {
        if (!selectedService) return 0;
        
        let pricePerUnit = selectedService.price / 1000;
        if (selectedPackage && selectedService.package_options) {
            const selectedPkg = selectedService.package_options.find(
                (p: PackageOption) => p.label === selectedPackage && !p.custom
            );
            if (selectedPkg?.pricePerUnit) {
                pricePerUnit = selectedPkg.pricePerUnit;
                
                // Untuk paket tetap, return quantity paket
                if (selectedPkg.quantity > 0) {
                    return selectedPkg.quantity;
                }
            }
        }
        
        if (pricePerUnit <= 0) return selectedService.min;
        
        const multiplier = 1 + (feeSettings.fee_percentage / 100);
        const minQtyForMinTx = Math.ceil(feeSettings.min_transaction_amount / (pricePerUnit * multiplier));
        return Math.max(minQtyForMinTx, selectedService.min);
    };

    // Check if current order meets minimum transaction
    const meetsMinimumTransaction = () => {
        return calculateTotal() >= feeSettings.min_transaction_amount;
    };

    // Filter services by platform
    const filteredByPlatform = useMemo(() => {
        return services.filter(service => {
            const category = service.category.toLowerCase();
            if (activeTab === 'instagram') return category.includes('instagram');
            if (activeTab === 'tiktok') return category.includes('tiktok');
            return false;
        });
    }, [services, activeTab]);

    // Get unique categories
    const categories = useMemo(() => {
        const cats = new Set(filteredByPlatform.map(s => s.category));
        return ['Semua', ...Array.from(cats).sort()];
    }, [filteredByPlatform]);

    // Filter by search and category, then sort
    const filteredServices = useMemo(() => {
        let result = filteredByPlatform.filter(service => {
            const matchesSearch = service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                service.category.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesCategory = selectedCategory === 'Semua' || service.category === selectedCategory;
            return matchesSearch && matchesCategory;
        });

        // Apply sorting
        if (sortBy === 'price_asc') {
            result = [...result].sort((a, b) => a.price - b.price);
        } else if (sortBy === 'price_desc') {
            result = [...result].sort((a, b) => b.price - a.price);
        }

        return result;
    }, [filteredByPlatform, searchQuery, selectedCategory, sortBy]);

    // Visible services (limited for performance)
    const visibleServices = useMemo(() => {
        return filteredServices.slice(0, visibleCount);
    }, [filteredServices, visibleCount]);

    const hasMore = visibleCount < filteredServices.length;

    // Reset visible count when filters change
    useEffect(() => {
        setVisibleCount(ITEMS_PER_PAGE);
    }, [activeTab, selectedCategory, searchQuery, sortBy]);

    // Load more function
    const loadMore = useCallback(() => {
        if (hasMore && !loadingMore) {
            setLoadingMore(true);
            setTimeout(() => {
                setVisibleCount(prev => prev + ITEMS_PER_PAGE);
                setLoadingMore(false);
            }, 200);
        }
    }, [hasMore, loadingMore]);

    // Infinite scroll with Intersection Observer
    useEffect(() => {
        const currentRef = loadMoreRef.current;
        if (!currentRef) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting) {
                    loadMore();
                }
            },
            { threshold: 0.1, rootMargin: '200px' }
        );

        observer.observe(currentRef);

        return () => {
            observer.disconnect();
        };
    }, [loadMore, visibleServices.length]);

    // Get icon for category
    const getCategoryIcon = (category: string) => {
        const cat = category.toLowerCase();
        if (cat.includes('follower')) return Users;
        if (cat.includes('like')) return Heart;
        if (cat.includes('view')) return Eye;
        if (cat.includes('comment')) return MessageCircle;
        if (cat.includes('share')) return Share;
        return Users;
    };

    // Open order modal
    const handleOrder = (service: Service) => {
        setSelectedService(service);
        setOrderTarget('');
        setSelectedPackage('');
        
        // Set default package jika ada
        if (service.package_options && service.package_options.length > 0) {
            const defaultPkg = service.package_options.find(p => p.is_popular) || service.package_options[0];
            if (defaultPkg) {
                setSelectedPackage(defaultPkg.label);
                if (!defaultPkg.custom && defaultPkg.quantity > 0) {
                    setOrderQuantity(String(defaultPkg.quantity));
                } else {
                    // Untuk custom atau paket 0 quantity, set min
                    setOrderQuantity(String(service.min));
                }
            }
        } else {
            // Fallback ke min quantity
            const pricePerUnit = service.price / 1000;
            const multiplier = 1 + (feeSettings.fee_percentage / 100);
            const minQtyForMinTx = Math.ceil(feeSettings.min_transaction_amount / (pricePerUnit * multiplier));
            const effectiveMinQty = Math.max(minQtyForMinTx, service.min);
            setOrderQuantity(String(effectiveMinQty));
        }
    };

    // Close order modal
    const closeModal = () => {
        setSelectedService(null);
        setSelectedPackage('');
        setOrderTarget('');
        setOrderQuantity('');
    };

    // Submit order dengan validasi paket
    const submitOrder = async () => {
        if (!selectedService) return;

        const qty = parseInt(orderQuantity) || 0;

        // Validasi target
        if (!orderTarget.trim()) {
            showError("Error", "Masukkan target (username/link)");
            return;
        }
        
        // 🔥 VALIDASI PAKET TETAP
        if (selectedPackage && selectedService.package_options) {
            const selectedPkg = selectedService.package_options.find(
                (p: PackageOption) => p.label === selectedPackage
            );
            
            if (selectedPkg && !selectedPkg.custom && selectedPkg.quantity > 0) {
                // Untuk paket tetap, quantity HARUS sesuai
                if (qty !== selectedPkg.quantity) {
                    showError("Error", `Untuk paket "${selectedPackage}", quantity harus tepat ${formatNumber(selectedPkg.quantity)}`);
                    return;
                }
            }
        }
        
        // Validasi min/max
        const effectiveMinQty = getMinQuantityForMinTransaction();
        if (qty < effectiveMinQty) {
            showError("Error", `Minimal order ${formatNumber(effectiveMinQty)} (min. transaksi ${formatPrice(feeSettings.min_transaction_amount)})`);
            return;
        }
        if (qty > selectedService.max) {
            showError("Error", `Maksimal order ${formatNumber(selectedService.max)}`);
            return;
        }

        // Extra check: ensure minimum transaction is met
        if (!meetsMinimumTransaction()) {
            showError("Error", `Total minimum transaksi adalah ${formatPrice(feeSettings.min_transaction_amount)}`);
            return;
        }

        try {
            setOrdering(true);

            const totalPrice = calculateTotal();

            // 1. Get/create guest user untuk user yang tidak login
            let orderUserId = userId;

            if (!orderUserId) {
                // Cek localStorage untuk guest_id yang sudah ada
                let guestId = localStorage.getItem('guest_id');

                if (!guestId) {
                    guestId = `guest_${Date.now()}_${Math.random().toString(36).substring(7)}`;
                    localStorage.setItem('guest_id', guestId);
                }

                // Cek apakah guest user sudah ada
                const { data: existingUser } = await supabase
                    .from('users')
                    .select('id')
                    .eq('phone', guestId)
                    .single();

                if (existingUser) {
                    orderUserId = existingUser.id;
                } else {
                    // Buat guest user baru
                    const { data: newUser, error: userError } = await supabase
                        .from('users')
                        .insert({
                            name: 'Guest User',
                            phone: guestId,
                            password_hash: 'guest',
                            is_admin: false
                        })
                        .select('id')
                        .single();

                    if (userError) throw new Error('Gagal membuat user');
                    orderUserId = newUser.id;
                }
            }

            // 2. Buat order di database dengan status pending
            const { data: order, error: orderError } = await supabase
                .from('orders')
                .insert({
                    user_id: orderUserId,
                    total_amount: totalPrice,
                    status: 'pending',
                    is_guest: !userId
                })
                .select('id')
                .single();

            if (orderError) throw new Error('Gagal membuat order');

            // 3. Simpan detail Social Boost order ke tabel terpisah
            const { error: boostError } = await (supabase as any)
                .from('social_boost_orders')
                .insert({
                    user_id: orderUserId,
                    payment_order_id: order.id,
                    order_id: 0,
                    service_id: selectedService.id,
                    service_name: selectedService.name,
                    category: selectedService.category,
                    target: orderTarget.trim(),
                    quantity: qty,
                    price: totalPrice,
                    status: 'pending_payment',
                    selected_package: selectedPackage || null
                });

            if (boostError) {
                console.error('Error saving boost order:', boostError);
            }

            closeModal();

            // Redirect ke halaman payment
            navigate(`/payment/${order.id}`);

        } catch (err) {
            console.error('Order error:', err);
            showError("Order Gagal", err instanceof Error ? err.message : 'Terjadi kesalahan');
        } finally {
            setOrdering(false);
        }
    };

    // Get target placeholder based on category
    const getTargetPlaceholder = () => {
        if (!selectedService) return 'Username atau link';
        const cat = selectedService.category.toLowerCase();
        if (cat.includes('follower')) return 'Username (tanpa @)';
        if (cat.includes('like') || cat.includes('view') || cat.includes('comment') || cat.includes('share')) return 'Link post/video';
        return 'Username atau link';
    };

    // Check order status
    const checkOrderStatus = async () => {
        if (!statusOrderId.trim()) {
            showError("Error", "Masukkan Order ID");
            return;
        }

        try {
            setCheckingStatus(true);
            setOrderStatus(null);

            const { data, error: fnError } = await supabase.functions.invoke('medanpedia', {
                body: {
                    action: 'status',
                    order_id: parseInt(statusOrderId)
                }
            });

            if (fnError) throw fnError;

            if (!data.status) {
                throw new Error(data.msg || 'Gagal mengambil status');
            }

            setOrderStatus(data.data);
        } catch (err) {
            console.error('Check status error:', err);
            showError("Gagal", err instanceof Error ? err.message : 'Terjadi kesalahan');
        } finally {
            setCheckingStatus(false);
        }
    };

    // Get status badge color
    const getStatusColor = (status: string) => {
        switch (status?.toLowerCase()) {
            case 'completed': return 'bg-emerald-500/10 text-emerald-500';
            case 'in progress':
            case 'processing': return 'bg-blue-500/10 text-blue-500';
            case 'pending': return 'bg-yellow-500/10 text-yellow-500';
            case 'partial': return 'bg-orange-500/10 text-orange-500';
            case 'canceled':
            case 'cancelled':
            case 'error': return 'bg-red-500/10 text-red-500';
            default: return 'bg-muted text-muted-foreground';
        }
    };

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />

            <main className="flex-1">
                {/* Header dengan Best Seller Badge */}
                <section className="py-6 border-b border-border/50">
                    <div className="container mx-auto px-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="relative">
                                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center shadow-lg">
                                        <Zap className="w-6 h-6 text-white" />
                                    </div>
                                    <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center">
                                        <Crown className="w-3 h-3 text-white" />
                                    </div>
                                </div>
                                <div>
                                    <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
                                        Social Boost 
                                        <span className="text-xs bg-gradient-to-r from-amber-500 to-orange-500 text-white px-2 py-0.5 rounded-full">
                                            BEST SELLER
                                        </span>
                                    </h1>
                                    <p className="text-sm text-muted-foreground">Hanya layanan terbaik dengan harga transparan +{feeSettings.fee_percentage}% fee</p>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setShowStatusModal(true)}
                                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-card border border-border/50 text-sm font-medium hover:bg-muted transition-colors"
                                >
                                    <ClipboardList className="w-4 h-4" />
                                    <span className="hidden sm:inline">Cek Status</span>
                                </button>
                                <button
                                    onClick={() => setShowHistoryModal(true)}
                                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-card border border-border/50 text-sm font-medium hover:bg-muted transition-colors"
                                >
                                    <Clock className="w-4 h-4" />
                                    <span className="hidden sm:inline">Riwayat</span>
                                    <span className="bg-blue-500/20 text-blue-500 text-xs px-1.5 rounded">{orderHistory.length}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Platform Tabs */}
                <section className="bg-background border-b border-border/50">
                    <div className="container mx-auto px-4">
                        <div className="flex gap-1 py-2">
                            <button
                                onClick={() => { setActiveTab('instagram'); setSelectedCategory('Semua'); setSortBy('default'); }}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'instagram'
                                    ? 'bg-gradient-to-r from-blue-500 to-violet-500 text-white'
                                    : 'text-muted-foreground hover:bg-muted'
                                    }`}
                            >
                                <Instagram className="w-4 h-4" />
                                Instagram
                            </button>
                            <button
                                onClick={() => { setActiveTab('tiktok'); setSelectedCategory('Semua'); setSortBy('default'); }}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'tiktok'
                                    ? 'bg-gradient-to-r from-neutral-800 to-neutral-900 text-white'
                                    : 'text-muted-foreground hover:bg-muted'
                                    }`}
                            >
                                <Music2 className="w-4 h-4" />
                                TikTok
                            </button>
                        </div>
                    </div>
                </section>

                {/* Info Banner - Fee Transparan */}
                <div className="bg-gradient-to-r from-blue-500/10 to-violet-500/10 border-y border-border/50">
                    <div className="container mx-auto px-4 py-2">
                        <div className="flex items-center justify-center gap-2 text-sm">
                            <TrendingUp className="w-4 h-4 text-blue-500" />
                            <span className="text-muted-foreground">Harga sudah termasuk fee</span>
                            <span className="font-semibold text-blue-500">+{feeSettings.fee_percentage}%</span>
                            <span className="text-muted-foreground">dari harga supplier</span>
                        </div>
                    </div>
                </div>

                {/* Filters Bar */}
                <section className="py-3 bg-muted/30 border-b border-border/50">
                    <div className="container mx-auto px-4">
                        <div className="flex flex-col gap-3">
                            {/* Category Pills - Horizontal Scroll */}
                            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                                {categories.map((category) => {
                                    const shortName = category.replace(/^(Instagram|TikTok)\s*/i, '');
                                    return (
                                        <button
                                            key={category}
                                            onClick={() => setSelectedCategory(category)}
                                            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${selectedCategory === category
                                                ? 'bg-gradient-to-r from-blue-500 to-violet-500 text-white'
                                                : 'bg-card border border-border/50 text-muted-foreground hover:bg-muted'
                                                }`}
                                        >
                                            {category === 'Semua' ? 'Semua' : shortName}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Search & Sort */}
                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Cari layanan best seller..."
                                        className="pl-9 h-9 rounded-lg text-sm"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                </div>
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value as 'default' | 'price_asc' | 'price_desc')}
                                    className="h-9 px-3 rounded-lg border border-border/50 bg-card text-sm appearance-none cursor-pointer min-w-[120px]"
                                >
                                    <option value="default">Default</option>
                                    <option value="price_asc">Termurah</option>
                                    <option value="price_desc">Termahal</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Results Info */}
                <div className="container mx-auto px-4 py-2">
                    <div className="flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">
                            {filteredServices.length} layanan best seller ditemukan
                        </p>
                        <div className="flex items-center gap-1 text-xs">
                            <Star className="w-3 h-3 text-amber-500" />
                            <span className="text-amber-600">Best Seller Only</span>
                        </div>
                    </div>
                </div>

                {/* Services List */}
                <section className="pb-8">
                    <div className="container mx-auto px-4">
                        {loading ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                            </div>
                        ) : error ? (
                            <div className="text-center py-20">
                                <p className="text-red-500 mb-4 text-sm">{error}</p>
                                <Button onClick={fetchServices} variant="outline" size="sm">Coba Lagi</Button>
                            </div>
                        ) : filteredServices.length === 0 ? (
                            <div className="text-center py-20">
                                <Users className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
                                <p className="text-muted-foreground text-sm">Tidak ada layanan best seller ditemukan</p>
                                <Button 
                                    onClick={() => {
                                        setServices(sampleServices);
                                        setError(null);
                                    }} 
                                    variant="outline" 
                                    size="sm"
                                    className="mt-2"
                                >
                                    Gunakan Sample Data
                                </Button>
                            </div>
                        ) : (
                            <>
                                <div className="grid gap-3 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                                    {visibleServices.map((service) => {
                                        const Icon = getCategoryIcon(service.category);
                                        const shortCategory = service.category.replace(/^(Instagram|TikTok)\s*/i, '');
                                        const hasPackages = service.package_options && service.package_options.length > 0;
                                        
                                        return (
                                            <div
                                                key={service.id}
                                                className="bg-card border border-border/50 rounded-lg p-4 hover:border-blue-500/30 transition-all flex flex-col group relative"
                                            >
                                                {/* Best Seller Badge */}
                                                {service.is_best_seller && (
                                                    <div className="absolute -top-2 -right-2">
                                                        <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                                            <Star className="w-3 h-3" />
                                                            BEST
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Header */}
                                                <div className="flex items-start gap-3 mb-3">
                                                    <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-blue-500/20 to-violet-500/20">
                                                        <Icon className="w-4 h-4 text-blue-500" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <h3 className="font-semibold text-sm leading-tight line-clamp-2">{service.name}</h3>
                                                        <p className="text-xs text-muted-foreground mt-0.5">{shortCategory}</p>
                                                    </div>
                                                </div>

                                                {/* Package Info */}
                                                {hasPackages && (
                                                    <div className="mb-3">
                                                        <div className="flex items-center gap-1 mb-1">
                                                            <Package className="w-3 h-3 text-blue-500" />
                                                            <span className="text-xs font-medium">Paket Tersedia:</span>
                                                        </div>
                                                        <div className="flex flex-wrap gap-1">
                                                            {service.package_options
                                                                ?.filter((p: PackageOption) => !p.custom && p.quantity > 0)
                                                                .slice(0, 3)
                                                                .map((pkg: PackageOption, idx: number) => (
                                                                    <span 
                                                                        key={idx} 
                                                                        className={`text-xs px-1.5 py-0.5 rounded ${pkg.is_popular 
                                                                            ? 'bg-blue-500/20 text-blue-500 font-semibold' 
                                                                            : 'bg-muted text-muted-foreground'
                                                                        }`}
                                                                    >
                                                                        {pkg.label}
                                                                    </span>
                                                                ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Min/Max Info */}
                                                <div className="text-xs text-muted-foreground mb-3 flex items-center gap-3">
                                                    <span>Min: <strong className="text-foreground">{formatNumber(service.min)}</strong></span>
                                                    <span>Max: <strong className="text-foreground">{formatNumber(service.max)}</strong></span>
                                                    {service.refill === 1 && (
                                                        <span className="text-emerald-500 font-medium flex items-center gap-0.5">
                                                            <CheckCircle2 className="w-3 h-3" />
                                                            Refill
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Price & Action */}
                                                <div className="flex items-center justify-between mt-auto pt-3 border-t border-border/50">
                                                    <Button
                                                        size="sm"
                                                        onClick={() => handleOrder(service)}
                                                        className="h-8 px-4 rounded-lg bg-gradient-to-r from-blue-500 to-violet-500 hover:from-blue-600 hover:to-violet-600 text-white text-xs"
                                                    >
                                                        Order <ChevronRight className="w-3 h-3 ml-1" />
                                                    </Button>
                                                </div>

                                                {/* Description */}
                                                {service.description && stripHtml(service.description) && (
                                                    <p className="text-[11px] text-muted-foreground/80 mt-3 pt-2 border-t border-border/20 line-clamp-2 italic">
                                                        {stripHtml(service.description)}
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Infinite Scroll Trigger */}
                                <div ref={loadMoreRef} className="flex justify-center py-6 min-h-[60px]">
                                    {hasMore ? (
                                        loadingMore ? (
                                            <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                                        ) : (
                                            <p className="text-xs text-muted-foreground">Scroll untuk muat lebih banyak...</p>
                                        )
                                    ) : visibleServices.length > 0 ? (
                                        <p className="text-xs text-muted-foreground">
                                            Menampilkan semua {filteredServices.length} layanan best seller
                                        </p>
                                    ) : null}
                                </div>
                            </>
                        )}
                    </div>
                </section>
            </main>

            <Footer />

            {/* Order Modal dengan Paket */}
            {selectedService && (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
                {/* Backdrop */}
                <div className="absolute inset-0 bg-black/60" onClick={closeModal} />

                {/* Modal */}
                <div className="relative w-full max-w-md bg-card rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
                {/* Close Button */}
                <button
                    onClick={closeModal}
                    className="absolute top-4 right-4 w-8 h-8 rounded-full bg-muted/50 flex items-center justify-center hover:bg-muted transition-colors"
                >
                    <X className="w-4 h-4" />
                </button>

                {/* Header */}
                <div className="mb-6">
                    <div className="flex items-center gap-2 mb-1">
                    <h2 className="text-lg font-bold">Order Layanan</h2>
                    {selectedService.is_best_seller && (
                        <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs px-2 py-0.5 rounded-full">
                        BEST SELLER
                        </span>
                    )}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2">{selectedService.name}</p>
                </div>

                {/* 🔥 SERVICE INFO - SIMPLIFIED */}
                <div className="bg-gradient-to-br from-blue-500/5 to-violet-500/5 rounded-xl p-4 mb-4 border border-blue-500/10">
                    <div className="flex justify-between text-sm mb-2">
                    <span className="text-muted-foreground">Delivery Time</span>
                    <span className="font-medium">1x24 Jam</span>
                    </div>
                    <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Refill</span>
                    <span className="font-medium">{selectedService.refill === 1 ? '✅ Tersedia' : '❌ Tidak Tersedia'}</span>
                    </div>
                </div>

                {/* Form */}
                <div className="space-y-4">
                    {/* 🔥 PAKET OPTIONS - SIMPLIFIED */}
                    {selectedService.package_options && selectedService.package_options.length > 0 && (
                    <div>
                        <label className="text-sm font-medium mb-2 block flex items-center gap-1">
                        <Package className="w-4 h-4" />
                        Pilih Paket
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                        {selectedService.package_options.map((pkg: PackageOption, index: number) => (
                            <button
                            key={index}
                            type="button"
                            onClick={() => {
                                setSelectedPackage(pkg.label);
                                if (!pkg.custom && pkg.quantity > 0) {
                                setOrderQuantity(String(pkg.quantity));
                                } else {
                                // Untuk custom, reset ke min
                                setOrderQuantity(String(selectedService.min));
                                }
                            }}
                            className={`p-3 rounded-xl border text-sm text-center transition-all flex flex-col items-center justify-center ${
                                selectedPackage === pkg.label
                                ? 'border-blue-500 bg-gradient-to-br from-blue-50 to-blue-100 text-blue-600 dark:from-blue-500/20 dark:to-blue-600/20'
                                : 'border-border hover:border-blue-300 hover:bg-blue-50/50'
                            } ${pkg.is_popular ? 'relative' : ''}`}
                            >
                            {pkg.is_popular && (
                                <div className="absolute -top-2 right-2">
                                <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                                    POPULAR
                                </span>
                                </div>
                            )}
                            <div className="font-semibold">{pkg.label}</div>
                            {!pkg.custom && pkg.quantity > 0 && (
                                <>
                                <div className="text-xs text-muted-foreground mt-1">
                                    {formatNumber(pkg.quantity)} unit
                                </div>
                                </>
                            )}
                            {pkg.custom && (
                                <div className="text-xs text-amber-500 mt-1">
                                Custom quantity
                                </div>
                            )}
                            </button>
                        ))}
                        </div>
                        {selectedPackage?.includes('Custom') && (
                        <p className="text-xs text-amber-500 mt-2 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            Isi quantity di bawah (min. {selectedService.min})
                        </p>
                        )}
                    </div>
                    )}

                    {/* Target */}
                    <div>
                    <label className="text-sm font-medium mb-2 block">Target</label>
                    <Input
                        placeholder={getTargetPlaceholder()}
                        value={orderTarget}
                        onChange={(e) => setOrderTarget(e.target.value)}
                        className="h-11 rounded-xl focus:ring-blue-500/50"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                        {activeTab === 'instagram' ? 'Contoh: username atau https://instagram.com/p/xxx' : 'Contoh: username atau https://tiktok.com/@user/video/xxx'}
                    </p>
                    </div>

                    {/* Quantity */}
                    <div>
                    <label className="text-sm font-medium mb-2 block">Jumlah</label>
                    <Input
                        type="number"
                        placeholder={`Min ${formatNumber(getMinQuantityForMinTransaction())}`}
                        value={orderQuantity}
                        onChange={(e) => {
                        const val = e.target.value;
                        if (val === '' || /^\d*$/.test(val)) {
                            setOrderQuantity(val);
                            
                            // Auto-select custom package jika quantity diubah manual
                            if (selectedService.package_options) {
                            const isFixedPackage = selectedService.package_options.some(
                                (p: PackageOption) => !p.custom && p.quantity > 0 && p.quantity === parseInt(val)
                            );
                            if (!isFixedPackage && selectedPackage && !selectedPackage.includes('Custom')) {
                                const customPkg = selectedService.package_options.find(
                                (p: PackageOption) => p.custom
                                );
                                if (customPkg) {
                                setSelectedPackage(customPkg.label);
                                }
                            }
                            }
                        }
                        }}
                        min={getMinQuantityForMinTransaction()}
                        max={selectedService.max}
                        className="h-11 rounded-xl focus:ring-blue-500/50"
                        disabled={selectedPackage && !selectedPackage.includes('Custom') && 
                                selectedService.package_options?.some((p: PackageOption) => 
                                    p.label === selectedPackage && !p.custom && p.quantity > 0
                                )}
                    />
                    {!meetsMinimumTransaction() && parseInt(orderQuantity) > 0 && (
                        <p className="text-xs text-amber-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        Min. transaksi {formatPrice(feeSettings.min_transaction_amount)}. Tambah quantity.
                        </p>
                    )}
                    </div>

                    {/* 🔥 TOTAL PRICE BREAKDOWN - SIMPLIFIED */}
                    <div className="bg-gradient-to-br from-blue-500/5 to-violet-500/5 rounded-xl p-4 border border-blue-500/10">
                    <div className="space-y-3">
                        {/* 🔥 1. JUMLAH LIKE */}
                        <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Jumlah Like</span>
                        <span className="font-bold text-lg">{formatNumber(parseInt(orderQuantity) || 0)}</span>
                        </div>
                        
{/* 🔥 2. RP/UNIT - PERBAIKAN */}
<div className="flex justify-between items-center text-sm">
  <span className="text-muted-foreground">
    Rp/1000 {selectedService?.category.includes('Followers') ? 'Followers' : 
             selectedService?.category.includes('Likes') ? 'Likes' : 
             selectedService?.category.includes('Views') ? 'Views' : 'unit'}
  </span>
  <div className="text-right">
    <span className="font-bold text-blue-500">
      {(() => {
        if (!selectedService || !orderQuantity) return 'Rp 0';
        
        let pricePerUnit = selectedService.price;
        
        if (selectedPackage && selectedService.package_options) {
          const selectedPkg = selectedService.package_options.find(
            (p: PackageOption) => p.label === selectedPackage
          );
          if (selectedPkg?.pricePerUnit) {
            pricePerUnit = selectedPkg.pricePerUnit;
          }
        }
        
        return `Rp ${pricePerUnit.toLocaleString('id-ID')}`;
      })()}
    </span>
    <p className="text-xs text-muted-foreground">
      per 1000 {selectedService?.category.includes('Followers') ? 'followers' : 
                selectedService?.category.includes('Likes') ? 'likes' : 
                selectedService?.category.includes('Views') ? 'views' : 'units'}
    </p>
  </div>
</div>
                        
                        {/* 🔥 3. TOTAL HARGA */}
                        <div className="border-t border-blue-500/10 pt-3">
                        <div className="flex justify-between items-center">
                            <div>
                            <span className="text-sm font-medium">Total Harga</span>
                            <p className="text-xs text-muted-foreground">Termasuk semua biaya</p>
                            </div>
                            <span className="text-xl font-bold text-blue-500">{formatPrice(calculateTotal())}</span>
                        </div>
                        
                        {calculateTotal() < feeSettings.min_transaction_amount && (
                            <p className="text-xs text-amber-500 mt-2 text-right">
                            Min. transaksi {formatPrice(feeSettings.min_transaction_amount)}
                            </p>
                        )}
                        </div>
                    </div>
                    </div>

                    {/* Delivery Info */}
                    <div className="text-center text-xs text-muted-foreground">
                    <p>🚀 Delivery dalam 1x24 jam</p>
                    <p>💰 Harga sudah final, tidak ada biaya tambahan</p>
                    </div>

                    {/* Submit Button */}
                    <Button
                    onClick={submitOrder}
                    disabled={ordering || !orderTarget.trim() || !orderQuantity}
                    className="w-full h-12 rounded-xl text-base font-semibold bg-gradient-to-r from-blue-500 to-violet-500 hover:from-blue-600 hover:to-violet-600 text-white shadow-lg"
                    >
                    {ordering ? (
                        <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Memproses...
                        </>
                    ) : (
                        <>
                        <CheckCircle2 className="w-5 h-5 mr-2" />
                        Order Sekarang - {formatPrice(calculateTotal())}
                        </>
                    )}
                    </Button>
                </div>
                </div>
            </div>
            )}

            {/* Check Status Modal */}
            {showStatusModal && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
                    <div className="absolute inset-0 bg-black/60" onClick={() => { setShowStatusModal(false); setOrderStatus(null); setStatusOrderId(''); }} />

                    <div className="relative w-full max-w-md bg-card rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
                        <button
                            onClick={() => { setShowStatusModal(false); setOrderStatus(null); setStatusOrderId(''); }}
                            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-muted/50 flex items-center justify-center"
                        >
                            <X className="w-4 h-4" />
                        </button>

                        <div className="mb-6">
                            <h2 className="text-lg font-bold mb-1">Cek Status Pesanan</h2>
                            <p className="text-sm text-muted-foreground">Masukkan Order ID untuk melihat status</p>
                        </div>

                        {/* Input Order ID */}
                        <div className="flex gap-2 mb-4">
                            <Input
                                type="number"
                                placeholder="Order ID (contoh: 1107)"
                                value={statusOrderId}
                                onChange={(e) => setStatusOrderId(e.target.value)}
                                className="h-11 rounded-xl flex-1"
                            />
                            <Button
                                onClick={checkOrderStatus}
                                disabled={checkingStatus || !statusOrderId.trim()}
                                className="h-11 px-4 rounded-xl"
                            >
                                {checkingStatus ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                            </Button>
                        </div>

                        {/* Order Status Result */}
                        {orderStatus && (
                            <div className="bg-muted/30 rounded-xl p-4 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-muted-foreground">Order ID</span>
                                    <span className="font-bold">#{orderStatus.id}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-muted-foreground">Status</span>
                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(orderStatus.status)}`}>
                                        {orderStatus.status}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-muted-foreground">Target</span>
                                    <span className="font-medium text-sm truncate max-w-[180px]">{orderStatus.target}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-muted-foreground">Quantity</span>
                                    <span className="font-medium">{formatNumber(orderStatus.quantity)}</span>
                                </div>
                                {orderStatus.start_count !== undefined && (
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm text-muted-foreground">Start Count</span>
                                        <span className="font-medium">{formatNumber(orderStatus.start_count)}</span>
                                    </div>
                                )}
                                {orderStatus.remains !== undefined && (
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm text-muted-foreground">Remains</span>
                                        <span className="font-medium">{formatNumber(orderStatus.remains)}</span>
                                    </div>
                                )}

                                {/* Refresh Button */}
                                <Button
                                    variant="outline"
                                    onClick={checkOrderStatus}
                                    disabled={checkingStatus}
                                    className="w-full mt-2 rounded-xl"
                                >
                                    <RefreshCw className={`w-4 h-4 mr-2 ${checkingStatus ? 'animate-spin' : ''}`} />
                                    Refresh Status
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Order History Modal */}
            {showHistoryModal && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
                    <div className="absolute inset-0 bg-black/60" onClick={() => setShowHistoryModal(false)} />

                    <div className="relative w-full max-w-md bg-card rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
                        <button
                            onClick={() => setShowHistoryModal(false)}
                            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-muted/50 flex items-center justify-center"
                        >
                            <X className="w-4 h-4" />
                        </button>

                        <div className="mb-6">
                            <h2 className="text-lg font-bold mb-1">Riwayat Pesanan</h2>
                            <p className="text-sm text-muted-foreground">{orderHistory.length} pesanan tersimpan</p>
                        </div>

                        {orderHistory.length === 0 ? (
                            <div className="text-center py-8">
                                <ClipboardList className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                                <p className="text-muted-foreground">Belum ada pesanan</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {orderHistory.map((order, index) => {
                                    const getBoostStatusColor = (status: string) => {
                                        switch (status?.toLowerCase()) {
                                            case 'completed': return 'bg-emerald-500/10 text-emerald-500';
                                            case 'processing': return 'bg-blue-500/10 text-blue-500';
                                            case 'pending_payment': return 'bg-amber-500/10 text-amber-500';
                                            case 'failed': return 'bg-red-500/10 text-red-500';
                                            default: return 'bg-muted text-muted-foreground';
                                        }
                                    };

                                    const getStatusLabel = (status: string) => {
                                        switch (status?.toLowerCase()) {
                                            case 'completed': return 'Selesai';
                                            case 'processing': return 'Diproses';
                                            case 'pending_payment': return 'Belum Bayar';
                                            case 'failed': return 'Gagal';
                                            default: return status || 'Unknown';
                                        }
                                    };

                                    return (
                                        <div key={index} className="bg-muted/30 rounded-xl p-3">
                                            <div className="flex items-start justify-between gap-2 mb-2">
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-semibold text-sm truncate">{order.service_name}</p>
                                                    <p className="text-xs text-muted-foreground truncate">{order.target}</p>
                                                </div>
                                                <span className={`px-2 py-0.5 rounded-md text-xs font-medium flex-shrink-0 ${getBoostStatusColor(order.status)}`}>
                                                    {getStatusLabel(order.status)}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-xs mb-2">
                                                <span className="text-muted-foreground">
                                                    {formatNumber(order.quantity)} • {formatPrice(order.price)}
                                                </span>
                                                <span className="text-muted-foreground">
                                                    {new Date(order.created_at).toLocaleDateString('id-ID')}
                                                </span>
                                            </div>
                                            
                                            {/* Show Order ID if available */}
                                            {order.order_id > 0 && (
                                                <div className="flex items-center gap-2 mb-2 text-xs">
                                                    <span className="text-muted-foreground">Order ID:</span>
                                                    <span className="font-mono font-bold text-primary">#{order.order_id}</span>
                                                </div>
                                            )}
                                            
                                            <div className="flex gap-2">
                                                {order.order_id > 0 && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => {
                                                            setStatusOrderId(String(order.order_id));
                                                            setShowHistoryModal(false);
                                                            setShowStatusModal(true);
                                                        }}
                                                        className="flex-1 h-8 text-xs"
                                                    >
                                                        <Search className="w-3 h-3 mr-1" />
                                                        Cek Status
                                                    </Button>
                                                )}
                                                {order.payment_order_id && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => {
                                                            setShowHistoryModal(false);
                                                            navigate(`/order/${order.payment_order_id}`);
                                                        }}
                                                        className="flex-1 h-8 text-xs"
                                                    >
                                                        <ChevronRight className="w-3 h-3 mr-1" />
                                                        Lihat Detail
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default SocialBoost;