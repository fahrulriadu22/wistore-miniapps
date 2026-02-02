import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { ShoppingCart, User, LogOut, Settings, Menu, X, Home, History, HelpCircle, Instagram, Music2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getCurrentUser, logout, isAdmin } from "@/lib/auth";
import { getCartCount } from "@/lib/cart";
import { useAlertPopup } from "@/hooks/useAlertPopup";
import NotificationBell from "@/components/NotificationBell";

export function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showSuccess } = useAlertPopup();
  const [user, setUser] = useState(() => getCurrentUser());
  const [cartCount, setCartCount] = useState(() => getCartCount());
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleCartUpdate = () => setCartCount(getCartCount());
    window.addEventListener('cart-updated', handleCartUpdate);

    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('cart-updated', handleCartUpdate);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  // Close menu when clicking outside
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  const handleLogout = useCallback(() => {
    logout();
    setUser(null);
    setIsMobileMenuOpen(false);
    showSuccess("Berhasil Keluar", "Sampai jumpa!");
    navigate('/');
  }, [navigate, showSuccess]);

  const closeMenu = useCallback(() => setIsMobileMenuOpen(false), []);
  const toggleMenu = useCallback(() => setIsMobileMenuOpen(prev => !prev), []);

  const userIsAdmin = user?.is_admin === true;

  const navLinks = [
    { to: "/", label: "Beranda", icon: Home },
    { 
      to: "/social-boost", 
      label: "Social Boost", 
      icon: () => (
        <div className="flex items-center gap-1">
          <Instagram className="w-3.5 h-3.5 text-pink-500" />
          <Music2 className="w-3.5 h-3.5 text-black" />
        </div>
      ),
      isHighlighted: true
    },
    { to: "/orders", label: "Riwayat", icon: History },
    { to: "/faq", label: "FAQ", icon: HelpCircle },
  ];

  return (
    <>
      <nav className={`sticky top-0 z-50 transition-all duration-300 ${scrolled
        ? 'bg-background/60 backdrop-blur-md border-b border-white/5 shadow-sm'
        : 'bg-transparent backdrop-blur-[2px]'
        }`}>
        <div className="container mx-auto px-3 sm:px-4">
          <div className="flex items-center justify-between h-14 sm:h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2" onClick={closeMenu}>
              <img src="/logo.jpeg" alt="Wi Store" className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg" />
              <span className="text-lg sm:text-xl font-bold bg-gradient-to-br from-white via-white/90 to-white/50 bg-clip-text text-transparent">Wi Store</span>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const isActive = location.pathname === link.to;
                
                return (
                  <Button
                    key={link.to}
                    variant={isActive ? "secondary" : link.isHighlighted ? "default" : "ghost"}
                    size="sm"
                    asChild
                    className={link.isHighlighted ? 
                      "bg-gradient-to-r from-blue-500/10 to-violet-500/10 hover:from-blue-500/20 hover:to-violet-500/20 border border-blue-500/20" : 
                      ""
                    }
                  >
                    <Link to={link.to} className="gap-2">
                      {typeof Icon === 'function' ? <Icon /> : <Icon className="w-4 h-4" />}
                      {link.label}
                      {link.isHighlighted && (
                        <span className="ml-1 text-xs bg-gradient-to-r from-blue-500 to-violet-500 text-white px-1.5 py-0.5 rounded-full">
                          NEW
                        </span>
                      )}
                    </Link>
                  </Button>
                );
              })}

              {userIsAdmin && (
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/admin" className="gap-2 text-primary">
                    <Settings className="w-4 h-4" />
                    Admin
                  </Link>
                </Button>
              )}

              {/* Cart Button */}
              <Button variant="ghost" size="sm" asChild className="relative"> 
                <Link to="/cart">
                  <ShoppingCart className="w-5 h-5" />
                  {cartCount > 0 && (
                    <Badge className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                      {cartCount > 9 ? '9+' : cartCount}
                    </Badge>
                  )}
                </Link>
              </Button> <NotificationBell />

              <div className="w-px h-6 bg-border mx-2" />

              {user ? (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground max-w-[120px] truncate">{user.name}</span>
                  <Button variant="ghost" size="sm" onClick={handleLogout} className="text-destructive">
                    <LogOut className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <Button size="sm" asChild>
                  <Link to="/auth" className="gap-2">
                    <User className="w-4 h-4" />
                    Masuk
                  </Link>
                </Button>
              )}
            </div>

            {/* Mobile Right Side */}
            <div className="md:hidden flex items-center gap-1">
              <Button variant="ghost" size="icon" asChild className="relative h-9 w-9 hover:bg-transparent active:bg-transparent hover:text-primary transition-colors">
                <Link to="/cart">
                  <ShoppingCart className="w-5 h-5" />
                  {cartCount > 0 && (
                    <Badge className="absolute -top-0.5 -right-0.5 h-4 w-4 p-0 flex items-center justify-center text-[10px]">
                      {cartCount > 9 ? '9+' : cartCount}
                    </Badge>
                  )}
                </Link>
              </Button>
              <Button variant="ghost" size="icon" onClick={toggleMenu} className="h-9 w-9 text-foreground hover:bg-transparent transition-transform duration-300 active:scale-90">
                <div className={`transition-all duration-300 ${isMobileMenuOpen ? 'rotate-90 opacity-0 absolute' : 'rotate-0 opacity-100'}`}>
                  <Menu className="w-6 h-6" />
                </div>
                <div className={`transition-all duration-300 ${isMobileMenuOpen ? 'rotate-0 opacity-100' : '-rotate-90 opacity-0 absolute'}`}>
                  <X className="w-6 h-6" />
                </div>
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={closeMenu}
          style={{ top: '56px' }}
        />
      )}

      {/* Mobile Menu Panel */}
      <div
        className={`fixed top-[60px] left-0 right-0 z-50 md:hidden transition-all duration-300 ease-out ${isMobileMenuOpen ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'
          }`}
      >
        <div className="mx-4 mt-2 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
          <div className="p-2 space-y-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = location.pathname === link.to;
              
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={closeMenu}
                  className={`flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all ${isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20 font-semibold'
                    : link.isHighlighted
                    ? 'bg-gradient-to-r from-blue-500/10 to-violet-500/10 hover:from-blue-500/20 hover:to-violet-500/20 border border-blue-500/20'
                    : 'text-foreground/80 hover:bg-muted hover:text-foreground'
                    }`}
                >
                  {typeof Icon === 'function' ? (
                    <Icon />
                  ) : (
                    <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-muted-foreground'}`} />
                  )}
                  <span>{link.label}</span>
                  {link.isHighlighted && (
                    <span className="ml-auto text-xs bg-gradient-to-r from-blue-500 to-violet-500 text-white px-1.5 py-0.5 rounded-full">
                      NEW
                    </span>
                  )}
                </Link>
              );
            })}

            {userIsAdmin && (
              <Link to="/admin" onClick={closeMenu} className="flex items-center gap-3 px-4 py-3.5 rounded-xl hover:bg-muted text-primary font-medium">
                <Settings className="w-5 h-5" />
                <span>Admin Panel</span>
              </Link>
            )}

            <div className="h-px bg-border/50 my-2 mx-2" />

            {user ? (
              <>
                <div className="px-4 py-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Akun</p>
                  <p className="text-sm font-medium text-foreground mt-0.5">{user.name}</p>
                </div>
                <button onClick={handleLogout} className="flex items-center gap-3 px-4 py-3.5 rounded-xl w-full text-left hover:bg-red-50 text-red-500 transition-colors">
                  <LogOut className="w-5 h-5" />
                  <span className="font-medium">Keluar</span>
                </button>
              </>
            ) : (
              <Link to="/auth" onClick={closeMenu} className="flex items-center justify-center gap-2 px-4 py-3.5 mt-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-white font-semibold shadow-lg shadow-blue-500/25 active:scale-[0.98] transition-all">
                <User className="w-5 h-5" />
                Masuk / Daftar
              </Link>
            )}
          </div>
        </div>
      </div>
    </>
  );
}