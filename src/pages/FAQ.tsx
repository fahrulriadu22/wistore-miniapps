import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ChevronDown, HelpCircle, CreditCard, Shield, Clock, Package, MessageCircle } from "lucide-react";

interface FAQItem {
    question: string;
    answer: string;
}

const faqs: FAQItem[] = [
    {
        question: "Bagaimana cara melakukan pembelian?",
        answer: "Pilih produk yang diinginkan, klik 'Beli Sekarang', lalu selesaikan pembayaran menggunakan QRIS. Setelah pembayaran berhasil, akun akan langsung dikirim ke email Anda."
    },
    {
        question: "Metode pembayaran apa saja yang tersedia?",
        answer: "Saat ini kami menerima pembayaran melalui QRIS yang bisa dibayar menggunakan semua e-wallet (GoPay, OVO, DANA, ShopeePay, dll) dan mobile banking."
    },
    {
        question: "Berapa lama proses pengiriman akun?",
        answer: "Pengiriman akun dilakukan secara INSTAN setelah pembayaran terverifikasi. Biasanya hanya membutuhkan waktu 1-5 menit."
    },
    {
        question: "Apakah ada garansi untuk produk?",
        answer: "Ya! Semua produk memiliki garansi sesuai dengan deskripsi masing-masing produk. Jika ada masalah, silakan hubungi kami melalui Telegram."
    },
    {
        question: "Bagaimana jika akun bermasalah?",
        answer: "Hubungi kami segera melalui Telegram @wii_store atau @wimedia_ dengan menyertakan bukti pembelian. Kami akan membantu menyelesaikan masalah Anda."
    },
    {
        question: "Apakah harus login untuk membeli?",
        answer: "Tidak wajib! Anda bisa melakukan pembelian sebagai guest (tamu). Cukup masukkan email untuk menerima detail akun yang dibeli."
    },
    {
        question: "Bagaimana cara melihat riwayat pesanan?",
        answer: "Klik menu 'Riwayat' di navigasi. Jika Anda membeli sebagai guest, pesanan akan tersimpan berdasarkan browser yang Anda gunakan."
    },
    {
        question: "Apakah aman berbelanja di sini?",
        answer: "100% aman! Kami menggunakan sistem pembayaran QRIS yang terverifikasi dan tidak menyimpan data sensitif Anda. Ribuan transaksi telah berhasil dilakukan."
    }
];

const features = [
    { icon: CreditCard, title: "Pembayaran Mudah", desc: "QRIS support semua e-wallet" },
    { icon: Clock, title: "Proses Instan", desc: "Akun dikirim dalam hitungan menit" },
    { icon: Shield, title: "100% Aman", desc: "Transaksi terenkripsi & bergaransi" },
    { icon: Package, title: "Produk Berkualitas", desc: "Akun premium original" },
];

export default function FAQ() {
    const [openIndex, setOpenIndex] = useState<number | null>(0);

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />

            <main className="flex-1">
                {/* Hero Section */}
                <section className="py-12 sm:py-16 text-center">
                    <div className="container mx-auto px-4">
                        <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-6">
                            <HelpCircle className="w-8 h-8 text-primary" />
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-bold mb-4">Pertanyaan Umum</h1>
                        <p className="text-muted-foreground max-w-xl mx-auto">
                            Temukan jawaban untuk pertanyaan yang sering diajukan tentang Wi Store
                        </p>
                    </div>
                </section>

                {/* Features Grid */}
                <section className="pb-12">
                    <div className="container mx-auto px-4">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            {features.map((feature, index) => (
                                <div
                                    key={index}
                                    className="p-4 sm:p-6 rounded-2xl bg-card/50 border border-border/50 text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
                                        <feature.icon className="w-6 h-6 text-primary" />
                                    </div>
                                    <h3 className="font-semibold text-sm sm:text-base mb-1">{feature.title}</h3>
                                    <p className="text-xs sm:text-sm text-muted-foreground">{feature.desc}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* FAQ Accordion */}
                <section className="pb-16">
                    <div className="container mx-auto px-4">
                        <div className="max-w-3xl mx-auto space-y-3">
                            {faqs.map((faq, index) => (
                                <div
                                    key={index}
                                    className="bg-card/50 border border-border/50 rounded-xl overflow-hidden"
                                >
                                    <button
                                        onClick={() => setOpenIndex(openIndex === index ? null : index)}
                                        className="w-full flex items-center justify-between p-4 sm:p-5 text-left hover:bg-muted/30 transition-colors"
                                    >
                                        <span className="font-medium text-sm sm:text-base pr-4">{faq.question}</span>
                                        <ChevronDown
                                            className={`w-5 h-5 text-muted-foreground flex-shrink-0 transition-transform duration-200 ${openIndex === index ? 'rotate-180' : ''
                                                }`}
                                        />
                                    </button>
                                    <div
                                        className={`overflow-hidden transition-all duration-200 ${openIndex === index ? 'max-h-96' : 'max-h-0'
                                            }`}
                                    >
                                        <div className="px-4 sm:px-5 pb-4 sm:pb-5 text-sm text-muted-foreground leading-relaxed">
                                            {faq.answer}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Contact CTA */}
                <section className="pb-16">
                    <div className="container mx-auto px-4">
                        <div className="max-w-xl mx-auto text-center p-6 sm:p-8 rounded-2xl bg-card/50 border border-border/50">
                            <MessageCircle className="w-10 h-10 text-primary mx-auto mb-4" />
                            <h3 className="text-xl font-bold mb-2">Masih ada pertanyaan?</h3>
                            <p className="text-sm text-muted-foreground mb-6">
                                Jangan ragu untuk menghubungi kami. Tim support siap membantu 24/7.
                            </p>
                            <div className="flex flex-col sm:flex-row gap-3 justify-center">
                                <a
                                    href="https://t.me/wii_store"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#229ED9] text-white font-semibold hover:bg-[#1a7fb0] transition-colors"
                                >
                                    @wii_store
                                </a>
                                <a
                                    href="https://t.me/wimedia_"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#229ED9] text-white font-semibold hover:bg-[#1a7fb0] transition-colors"
                                >
                                    @wimedia_
                                </a>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            <Footer />
        </div>
    );
}
