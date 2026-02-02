import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, RefreshCw, Mail, Monitor, Smartphone, Tablet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";
import { isAdmin } from "@/lib/auth";
import { motion } from "framer-motion";

const AdminEmailPreview = () => {
  const navigate = useNavigate();
  const [htmlContent, setHtmlContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  useEffect(() => {
    if (!isAdmin()) {
      navigate("/");
      return;
    }
    generateLocalPreview();
  }, []);

  const generateLocalPreview = async () => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 500));

    const orderId = "PREVIEW-LOCAL-123";
    const totalAmount = 75000;
    const items = [
      { productName: "Netflix Premium 1 Bulan (4K UHD)", content: "email: user@test.com\npass: 123456\nprofile: 1", price: 35000, keterangan: "Garansi 30 hari. Dilarang ganti password." },
      { productName: "Spotify Individual 1 Bulan", content: "Link: https://spotify.com/invite/xxxx", price: 20000 },
      { productName: "Youtube Premium 4 Bulan", content: "email: user@gmail.com\npass: ytb123", price: 20000 }
    ];

    const formatPrice = (price: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
    const currentDate = new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

    const itemsHtml = items.map((item) => `
      <tr>
        <td style="padding: 0 0 20px 0;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="background: #ffffff; border-radius: 12px; border: 1px solid #e5e7eb; overflow: hidden;">
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 16px 20px; border-bottom: 1px solid #f3f4f6;">
                      <table style="width: 100%; border-collapse: collapse;">
                        <tr>
                          <td style="font-size: 16px; font-weight: 600; color: #111827;">${item.productName}</td>
                          <td style="text-align: right; font-size: 15px; font-weight: 600; color: #4f46e5;">${formatPrice(item.price)}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 16px 20px; background: #fafafa;">
                      <table style="width: 100%; border-collapse: collapse;">
                        <tr>
                          <td style="font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px; padding-bottom: 10px;">Detail Akun</td>
                        </tr>
                        <tr>
                          <td style="background: #111827; border-radius: 8px; padding: 14px 16px;">
                            <pre style="margin: 0; font-family: 'SF Mono', 'Monaco', 'Consolas', monospace; font-size: 13px; color: #e5e7eb; white-space: pre-wrap; word-break: break-all; line-height: 1.6;">${item.content}</pre>
                          </td>
                        </tr>
                        ${item.keterangan ? `
                        <tr>
                          <td style="padding-top: 12px;">
                            <table style="width: 100%; border-collapse: collapse;">
                              <tr>
                                <td style="font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px; padding-bottom: 8px;">Keterangan</td>
                              </tr>
                              <tr>
                                <td style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px 14px;">
                                  <p style="margin: 0; font-size: 13px; color: #166534; line-height: 1.6; white-space: pre-wrap;">${item.keterangan}</p>
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                        ` : ''}
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    `).join('');

    const fullHtml = `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Invoice Wi Store</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #334155;">
  <div style="background-color: #f1f5f9; padding: 40px 0; min-height: 100%;">
    <table role="presentation" style="width: 100%; border-collapse: collapse;">
      <tr>
        <td align="center">
          <table role="presentation" style="width: 100%; max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
            <tr>
              <td style="background: linear-gradient(180deg, #dbeafe 0%, #eff6ff 50%, #ffffff 100%); padding: 40px; text-align: center; border-bottom: 1px solid #f1f5f9;">
                <img src="https://api.deline.web.id/wHJbzNRP2m.png" alt="Wi Store Logo" style="width: 80px; height: auto; margin-bottom: 24px; display: inline-block;">
                <h1 style="margin: 0; font-size: 26px; font-weight: 800; color: #1e40af; letter-spacing: -0.5px;">PEMBAYARAN BERHASIL</h1>
                <p style="margin: 10px 0 0 0; font-size: 16px; color: #64748b; font-weight: 500;">Terima kasih telah berbelanja di Wi Store</p>
              </td>
            </tr>
            <tr>
              <td style="padding: 30px 40px;">
                <table role="presentation" style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding-bottom: 20px; border-bottom: 2px dashed #e2e8f0;">
                      <table role="presentation" style="width: 100%; border-collapse: collapse;">
                        <tr>
                          <td valign="top" style="width: 50%; padding-bottom: 15px;">
                            <p style="margin: 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #94a3b8; letter-spacing: 1px;">Order ID</p>
                            <p style="margin: 4px 0 0 0; font-size: 15px; font-weight: 600; color: #0f172a; font-family: monospace;">#${orderId}</p>
                          </td>
                          <td valign="top" style="width: 50%; padding-bottom: 15px;">
                             <div style="text-align: right;">
                              <p style="margin: 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #94a3b8; letter-spacing: 1px;">Tanggal</p>
                              <p style="margin: 4px 0 0 0; font-size: 15px; font-weight: 600; color: #0f172a;">${currentDate}</p>
                             </div>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding: 0 40px;">
                <p style="margin: 0 0 15px 0; font-size: 14px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.5px;">Detail Item</p>
                <table role="presentation" style="width: 100%; border-collapse: collapse;">
                   ${itemsHtml}
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding: 20px 40px 40px 40px;">
                <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f8fafc; border-radius: 12px;">
                  <tr>
                    <td style="padding: 20px;">
                      <table role="presentation" style="width: 100%; border-collapse: collapse;">
                        <tr>
                          <td style="font-size: 16px; font-weight: 600; color: #475569;">Total Biaya</td>
                          <td style="text-align: right; font-size: 22px; font-weight: 800; color: #2563eb;">${formatPrice(totalAmount)}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding: 0 40px 40px 40px;">
                <table role="presentation" style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="background-color: #eff6ff; border-left: 4px solid #3b82f6; padding: 15px; border-radius: 4px;">
                      <p style="margin: 0; font-size: 13px; color: #1e40af; line-height: 1.6;">
                        <strong>Penting:</strong> Simpan email ini sebagai bukti transaksi yang sah.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="background: linear-gradient(180deg, #ffffff 0%, #eff6ff 100%); padding: 40px; text-align: center; border-top: 1px solid #f1f5f9;">
                <p style="margin: 0 0 24px 0; font-size: 15px; font-weight: 500; color: #64748b;">Butuh bantuan dengan pesanan Anda?</p>
                <a href="https://wa.me/6283861518933" style="display: inline-block; background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 50px; font-size: 14px; font-weight: 700;">Chat WhatsApp Support</a>
                <div style="margin-top: 40px;">
                    <p style="margin: 0; font-size: 16px; font-weight: 800; color: #cbd5e1; letter-spacing: -0.5px;">WI STORE</p>
                    <p style="margin: 8px 0 0 0; font-size: 12px; color: #94a3b8;">&copy; ${new Date().getFullYear()} Wi Store. All rights reserved.</p>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>
    `;
    setHtmlContent(fullHtml);
    setLoading(false);
  };

  const viewModes = [
    { id: 'desktop' as const, icon: Monitor, label: 'Desktop', width: '100%' },
    { id: 'tablet' as const, icon: Tablet, label: 'Tablet', width: '768px' },
    { id: 'mobile' as const, icon: Smartphone, label: 'Mobile', width: '375px' },
  ];

  const getIframeWidth = () => {
    switch (viewMode) {
      case 'mobile': return '375px';
      case 'tablet': return '768px';
      default: return '600px';
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-6 sm:py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6 sm:mb-8"
        >
          <div className="flex items-center gap-3 sm:gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/admin')}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-violet-500 flex items-center justify-center shadow-lg">
              <Mail className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Email Preview</h1>
              <p className="text-muted-foreground text-sm sm:text-base">Tampilan simulasi email invoice</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:ml-auto">
            <Button onClick={generateLocalPreview} variant="outline" className="gap-2" disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{loading ? 'Memuat...' : 'Reload'}</span>
            </Button>
          </div>
        </motion.div>

        {/* Desktop: 2 columns, Mobile: 1 column */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Preview - 3 columns */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="lg:col-span-3"
          >
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              {/* Browser chrome */}
              <div className="p-3 sm:p-4 bg-muted border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500" />
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                </div>
                <div className="text-xs text-muted-foreground font-mono hidden sm:block">invoice_preview.html</div>
                {/* View mode toggle */}
                <div className="flex items-center gap-1 bg-background rounded-lg p-1 border border-border">
                  {viewModes.map((mode) => (
                    <button
                      key={mode.id}
                      onClick={() => setViewMode(mode.id)}
                      className={`p-2 rounded-md transition-all ${viewMode === mode.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                      <mode.icon className="w-4 h-4" />
                    </button>
                  ))}
                </div>
              </div>
              {/* Preview area */}
              <div className="w-full bg-gray-100 dark:bg-gray-900 flex justify-center p-4 sm:p-8 overflow-auto" style={{ minHeight: '600px', maxHeight: '80vh' }}>
                {loading ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                  </div>
                ) : (
                  <iframe
                    title="Email Preview"
                    srcDoc={htmlContent}
                    className="bg-white shadow-xl rounded-xl transition-all duration-300"
                    style={{
                      border: 'none',
                      width: getIframeWidth(),
                      maxWidth: '100%',
                      height: '100%',
                      minHeight: '600px'
                    }}
                  />
                )}
              </div>
            </div>
          </motion.div>

          {/* Sidebar - Info */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-1"
          >
            <div className="bg-card border border-border rounded-xl p-5 lg:sticky lg:top-20 space-y-4">
              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-violet-500/10 flex items-center justify-center mx-auto mb-3">
                  <Mail className="w-8 h-8 text-violet-500" />
                </div>
                <h4 className="font-bold text-lg">Email Invoice</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  Preview tampilan email
                </p>
              </div>

              <div className="border-t border-border pt-4 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Mode View</span>
                  <span className="font-medium capitalize">{viewMode}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Lebar Preview</span>
                  <span className="font-mono text-xs">{getIframeWidth()}</span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                  💡 Email ini dikirim otomatis setelah pembayaran berhasil
                </p>
              </div>

              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                  ⚠️ Ini adalah preview dengan data dummy
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default AdminEmailPreview;
