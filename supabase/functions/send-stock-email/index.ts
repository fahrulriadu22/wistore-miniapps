import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface StockItem {
  productName: string;
  content: string;
  price: number;
  keterangan?: string;
}

interface EmailRequest {
  email: string;
  orderId: string;
  items: StockItem[];
  totalAmount: number;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Use Supabase secrets only (do not hardcode credentials in code).
    // Note: Google App Passwords are often formatted with spaces; SMTP AUTH expects the raw token.
    const gmailUser = (Deno.env.get('GMAIL_USER') ?? '').trim();
    const gmailPassword = (Deno.env.get('GMAIL_APP_PASSWORD') ?? '').replace(/\s+/g, '');

    console.log('Gmail user configured:', gmailUser ? 'Yes' : 'No');
    console.log('Gmail password configured:', gmailPassword ? 'Yes' : 'No');

    if (!gmailUser || !gmailPassword) {
      console.error('Gmail credentials not configured');
      return new Response(
        JSON.stringify({
          error: 'Email service not configured. Please set GMAIL_USER and GMAIL_APP_PASSWORD in Supabase Secrets.',
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { email, orderId, items, totalAmount }: EmailRequest = await req.json();
    console.log(`Sending stock email to: ${email}, orderId: ${orderId}`);
    console.log(`Items received:`, JSON.stringify(items, null, 2));

    // Basic validation (return 400 so caller can see it's a payload issue)
    if (!email || !orderId || !Array.isArray(items) || typeof totalAmount !== 'number') {
      console.error('[send-stock-email] Invalid payload', { email, orderId, itemsType: typeof items, totalAmount });
      return new Response(
        JSON.stringify({
          error: 'Invalid payload: required fields are email, orderId, items[], totalAmount(number)',
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const formatPrice = (price: number) => {
      return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0
      }).format(price);
    };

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

    const currentDate = new Date().toLocaleDateString('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const emailHtml = `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Invoice Wi Store</title>
  <style>
    @media screen and (max-width: 600px) {
      .content-table { width: 100% !important; border-radius: 0 !important; }
      .wrapper { padding: 0 !important; }
      .header-p { padding: 30px 20px !important; }
      .inner-p { padding: 20px !important; }
      .stack-column { display: block !important; width: 100% !important; max-width: 100% !important; padding-right: 0 !important; }
      .text-right-mobile { text-align: left !important; margin-top: 5px !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #334155;">
  <div class="wrapper" style="background-color: #f1f5f9; padding: 40px 0; min-height: 100%;">
    <table role="presentation" style="width: 100%; border-collapse: collapse;">
      <tr>
        <td align="center">
          
          <!-- Main Card Container -->
          <table role="presentation" class="content-table" style="width: 100%; max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
            
            <!-- Header -->
            <tr>
              <td class="header-p" style="background: linear-gradient(180deg, #dbeafe 0%, #eff6ff 50%, #ffffff 100%); padding: 40px; text-align: center; border-bottom: 1px solid #f1f5f9;">
                <img src="https://api.deline.web.id/wHJbzNRP2m.png" alt="Wi Store Logo" style="width: 80px; height: auto; margin-bottom: 24px; display: inline-block;">
                <h1 style="margin: 0; font-size: 26px; font-weight: 800; color: #1e40af; letter-spacing: -0.5px;">PEMBAYARAN BERHASIL</h1>
                <p style="margin: 10px 0 0 0; font-size: 16px; color: #64748b; font-weight: 500;">Terima kasih telah berbelanja di Wi Store</p>
              </td>
            </tr>

            <!-- Order Information Grid -->
            <tr>
              <td class="inner-p" style="padding: 30px 40px;">
                <table role="presentation" style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding-bottom: 20px; border-bottom: 2px dashed #e2e8f0;">
                      <table role="presentation" style="width: 100%; border-collapse: collapse;">
                        <tr>
                          <!-- Column 1 -->
                          <td class="stack-column" valign="top" style="width: 50%; padding-bottom: 15px;">
                            <p style="margin: 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #94a3b8; letter-spacing: 1px;">Order ID</p>
                            <p style="margin: 4px 0 0 0; font-size: 15px; font-weight: 600; color: #0f172a; font-family: monospace;">#${orderId.slice(0, 8).toUpperCase()}</p>
                          </td>
                          <!-- Column 2 -->
                          <td class="stack-column" valign="top" style="width: 50%; padding-bottom: 15px;">
                             <div class="text-right-mobile" style="text-align: right;">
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
            
            <!-- Product List -->
            <tr>
              <td class="inner-p" style="padding: 0 40px;">
                <p style="margin: 0 0 15px 0; font-size: 14px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.5px;">Detail Item</p>
                <table role="presentation" style="width: 100%; border-collapse: collapse;">
                   ${itemsHtml}
                </table>
              </td>
            </tr>
            
            <!-- Total Amount -->
            <tr>
              <td class="inner-p" style="padding: 20px 40px 40px 40px;">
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

            <!-- Warning / Info Box -->
            <tr>
              <td class="inner-p" style="padding: 0 40px 40px 40px;">
                <table role="presentation" style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="background-color: #eff6ff; border-left: 4px solid #3b82f6; padding: 15px; border-radius: 4px;">
                      <p style="margin: 0; font-size: 13px; color: #1e40af; line-height: 1.6;">
                        <strong>Penting:</strong> Simpan email ini sebagai bukti transaksi yang sah. Kerahasiaan data akun adalah tanggung jawab pembeli sepenuhnya.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="background: linear-gradient(180deg, #ffffff 0%, #eff6ff 100%); padding: 40px; text-align: center; border-top: 1px solid #f1f5f9;">
                <p style="margin: 0 0 24px 0; font-size: 15px; font-weight: 500; color: #64748b;">Butuh bantuan dengan pesanan Anda?</p>
                <a href="https://t.me/wimedia_id" style="display: inline-block; background: linear-gradient(135deg, #0088cc 0%, #006699 100%); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 50px; font-size: 14px; font-weight: 700; box-shadow: 0 4px 12px rgba(0, 136, 204, 0.2); transition: all 0.3s ease;">Telegram Chat Support</a>
                
                <div style="margin-top: 40px;">
                    <p style="margin: 0; font-size: 16px; font-weight: 800; color: #cbd5e1; letter-spacing: -0.5px;">WI STORE</p>
                    <p style="margin: 8px 0 0 0; font-size: 12px; color: #94a3b8;">&copy; ${new Date().getFullYear()} Wi Store. All rights reserved.</p>
                </div>
              </td>
            </tr>

          </table>
          <!-- End Main Card -->
          
          <table role="presentation" style="width: 100%; max-width: 600px; margin: 20px auto;">
            <tr>
              <td align="center">
                <p style="font-size: 11px; color: #94a3b8;">Email ini dibuat secara otomatis, mohon tidak membalas.</p>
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

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const conn = await Deno.connectTls({
      hostname: "smtp.gmail.com",
      port: 465,
    });

    const readResponse = async (): Promise<string> => {
      const buffer = new Uint8Array(1024);
      const n = await conn.read(buffer);
      if (n === null) return "";
      return decoder.decode(buffer.subarray(0, n));
    };

    const sendCommand = async (cmd: string): Promise<string> => {
      await conn.write(encoder.encode(cmd + "\r\n"));
      return await readResponse();
    };

    try {
      const greeting = await readResponse();
      console.log("SMTP Greeting:", greeting);

      let response = await sendCommand(`EHLO smtp.gmail.com`);
      console.log("EHLO response:", response);

      response = await sendCommand("AUTH LOGIN");
      console.log("AUTH LOGIN response:", response);

      response = await sendCommand(btoa(gmailUser));
      console.log("Username response:", response);

      response = await sendCommand(btoa(gmailPassword));
      console.log("Password response:", response.includes("235") ? "Authentication successful" : `Auth failed: ${response}`);

      if (!response.includes("235")) {
        console.error("SMTP Auth failed. Response:", response);
        console.error("Gmail user used:", gmailUser);
        // Return 200 with error flag so caller knows email failed but transaction can continue
        conn.close();
        return new Response(
          JSON.stringify({ 
            success: false, 
            error: 'Gmail SMTP authentication failed. App Password may be expired or invalid.',
            smtpResponse: response 
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      response = await sendCommand(`MAIL FROM:<${gmailUser}>`);
      console.log("MAIL FROM response:", response);

      response = await sendCommand(`RCPT TO:<${email}>`);
      console.log("RCPT TO response:", response);

      response = await sendCommand("DATA");
      console.log("DATA response:", response);

      const boundary = `boundary_${Date.now()}`;
      const subjectText = `Invoice Pembelian - Order #${orderId.slice(0, 8).toUpperCase()}`;
      const encodedSubject = `=?UTF-8?B?${btoa(unescape(encodeURIComponent(subjectText)))}?=`;

      const emailContent = [
        `From: Wi Store <${gmailUser}>`,
        `To: ${email}`,
        `Subject: ${encodedSubject}`,
        `MIME-Version: 1.0`,
        `Content-Type: multipart/alternative; boundary="${boundary}"`,
        ``,
        `--${boundary}`,
        `Content-Type: text/plain; charset=UTF-8`,
        ``,
        `Pembayaran Berhasil!`,
        ``,
        `ID Pesanan: ${orderId.slice(0, 8).toUpperCase()}`,
        `Total: ${formatPrice(totalAmount)}`,
        ``,
        `Terima kasih atas pembelian Anda di Wi Store.`,
        ``,
        `--${boundary}`,
        `Content-Type: text/html; charset=UTF-8`,
        ``,
        emailHtml,
        ``,
        `--${boundary}--`,
        `.`
      ].join("\r\n");

      response = await sendCommand(emailContent);
      console.log("Email content response:", response);

      response = await sendCommand("QUIT");
      console.log("QUIT response:", response);

      conn.close();

      console.log('Email sent successfully via Gmail SMTP');

      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } catch (smtpError) {
      try {
        conn.close();
      } catch (_) {
        // ignore
      }
      throw smtpError;
    }
  } catch (error) {
    console.error('Error sending email:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});