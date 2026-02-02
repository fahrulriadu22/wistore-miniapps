import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AlertProvider } from "@/hooks/useAlertPopup";
import { AnimatePresence, motion } from "framer-motion";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Cart from "./pages/Cart";
import Payment from "./pages/Payment";
import Orders from "./pages/Orders";
import OrderDetail from "./pages/OrderDetail";
import Admin from "./pages/Admin";
import AdminProducts from "./pages/AdminProducts";
import AdminPaymentSettings from "./pages/AdminPaymentSettings";
import AdminEmailPreview from "./pages/AdminEmailPreview";
import AdminSocialBoostFee from "./pages/AdminSocialBoostFee";
import FAQ from "./pages/FAQ";
import SocialBoost from "./pages/SocialBoost";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const pageVariants = {
    initial: { opacity: 0, y: 15 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.25, ease: [0.25, 0.1, 0.25, 1] as const } },
    exit: { opacity: 0, transition: { duration: 0.15 } },
};

function AnimatedRoutes() {
    const location = useLocation();

    return (
        <AnimatePresence mode="wait">
            <motion.div
                key={location.pathname}
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
            >
                <Routes location={location}>
                    <Route path="/" element={<Index />} />
                    <Route path="/auth" element={<Auth />} />
                    <Route path="/cart" element={<Cart />} />
                    <Route path="/payment/:orderId" element={<Payment />} />
                    <Route path="/orders" element={<Orders />} />
                    <Route path="/order/:orderId" element={<OrderDetail />} />
                    <Route path="/admin" element={<Admin />} />
                    <Route path="/admin/products" element={<AdminProducts />} />
                    <Route path="/admin/payment" element={<AdminPaymentSettings />} />
                    <Route path="/admin/email-preview" element={<AdminEmailPreview />} />
                    <Route path="/admin/social-boost-fee" element={<AdminSocialBoostFee />} />
                    <Route path="/faq" element={<FAQ />} />
                    <Route path="/social-boost" element={<SocialBoost />} />
                    <Route path="*" element={<NotFound />} />
                </Routes>
            </motion.div>
        </AnimatePresence>
    );
}

// Global Gradient Background (Only on Home)
function GlobalBackground() {
    const location = useLocation();

    if (location.pathname !== '/') return null;

    return (
        <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 0 }}>
            {/* Background base */}
            <div className="absolute inset-0 bg-background/80" />

            {/* Blue gradient blobs */}
            <div
                className="absolute inset-0 opacity-40"
                style={{
                    background: `
                        radial-gradient(circle at 15% 15%, rgba(59, 130, 246, 0.4) 0%, transparent 50%),
                        radial-gradient(circle at 85% 30%, rgba(96, 165, 250, 0.3) 0%, transparent 50%),
                        radial-gradient(circle at 50% 80%, rgba(37, 99, 235, 0.3) 0%, transparent 50%)
                    `,
                    filter: 'blur(60px)',
                    transform: 'translate3d(0,0,0)',
                }}
            />
        </div>
    );
}

import { useKeepAlive, useKeepAliveSettings } from '@/hooks/useKeepAlive';

// Keep Alive Component - jaga database tetap aktif
const KeepAliveProvider = () => {
    const { getInterval } = useKeepAliveSettings();
    useKeepAlive(getInterval());
    return null;
};

const AppContent = () => {
    return (
        <>
            <GlobalBackground />
            <KeepAliveProvider />

            {/* Main Content Wrapper */}
            <div className="relative z-10">
                <Toaster />
                <Sonner />
                <AnimatedRoutes />
            </div>
        </>
    );
};

const App = () => (
    <QueryClientProvider client={queryClient}>
        <TooltipProvider>
            <AlertProvider>
                <BrowserRouter>
                    <AppContent />
                </BrowserRouter>
            </AlertProvider>
        </TooltipProvider>
    </QueryClientProvider>
);

export default App;
