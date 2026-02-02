# SETUP BOT TELEGRAM WISTORE

## BOT TOKEN: (dapat dari @BotFather)
BOT_TOKEN=your_bot_token_here

## WEB APP URL: (sesuaikan dengan hosting)
WEBAPP_URL=https://wistore.domain.com

## Kode Bot (Python - deploy ke VPS/Heroku):
```python
import os
import logging
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import Application, CommandHandler, CallbackQueryHandler, ContextTypes

# Enable logging
logging.basicConfig(format='%(asctime)s - %(name)s - %(levelname)s - %(message)s', level=logging.INFO)
logger = logging.getLogger(__name__)

# Configuration
BOT_TOKEN = os.getenv("BOT_TOKEN")
WEBAPP_URL = os.getenv("WEBAPP_URL", "https://wistore.domain.com")

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Send welcome message with Mini Apps button"""
    user = update.effective_user
    
    # Banner/Image URL
    banner_url = f"{WEBAPP_URL}/banner.jpeg"
    
    # Create keyboard with Mini Apps button
    keyboard = [
        [InlineKeyboardButton("📱 Buka Aplikasi", web_app={"url": WEBAPP_URL})],
        [InlineKeyboardButton("🛍️ Lihat Produk", callback_data="products")],
        [InlineKeyboardButton("❓ Bantuan", callback_data="help")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    # Welcome message
    welcome_text = f"""
✨ *Selamat datang di WiStore, {user.first_name}!* ✨

🎯 *Apa yang bisa kamu lakukan:*
• 🛍️ Beli produk digital & sosial media
• 📊 Pantau pesanan real-time
• 🔔 Dapatkan notifikasi pembelian
• 💬 Bantuan 24/7

🚀 *Fitur Unggulan:*
✅ Social Boost (IG/TikTok)
✅ Pulsa & Paket Data
✅ Topup Game
✅ Pembayaman Aman

Klik *"Buka Aplikasi"* untuk memulai! 🚀
    """
    
    try:
        # Send banner photo
        await update.message.reply_photo(
            photo=banner_url,
            caption=welcome_text,
            parse_mode="Markdown",
            reply_markup=reply_markup
        )
    except:
        # Fallback tanpa photo
        await update.message.reply_text(
            welcome_text,
            parse_mode="Markdown",
            reply_markup=reply_markup
        )

async def help_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Send help message"""
    help_text = """
🤖 *Bot WiStore Commands:*

/start - Mulai bot
/products - Lihat produk
/orders - Cek pesanan
/help - Bantuan

📱 *Mini Apps Features:*
• Social Boost (Followers/Likes)
• Pembelian pulsa & paket data
• Topup game & voucher
• Riwayat transaksi

💬 *Support:*
Email: support@wistore.com
Website: https://wistore.domain.com

🕐 *Operasional:*
24/7 Support
    """
    
    await update.message.reply_text(help_text, parse_mode="Markdown")

async def button_callback(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Handle button callbacks"""
    query = update.callback_query
    await query.answer()
    
    if query.data == "products":
        await query.edit_message_text(
            "🛍️ *Produk Tersedia:*\n\n"
            "1. Social Boost\n"
            "2. Pulsa & Paket Data\n"
            "3. Topup Game\n"
            "4. Voucher\n\n"
            "Klik 'Buka Aplikasi' untuk lihat detail dan harga!",
            parse_mode="Markdown",
            reply_markup=InlineKeyboardMarkup([
                [InlineKeyboardButton("📱 Buka Aplikasi", web_app={"url": WEBAPP_URL})]
            ])
        )
    elif query.data == "help":
        await help_command(update, context)

def main():
    """Start the bot"""
    application = Application.builder().token(BOT_TOKEN).build()
    
    # Add handlers
    application.add_handler(CommandHandler("start", start))
    application.add_handler(CommandHandler("help", help_command))
    application.add_handler(CallbackQueryHandler(button_callback))
    
    # Start bot
    application.run_polling(allowed_updates=Update.ALL_TYPES)

if __name__ == '__main__':
    main()