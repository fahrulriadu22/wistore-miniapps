import { Link } from "react-router-dom";
import { Send } from "lucide-react";

export function Footer() {
    const currentYear = new Date().getFullYear();

    return (
        <footer className="bg-card/50 border-t border-border/50 mt-auto">
            <div className="container mx-auto px-4 py-8 sm:py-12">
                {/* Main Footer Content */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-8">
                    {/* Brand Section */}
                    <div className="sm:col-span-2 lg:col-span-1">
                        <Link to="/" className="flex items-center gap-2 mb-4">
                            <img src="/logo.jpeg" alt="Wi Store" className="w-10 h-10 rounded-xl" />
                            <span className="text-xl font-bold bg-gradient-to-br from-white via-white/90 to-white/50 bg-clip-text text-transparent">Wi Store</span>
                        </Link>
                        <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                            Toko akun premium terpercaya dengan harga terbaik. Proses cepat, aman, dan bergaransi.
                        </p>
                    </div>

                    {/* Quick Links */}
                    <div>
                        <h4 className="font-semibold mb-4 text-sm uppercase tracking-wider text-foreground/80">Menu</h4>
                        <ul className="space-y-2.5">
                            <li>
                                <Link to="/" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                    Beranda
                                </Link>
                            </li>
                            <li>
                                <Link to="/orders" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                    Riwayat Pesanan
                                </Link>
                            </li>
                            <li>
                                <Link to="/cart" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                    Keranjang
                                </Link>
                            </li>
                            <li>
                                <Link to="/faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                    FAQ
                                </Link>
                            </li>
                        </ul>
                    </div>

                    {/* Info */}
                    <div>
                        <h4 className="font-semibold mb-4 text-sm uppercase tracking-wider text-foreground/80">Informasi</h4>
                        <ul className="space-y-2.5">
                            <li>
                                <Link to="/faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                    Cara Pembayaran
                                </Link>
                            </li>
                            <li>
                                <Link to="/faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                    Garansi Produk
                                </Link>
                            </li>
                            <li>
                                <Link to="/faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                    Syarat & Ketentuan
                                </Link>
                            </li>
                        </ul>
                    </div>

                    {/* Contact */}
                    <div>
                        <h4 className="font-semibold mb-4 text-sm uppercase tracking-wider text-foreground/80">Hubungi Kami</h4>
                        <div className="space-y-3">
                            <a
                                href="https://t.me/wii_store"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-[#229ED9] transition-colors"
                            >
                                <Send className="w-4 h-4" />
                                <span>@wii_store</span>
                            </a>
                            <a
                                href="https://t.me/wimedia_"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-[#229ED9] transition-colors"
                            >
                                <Send className="w-4 h-4" />
                                <span>@wimedia_</span>
                            </a>
                        </div>
                    </div>
                </div>

                {/* Divider */}
                <div className="h-px bg-border/50 mb-6" />

                {/* Bottom Bar */}
                <div className="text-center text-xs text-muted-foreground">
                    <p>&copy; {currentYear} Wi Store. All rights reserved.</p>
                </div>
            </div>
        </footer>
    );
}
