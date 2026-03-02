// src/services/whatsapp.service.js
import pkg from 'whatsapp-web.js';
const { Client, LocalAuth } = pkg;
import qrcode from 'qrcode';

// ── Client singleton ──────────────────────────────────────────────────────────
// Status: 'initialising' | 'qr_ready' | 'ready' | 'disconnected'
let status   = 'initialising';
let qrBase64 = null;   // base64 PNG of the current QR code
let client   = null;

const initClient = () => {
  client = new Client({
    authStrategy: new LocalAuth({ dataPath: './.wwebjs_auth' }),
    puppeteer: {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    },
  });

  client.on('qr', async (qr) => {
    status   = 'qr_ready';
    qrBase64 = await qrcode.toDataURL(qr);   // convert to base64 PNG for the frontend
    console.log('[WhatsApp] QR code ready — scan it from the dashboard.');
  });

  client.on('ready', () => {
    status   = 'ready';
    qrBase64 = null;
    console.log('[WhatsApp] Client ready. Messages can now be sent.');
  });

  client.on('disconnected', (reason) => {
    status = 'disconnected';
    console.warn('[WhatsApp] Disconnected:', reason);
    // Auto-reinitialise after 5 s
    setTimeout(initClient, 5000);
  });

  client.initialize().catch(err => {
    console.error('[WhatsApp] Init error:', err.message);
    status = 'disconnected';
  });
};

// Start the client when the service is first imported
initClient();

// ── Public helpers ────────────────────────────────────────────────────────────

export const getWhatsAppStatus = () => ({ status, qrBase64 });

/**
 * Normalise Pakistani phone numbers to WhatsApp chat ID format.
 * Handles: 0301-1234567 / 03011234567 / +923011234567 / 923011234567
 * Returns:  923011234567@c.us
 */
const toChatId = (raw) => {
  const digits = raw.replace(/\D/g, '');
  let e164digits;
  if      (digits.startsWith('92')) e164digits = digits;
  else if (digits.startsWith('0'))  e164digits = '92' + digits.slice(1);
  else                              e164digits = digits;
  return `${e164digits}@c.us`;
};

const MONTH_LABELS = [
  '', 'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

/**
 * Send a fee-reminder WhatsApp message.
 * Throws if client is not ready.
 */
export const sendFeeReminder = async (toNumber, parentName, dues) => {
  if (status !== 'ready') {
    throw new Error(
      status === 'qr_ready'
        ? 'WhatsApp is not connected yet — please scan the QR code in Settings first.'
        : 'WhatsApp client is not ready. Please wait a moment and try again.'
    );
  }

  const chatId = toChatId(toNumber);

  const dueLines = dues
    .map(d =>
      `• ${d.student_name} (Class ${d.class}-${d.section}) — ` +
      `PKR ${parseFloat(d.outstanding).toLocaleString()} for ` +
      `${MONTH_LABELS[d.month] ?? d.month} ${d.year}`
    )
    .join('\n');

  const body =
    `السلام علیکم ${parentName} صاحب،\n\n` +
    `یہ ایک یاددہانی ہے کہ درج ذیل طلبہ کی فیس ابھی تک ادا نہیں ہوئی:\n\n` +
    `${dueLines}\n\n` +
    `براہ کرم جلد از جلد اسکول میں فیس جمع کروائیں۔\n` +
    `شکریہ — اسکول انتظامیہ 🏫`;

  const msg = await client.sendMessage(chatId, body);
  return { messageId: msg.id._serialised ?? msg.id.id, to: chatId };
};