import { createHash, timingSafeEqual } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import express, { type NextFunction, type Request, type Response } from 'express';
import nodemailer from 'nodemailer';
import { GoogleGenAI } from '@google/genai';
interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const alertRateBuckets = new Map<string, RateLimitBucket>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  if (alertRateBuckets.size > 1000) {
    for (const [k, v] of alertRateBuckets.entries()) {
      if (v.resetAt <= now) {
        alertRateBuckets.delete(k);
      }
    }
  }
  const existing = alertRateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    alertRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

function getClientKey(req: Request, extra = ''): string {
  const forwarded = req.headers['x-forwarded-for'];
  const ip =
    typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.socket.remoteAddress || 'unknown';
  return `${ip}:${extra}`;
}

function cleanText(value: unknown, maxLen = 160): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 1) return trimmed ? '***' : '';
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  return `${local.slice(0, 2)}***@${domain}`;
}

function maskPhone(phone: string): string {
  const clean = phone.replace(/\s+/g, '');
  if (clean.length <= 4) return clean ? '***' : '';
  return `${clean.slice(0, 4)}***${clean.slice(-4)}`;
}

interface NormalizedPhone {
  raw: string;
  local: string; // e.g. 0925701628
  e164: string; // e.g. +251925701628
  masked: string;
}

const DEFAULT_ADMIN_ALERT_PHONE = '0925701628';

function normalizeEthiopianPhone(rawInput: string): NormalizedPhone {
  const digitsOnly = rawInput.replace(/[^\d+]/g, '').trim();
  const fallback = DEFAULT_ADMIN_ALERT_PHONE;
  const candidate = digitsOnly || fallback;

  let local = candidate;
  let e164 = candidate;

  if (/^\+251(9|7)\d{8}$/.test(candidate)) {
    e164 = candidate;
    local = `0${candidate.slice(4)}`;
  } else if (/^251(9|7)\d{8}$/.test(candidate)) {
    e164 = `+${candidate}`;
    local = `0${candidate.slice(3)}`;
  } else if (/^0(9|7)\d{8}$/.test(candidate)) {
    local = candidate;
    e164 = `+251${candidate.slice(1)}`;
  } else if (/^(9|7)\d{8}$/.test(candidate)) {
    local = `0${candidate}`;
    e164 = `+251${candidate}`;
  } else if (!candidate.startsWith('+') && candidate.startsWith('0')) {
    local = candidate;
    e164 = `+251${candidate.slice(1)}`;
  }

  return {
    raw: candidate,
    local,
    e164,
    masked: maskPhone(local)
  };
}

function isDisallowedWebhookHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  if (!h) return true;
  if (h === 'localhost' || h === '::1' || h === '[::1]' || h.endsWith('.local')) {
    return true;
  }
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true;
  }
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) {
    return true;
  }
  if (/^fc00:|^fe80:/i.test(h)) {
    return true;
  }
  return false;
}

function validatePublicWebhookUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (isDisallowedWebhookHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface SmsRuntimeConfig {
  phone: NormalizedPhone;
  afroToken: string;
  afroIdentifierId: string;
  afroSenderId: string;
  geezToken: string;
  geezSenderId: string;
  twilioSid: string;
  twilioAuthToken: string;
  twilioFrom: string;
  webhookUrl: URL | null;
  webhookSecret: string;
  provider: 'afromessage' | 'geezsms' | 'twilio' | 'webhook' | 'none';
}

function getSmsRuntimeConfig(): SmsRuntimeConfig {
  const configuredPhone = (process.env.ADMIN_ALERT_PHONE || DEFAULT_ADMIN_ALERT_PHONE).trim();
  const phone = normalizeEthiopianPhone(configuredPhone);
  const afroToken = (process.env.AFROMESSAGE_TOKEN || '').trim();
  const afroIdentifierId = (process.env.AFROMESSAGE_IDENTIFIER_ID || '').trim();
  const afroSenderId = (process.env.AFROMESSAGE_SENDER_ID || '').trim();
  const geezToken = (process.env.GEEZSMS_TOKEN || '').trim();
  const geezSenderId = (process.env.GEEZSMS_SENDER_ID || '').trim();
  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioAuthToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioFrom = (process.env.TWILIO_FROM_NUMBER || '').trim();
  const rawWebhook = (process.env.SMS_WEBHOOK_URL || '').trim();
  const webhookUrl = rawWebhook ? validatePublicWebhookUrl(rawWebhook) : null;
  const webhookSecret = (process.env.SMS_WEBHOOK_SECRET || '').trim();

  let provider: SmsRuntimeConfig['provider'] = 'none';
  if (afroToken) {
    provider = 'afromessage';
  } else if (geezToken) {
    provider = 'geezsms';
  } else if (twilioSid && twilioAuthToken && twilioFrom) {
    provider = 'twilio';
  } else if (webhookUrl) {
    provider = 'webhook';
  }

  return {
    phone,
    afroToken,
    afroIdentifierId,
    afroSenderId,
    geezToken,
    geezSenderId,
    twilioSid,
    twilioAuthToken,
    twilioFrom,
    webhookUrl,
    webhookSecret,
    provider
  };
}

async function dispatchAdminSms(
  cfg: SmsRuntimeConfig,
  message: string,
  meta?: { eventType?: string; timestamp?: string }
): Promise<{ sent: boolean; provider: string; to: string; error?: string }> {
  const toE164 = cfg.phone.e164;
  const toLocal = cfg.phone.local;

  if (cfg.provider === 'afromessage') {
    const payload: Record<string, string> = {
      to: toE164,
      message
    };
    if (cfg.afroIdentifierId) payload.from = cfg.afroIdentifierId;
    if (cfg.afroSenderId) payload.sender = cfg.afroSenderId;

    const resp = await fetch('https://api.afromessage.com/api/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.afroToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    if (!resp.ok) {
      const msg = await resp.text().catch(() => resp.statusText);
      return { sent: false, provider: 'afromessage', to: cfg.phone.masked, error: `AfroMessage (${resp.status}): ${msg.slice(0, 120)}` };
    }
    return { sent: true, provider: 'afromessage', to: cfg.phone.masked };
  }

  if (cfg.provider === 'geezsms') {
    const body = new URLSearchParams({
      token: cfg.geezToken,
      phone: toLocal,
      msg: message
    });
    if (cfg.geezSenderId) {
      body.set('shortcode_id', cfg.geezSenderId);
    }
    const resp = await fetch('https://api.geezsms.com/api/v1/sms/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
    if (!resp.ok) {
      const msg = await resp.text().catch(() => resp.statusText);
      return { sent: false, provider: 'geezsms', to: cfg.phone.masked, error: `GeezSMS (${resp.status}): ${msg.slice(0, 120)}` };
    }
    return { sent: true, provider: 'geezsms', to: cfg.phone.masked };
  }

  if (cfg.provider === 'twilio') {
    const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.twilioSid)}/Messages.json`;
    const authHeader = Buffer.from(`${cfg.twilioSid}:${cfg.twilioAuthToken}`).toString('base64');
    const form = new URLSearchParams({
      To: toE164,
      From: cfg.twilioFrom,
      Body: message
    });
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: form.toString()
    });
    if (!resp.ok) {
      const msg = await resp.text().catch(() => resp.statusText);
      return { sent: false, provider: 'twilio', to: cfg.phone.masked, error: `Twilio (${resp.status}): ${msg.slice(0, 120)}` };
    }
    return { sent: true, provider: 'twilio', to: cfg.phone.masked };
  }

  if (cfg.provider === 'webhook' && cfg.webhookUrl) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cfg.webhookSecret) {
      headers['X-Alert-Secret'] = cfg.webhookSecret;
    }
    const resp = await fetch(cfg.webhookUrl.toString(), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        to: toE164,
        localPhone: toLocal,
        message,
        eventType: meta?.eventType || 'security_alert',
        timestamp: meta?.timestamp || new Date().toISOString()
      })
    });
    if (!resp.ok) {
      const msg = await resp.text().catch(() => resp.statusText);
      return { sent: false, provider: 'webhook', to: cfg.phone.masked, error: `SMS Webhook (${resp.status}): ${msg.slice(0, 120)}` };
    }
    return { sent: true, provider: 'webhook', to: cfg.phone.masked };
  }

  return {
    sent: false,
    provider: 'none',
    to: cfg.phone.masked,
    error: `የስልክ SMS ጌትዌይ (AFROMESSAGE_TOKEN / GEEZSMS_TOKEN / TWILIO_* / SMS_WEBHOOK_URL) በሰርቨር Environment Secrets ላይ ገና አልተሞላም።`
  };
}

const WEEKDAYS_MON_TO_SUN_AM = [
  'ሰኞ',
  'ማክሰኞ',
  'ረቡዕ',
  'ሐሙስ',
  'አርብ',
  'ቅዳሜ',
  'እሁድ'
] as const;

const WEEKDAYS_MON_TO_SUN_EN = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday'
] as const;

function formatAlertDateTimeWithWeekday(isoInput?: string): string {
  const d = isoInput ? new Date(isoInput) : new Date();
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  const jsDay = safeDate.getDay(); // 0=Sun..6=Sat
  const mon0Index = (jsDay + 6) % 7;
  const dayAm = WEEKDAYS_MON_TO_SUN_AM[mon0Index];
  const dayEn = WEEKDAYS_MON_TO_SUN_EN[mon0Index];
  const isoStr = safeDate.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  return `${dayAm} (${dayEn}) · ${isoStr}`;
}

interface MailRuntimeConfig {
  adminAlertEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  smtpFrom: string;
  resendApiKey: string;
  smtpReady: boolean;
  resendReady: boolean;
  transport: 'smtp' | 'resend' | 'none';
}

function getMailRuntimeConfig(): MailRuntimeConfig {
  const adminAlertEmail = (process.env.ADMIN_ALERT_EMAIL || '').trim();
  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const parsedPort = parseInt((process.env.SMTP_PORT || '587').trim(), 10);
  const smtpPort = Number.isFinite(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 587;
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim();
  const smtpFrom = (process.env.SMTP_FROM || smtpUser || '').trim();
  const rawResend = (process.env.RESEND_API_KEY || '').trim();
  const resendApiKey =
    rawResend && rawResend.toLowerCase() !== 'none' && rawResend.toLowerCase() !== 'null'
      ? rawResend
      : '';

  const smtpReady = Boolean(adminAlertEmail && smtpHost && smtpUser && smtpPass && smtpFrom);
  const resendReady = Boolean(adminAlertEmail && resendApiKey && smtpFrom);
  const transport: MailRuntimeConfig['transport'] = smtpReady
    ? 'smtp'
    : resendReady
      ? 'resend'
      : 'none';

  return {
    adminAlertEmail,
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPass,
    smtpFrom,
    resendApiKey,
    smtpReady,
    resendReady,
    transport
  };
}

async function dispatchAdminEmail(
  cfg: MailRuntimeConfig,
  subject: string,
  textBody: string,
  htmlBody: string
): Promise<{ sent: boolean; transport: string; error?: string }> {
  if (cfg.smtpReady) {
    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      secure: cfg.smtpPort === 465,
      auth: {
        user: cfg.smtpUser,
        pass: cfg.smtpPass
      }
    });

    await transporter.sendMail({
      from: cfg.smtpFrom,
      to: cfg.adminAlertEmail,
      subject,
      text: textBody,
      html: htmlBody
    });

    return { sent: true, transport: 'smtp' };
  }

  if (cfg.resendReady) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.resendApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: cfg.smtpFrom,
        to: [cfg.adminAlertEmail],
        subject,
        text: textBody,
        html: htmlBody
      })
    });

    if (!resp.ok) {
      const msg = await resp.text().catch(() => resp.statusText);
      return { sent: false, transport: 'resend', error: `Resend failed (${resp.status}): ${msg.slice(0, 120)}` };
    }
    return { sent: true, transport: 'resend' };
  }

  return {
    sent: false,
    transport: 'none',
    error: 'Email alert environment variables (ADMIN_ALERT_EMAIL, SMTP_HOST, SMTP_USER, SMTP_PASS) are not configured.'
  };
}

interface TelegramRuntimeConfig {
  botToken: string;
  botUsername: string;
  defaultChatId: string;
  configured: boolean;
}

function getTelegramRuntimeConfig(): TelegramRuntimeConfig {
  const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const botUsername = (process.env.TELEGRAM_BOT_USERNAME || 'BirbirtownkhcurchBot')
    .trim()
    .replace(/^@/, '');
  const defaultChatId = (process.env.TELEGRAM_DEFAULT_CHAT_ID || '').trim();
  return {
    botToken,
    botUsername,
    defaultChatId,
    configured: Boolean(botToken)
  };
}

function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function isValidTelegramChatId(chatId: string): boolean {
  const clean = chatId.trim();
  return /^-?\d{4,20}$/.test(clean) || /^@[a-zA-Z0-9_]{4,40}$/.test(clean);
}

interface InlineKeyboardButton {
  text: string;
  callback_data: string;
}

const MAX_TELEGRAM_CHUNK_CHARS = 3800;
const MAX_TELEGRAM_CHUNKS_PER_REPLY = 60;

function splitLongPlainSegment(segment: string, maxLen: number): string[] {
  if (segment.length <= maxLen) return [segment];
  // Strip tags only if a single line with tags unexpectedly exceeds maxLen
  const safe = segment.includes('<') ? segment.replace(/<[^>]+>/g, '') : segment;
  const parts: string[] = [];
  let remaining = safe;
  while (remaining.length > maxLen) {
    let splitIdx = remaining.lastIndexOf(' ', maxLen);
    if (splitIdx < Math.floor(maxLen * 0.5)) {
      splitIdx = maxLen;
    }
    // Avoid splitting inside an HTML entity like &amp;
    const ampIdx = remaining.lastIndexOf('&', splitIdx);
    const semiIdx = ampIdx >= 0 ? remaining.indexOf(';', ampIdx) : -1;
    if (ampIdx >= 0 && semiIdx >= splitIdx && splitIdx - ampIdx < 12) {
      splitIdx = ampIdx;
    }
    if (splitIdx <= 0) splitIdx = maxLen;
    parts.push(remaining.slice(0, splitIdx).trimEnd());
    remaining = remaining.slice(splitIdx).trimStart();
  }
  if (remaining) parts.push(remaining);
  return parts;
}

function splitTelegramHtmlChunks(htmlText: string, maxLen = MAX_TELEGRAM_CHUNK_CHARS): string[] {
  const normalized = String(htmlText || '').trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  const rawLines = normalized.split('\n');
  const safeLines: string[] = [];
  for (const line of rawLines) {
    if (line.length <= maxLen) {
      safeLines.push(line);
    } else {
      safeLines.push(...splitLongPlainSegment(line, maxLen));
    }
  }

  const chunks: string[] = [];
  let current = '';
  for (const line of safeLines) {
    const candidate = current ? `${current}\n${line}` : line;
    if (candidate.length <= maxLen) {
      current = candidate;
    } else {
      if (current) {
        chunks.push(current);
        if (chunks.length >= MAX_TELEGRAM_CHUNKS_PER_REPLY) {
          current = '';
          break;
        }
      }
      current = line;
    }
  }
  if (current && chunks.length < MAX_TELEGRAM_CHUNKS_PER_REPLY) {
    chunks.push(current);
  }
  return chunks.length > 0 ? chunks : [normalized.slice(0, maxLen)];
}

async function dispatchTelegramSingleChunk(
  botToken: string,
  cleanChatId: string,
  chunkHtml: string,
  inlineKeyboard?: InlineKeyboardButton[][]
): Promise<{ ok: boolean; chatId: string; error?: string }> {
  const url = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`;
  const payload: Record<string, unknown> = {
    chat_id: cleanChatId,
    text: chunkHtml,
    parse_mode: 'HTML',
    disable_web_page_preview: true
  };
  if (inlineKeyboard && inlineKeyboard.length > 0) {
    payload.reply_markup = { inline_keyboard: inlineKeyboard };
  }
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => resp.statusText);
    return { ok: false, chatId: cleanChatId, error: `Telegram (${resp.status}): ${errText.slice(0, 140)}` };
  }
  return { ok: true, chatId: cleanChatId };
}

async function dispatchTelegramMessage(
  botToken: string,
  chatId: string,
  htmlText: string,
  inlineKeyboard?: InlineKeyboardButton[][]
): Promise<{ ok: boolean; chatId: string; error?: string }> {
  if (!botToken) {
    return { ok: false, chatId, error: 'TELEGRAM_BOT_TOKEN is not configured' };
  }
  const cleanChatId = chatId.trim();
  if (!isValidTelegramChatId(cleanChatId)) {
    return { ok: false, chatId: cleanChatId, error: 'Invalid Telegram chat ID or channel username' };
  }
  const chunks = splitTelegramHtmlChunks(htmlText, MAX_TELEGRAM_CHUNK_CHARS);
  for (let i = 0; i < chunks.length; i++) {
    const isLast = i === chunks.length - 1;
    const res = await dispatchTelegramSingleChunk(
      botToken,
      cleanChatId,
      chunks[i],
      isLast ? inlineKeyboard : undefined
    );
    if (!res.ok) {
      return res;
    }
    if (!isLast) {
      await new Promise((r) => setTimeout(r, 45));
    }
  }
  return { ok: true, chatId: cleanChatId };
}

async function answerTelegramCallbackQuery(
  botToken: string,
  callbackQueryId: string,
  text = ''
): Promise<void> {
  if (!botToken || !callbackQueryId) return;
  try {
    await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callback_query_id: callbackQueryId,
        text: text ? text.slice(0, 180) : undefined
      })
    });
  } catch {
    // non-fatal
  }
}

// ===========================================================================
// LIVE FIREBASE FIRESTORE-BACKED SECTOR + PIN TELEGRAM BOT ENGINE (@BirbirtownkhcurchBot)
// ===========================================================================

const FIREBASE_PROJECT_ID = 'birbir-church-administra-f5933';
const FIREBASE_STORAGE_BUCKET = 'birbir-church-administra-f5933.firebasestorage.app';
const FIREBASE_WEB_API_KEY = 'AIzaSyBPWS4YnKVBxxTHAsKm8VkH_GQxNgOVZts';
const FIRESTORE_BASE_URL = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

interface BotSectorDef {
  id: string;
  code: string;
  name: string;
  aliases: string[];
}

const BOT_ORG_SECTORS: BotSectorDef[] = [
  { id: 'elders_council', code: '1', name: 'የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች)', aliases: ['elders', 'executive', 'ሽማግሌ', 'ስራ አስፈጻሚ', 'ሽማግሌዎች'] },
  { id: 'office', code: '1.1', name: 'ጽሕፈት ቤት', aliases: ['office', 'secretary', 'ጽህፈት', 'ጽ/ቤት', 'ቢሮ'] },
  { id: 'holistic_community', code: '1.1.1', name: 'ሁለንተናዊ ማሕበረሰብ አገልግሎት', aliases: ['holistic', 'community', 'ሁለንተናዊ', 'ማህበረሰብ'] },
  { id: 'development', code: '1.1.1.1', name: 'የልማት ዘርፍ', aliases: ['development', 'ልማት'] },
  { id: 'admin_finance', code: '1.1.2', name: 'አስተዳደርና ፋይናንስ', aliases: ['admin finance', 'finance', 'hr', 'payroll', 'አስተዳደር', 'ፋይናንስ', 'ንብረት', 'ደመወዝ'] },
  { id: 'spiritual_council', code: '1.2', name: 'የመንፈሳዊ ዘርፍ ጉባኤ', aliases: ['spiritual', 'መንፈሳዊ', 'መንፈሳዊ ዘርፍ'] },
  { id: 'evangelism', code: '1.2.1', name: 'የወንጌል አገልግሎት', aliases: ['evangelism', 'mission', 'missionary', 'ወንጌል', 'ሚስዮን', 'ሚሽነሪ'] },
  { id: 'deacons', code: '1.2.2', name: 'የዲያቆናት አገልግሎት', aliases: ['deacons', 'ዲያቆን', 'ዲያቆናት'] },
  { id: 'women_ministry', code: '1.2.3', name: 'የሴቶች አገልግሎት', aliases: ['women ministry', 'ሴቶች አገልግሎት'] },
  { id: 'youth_ministry', code: '1.2.4', name: 'የወጣቶች አገልግሎት', aliases: ['youth', 'choir', 'ወጣት', 'ወጣቶች', 'መዘምራን'] },
  { id: 'children_ministry', code: '1.2.5', name: 'የልጆች አገልግሎት', aliases: ['children', 'sunday school', 'ልጆች', 'ሰንበት', 'ህጻናት'] },
  { id: 'chapels_dept', code: '1.2.6', name: 'ቻፕሎች', aliases: ['chapels', 'chapel dept', 'ቻፕሎች', 'ቻፕል መምሪያ'] },
  { id: 'love_compassion', code: '1.2.7', name: 'ፍቅርና ርኅራሄ', aliases: ['compassion', 'love', 'ፍቅር', 'ርህራሄ', 'ተረጂ'] },
  { id: 'bible_school', code: '1.2.8', name: 'የመጽሐፍ ቅዱስ ትምህርት ቤት', aliases: ['bible school', 'መጽሐፍ ቅዱስ', 'ትምህርት ቤት'] },
  { id: 'rehoboth_school', code: '1.2.9', name: 'የርኆቦት መጀመሪያና መካከለኛ ትምህርት ቤት', aliases: ['rehoboth', 'ርሆቦት', 'ርኆቦት'] },
  { id: 'men_fellowship', code: '1.2.10', name: 'የወንዶች መተሳሰብ', aliases: ['men fellowship', 'ወንዶች', 'የወንዶች መተሳሰብ'] },
  { id: 'women_fellowship', code: '1.2.11', name: 'የሴቶች መተሳሰብ ዘርፍ', aliases: ['women fellowship', 'የሴቶች መተሳሰብ'] },
  { id: 'youth_children_dev_et1004', code: '1.2.12', name: 'የወጣቶች እና የልጆች ልማት ኢት 1004', aliases: ['et 1004', 'et1004', '1004', 'ኢት 1004', 'ልማት ኢት'] }
];

const BOT_DEFAULT_CHAPELS: string[] = [
  'ኤልሮኢ ቻፕል',
  'ሻሎም ቻፕል',
  'ቤቴል ቻፕል',
  'ያህዌ ቻፕል',
  'ኤዴን ቻፕል',
  'አቤንኤዘር ቻፕል',
  'ርኆቦት ቻፕል',
  'ኤልሻዳይ ቻፕል',
  'ሩሐማ ቻፕል',
  'አዶናይ ቻፕል'
];

interface BotTarget {
  kind: 'unit' | 'chapel' | 'admin';
  id: string;
  label: string;
  code: string;
}

interface TelegramChatSession {
  pendingTarget?: BotTarget;
  ambiguousTargets?: BotTarget[];
  unlockedTarget?: BotTarget;
  unlockedAt?: number;
  lastActivityAt: number;
  failedAttempts: number;
  lockedUntil: number;
}

const telegramSessions = new Map<string, TelegramChatSession>();
const recentTelegramChats = new Map<
  string,
  { chatId: string; displayName: string; username: string; lastText: string; updatedAt: number }
>();

const SESSION_IDLE_MS = 30 * 60_000;
const PIN_LOCK_MS = 10 * 60_000;
const MAX_PIN_ATTEMPTS = 5;

function getOrCreateTgSession(chatId: string): TelegramChatSession {
  const now = Date.now();
  if (telegramSessions.size > 2000) {
    for (const [k, s] of telegramSessions.entries()) {
      if (now - s.lastActivityAt > SESSION_IDLE_MS && s.lockedUntil < now) {
        telegramSessions.delete(k);
      }
    }
  }
  let sess = telegramSessions.get(chatId);
  if (!sess) {
    sess = { lastActivityAt: now, failedAttempts: 0, lockedUntil: 0 };
    telegramSessions.set(chatId, sess);
    return sess;
  }
  if (sess.unlockedTarget && sess.unlockedAt && now - sess.lastActivityAt > SESSION_IDLE_MS) {
    sess.unlockedTarget = undefined;
    sess.unlockedAt = undefined;
  }
  sess.lastActivityAt = now;
  return sess;
}

function normalizeAmharicBotText(input: string): string {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[ሐሓኀ]/g, 'ሀ')
    .replace(/[ሑ]/g, 'ሁ')
    .replace(/[ሒ]/g, 'ሂ')
    .replace(/[ሔ]/g, 'ሄ')
    .replace(/[ሕ]/g, 'ህ')
    .replace(/[ሖ]/g, 'ሆ')
    .replace(/[ሠ]/g, 'ሰ')
    .replace(/[ሡ]/g, 'ሱ')
    .replace(/[ሢ]/g, 'ሲ')
    .replace(/[ሣ]/g, 'ሳ')
    .replace(/[ሤ]/g, 'ሴ')
    .replace(/[ሥ]/g, 'ስ')
    .replace(/[ሦ]/g, 'ሶ')
    .replace(/[ዐ]/g, 'አ')
    .replace(/[ዑ]/g, 'ኡ')
    .replace(/[ዒ]/g, 'ኢ')
    .replace(/[ዓ]/g, 'ኣ')
    .replace(/[ዔ]/g, 'ኤ')
    .replace(/[ዕ]/g, 'እ')
    .replace(/[ዖ]/g, 'ኦ')
    .replace(/[ፀ]/g, 'ጸ')
    .replace(/[ፁ]/g, 'ጹ')
    .replace(/[ፂ]/g, 'ጺ')
    .replace(/[ፃ]/g, 'ጻ')
    .replace(/[ፄ]/g, 'ጼ')
    .replace(/[ፅ]/g, 'ጽ')
    .replace(/[ፆ]/g, 'ጾ')
    .replace(/[\u135d\u135e\u135f]/g, '')
    .replace(/\s+/g, ' ');
}

function safeSecretEquals(a: string, b: string): boolean {
  const s1 = String(a || '').trim();
  const s2 = String(b || '').trim();
  if (!s1 || !s2) return false;
  const h1 = createHash('sha256').update(s1, 'utf8').digest();
  const h2 = createHash('sha256').update(s2, 'utf8').digest();
  return timingSafeEqual(h1, h2);
}

interface FirestoreCachedDb {
  data: Record<string, any>;
  allMembers: any[];
  totalMembers: number;
  membersByChapel: Record<string, number>;
  fetchedAt: number;
}

let firestoreCache: FirestoreCachedDb | null = null;

function readFirestoreStringField(docJson: Record<string, any> | null | undefined, field: string): string {
  const val = docJson?.fields?.[field]?.stringValue;
  return typeof val === 'string' ? val : '';
}

function readFirestoreNumberField(docJson: Record<string, any> | null | undefined, field: string): number {
  const raw = docJson?.fields?.[field];
  if (!raw || typeof raw !== 'object') return 0;
  if (typeof raw.integerValue === 'string') return Number(raw.integerValue) || 0;
  if (typeof raw.doubleValue === 'number') return raw.doubleValue || 0;
  return 0;
}

async function fetchFirestoreDocumentRest(docPath: string): Promise<Record<string, any> | null> {
  try {
    const url = `${FIRESTORE_BASE_URL}/${docPath}?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`;
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const json = (await resp.json()) as Record<string, any>;
    return json && typeof json === 'object' ? json : null;
  } catch {
    return null;
  }
}

async function loadAppwriteAppData(forceRefresh = false): Promise<FirestoreCachedDb | null> {
  const now = Date.now();
  if (!forceRefresh && firestoreCache && now - firestoreCache.fetchedAt < 20_000) {
    return firestoreCache;
  }

  try {
    const mainDoc = await fetchFirestoreDocumentRest('app_data/kaleheywet_data');
    if (!mainDoc) return firestoreCache;

    const mode = readFirestoreStringField(mainDoc, 'mode');
    const chunkCount = readFirestoreNumberField(mainDoc, 'chunkCount');
    let root: Record<string, any> | null = null;

    if (mode === 'direct' || (!chunkCount && readFirestoreStringField(mainDoc, 'payload'))) {
      const payloadStr = readFirestoreStringField(mainDoc, 'payload');
      if (payloadStr) {
        try {
          root = JSON.parse(payloadStr) as Record<string, any>;
        } catch {
          root = null;
        }
      }
    } else if ((mode === 'gzip_chunks' || mode === 'raw_chunks') && chunkCount > 0 && chunkCount <= 200) {
      const partStrings: string[] = new Array(chunkCount).fill('');
      for (let i = 0; i < chunkCount; i += 10) {
        const len = Math.min(10, chunkCount - i);
        const docs = await Promise.all(
          Array.from({ length: len }, (_, offset) =>
            fetchFirestoreDocumentRest(`app_data_chunks/kaleheywet_data_g_${i + offset}`)
          )
        );
        docs.forEach((d, offset) => {
          partStrings[i + offset] = readFirestoreStringField(d, 'data');
        });
      }
      const joined = partStrings.join('');
      if (joined) {
        try {
          const jsonText =
            mode === 'gzip_chunks'
              ? gunzipSync(Buffer.from(joined, 'base64')).toString('utf8')
              : joined;
          root = JSON.parse(jsonText) as Record<string, any>;
        } catch {
          root = null;
        }
      }
    }

    if (!root || typeof root !== 'object') return firestoreCache;

    const allMembers: any[] = Array.isArray(root.churchMembers) ? [...root.churchMembers] : [];
    const membersByChapel: Record<string, number> = {};
    allMembers.forEach((m: any) => {
      const c = normalizeAmharicBotText(String(m?.chapel || ''));
      if (c) membersByChapel[c] = (membersByChapel[c] || 0) + 1;
    });

    firestoreCache = {
      data: root,
      allMembers,
      totalMembers: allMembers.length,
      membersByChapel,
      fetchedAt: now
    };
    return firestoreCache;
  } catch {
    return firestoreCache;
  }
}

function getAllServerBotTargets(db: Record<string, any>): BotTarget[] {
  const list: BotTarget[] = BOT_ORG_SECTORS.map((u) => ({
    kind: 'unit',
    id: u.id,
    label: u.name,
    code: u.code
  }));
  const chapels: string[] =
    Array.isArray(db.chapels) && db.chapels.length > 0 ? db.chapels : BOT_DEFAULT_CHAPELS;
  chapels.forEach((cName, idx) => {
    list.push({
      kind: 'chapel',
      id: String(cName),
      label: String(cName),
      code: `C${idx + 1}`
    });
  });
  list.push({
    kind: 'admin',
    id: 'super_admin',
    label: 'ዋና አዲሚን (Super Admin)',
    code: 'ADM'
  });
  return list;
}

function findServerBotTargets(rawQuery: string, db: Record<string, any>): BotTarget[] {
  const qNorm = normalizeAmharicBotText(rawQuery);
  if (!qNorm) return [];
  const qRaw = rawQuery.trim().toLowerCase();
  const allTargets = getAllServerBotTargets(db);

  if (/^\d{1,2}$/.test(qRaw)) {
    const idx = parseInt(qRaw, 10) - 1;
    if (idx >= 0 && idx < allTargets.length) return [allTargets[idx]];
  }

  const exactUnit = BOT_ORG_SECTORS.find(
    (u) => u.id.toLowerCase() === qRaw || u.code.toLowerCase() === qRaw
  );
  if (exactUnit) {
    return [{ kind: 'unit', id: exactUnit.id, label: exactUnit.name, code: exactUnit.code }];
  }

  const exactLabel = allTargets.filter((t) => normalizeAmharicBotText(t.label) === qNorm);
  if (exactLabel.length > 0) return exactLabel;

  if (
    qNorm === 'ዋና አዲሚን' ||
    qNorm === 'አዲሚን' ||
    qRaw === 'super admin' ||
    qRaw === 'superadmin' ||
    qRaw === 'admin'
  ) {
    return [{ kind: 'admin', id: 'super_admin', label: 'ዋና አዲሚን (Super Admin)', code: 'ADM' }];
  }

  const matches: BotTarget[] = [];
  BOT_ORG_SECTORS.forEach((u) => {
    const normName = normalizeAmharicBotText(u.name);
    const aliases = u.aliases.map((a) => normalizeAmharicBotText(a));
    if (
      normName.includes(qNorm) ||
      (normName.length >= 4 && qNorm.includes(normName)) ||
      aliases.some((a) => a.includes(qNorm) || (a.length >= 3 && qNorm.includes(a)))
    ) {
      matches.push({ kind: 'unit', id: u.id, label: u.name, code: u.code });
    }
  });

  const chapels: string[] =
    Array.isArray(db.chapels) && db.chapels.length > 0 ? db.chapels : BOT_DEFAULT_CHAPELS;
  chapels.forEach((cName, idx) => {
    const sName = String(cName);
    const normC = normalizeAmharicBotText(sName);
    if (normC.includes(qNorm) || (qNorm.length >= 3 && normC.replace(/\s*ቻፕል$/, '').includes(qNorm))) {
      matches.push({ kind: 'chapel', id: sName, label: sName, code: `C${idx + 1}` });
    }
  });

  return matches;
}

function verifyTargetPinAgainstDb(
  target: BotTarget,
  enteredPin: string,
  db: Record<string, any>
): { ok: boolean; isAdminOverride: boolean; hasConfiguredPins: boolean } {
  const pins = db?.pins;
  if (!pins || typeof pins !== 'object') {
    return { ok: false, isAdminOverride: false, hasConfiguredPins: false };
  }

  const clean = String(enteredPin || '').trim();
  if (!clean) {
    return { ok: false, isAdminOverride: false, hasConfiguredPins: true };
  }

  const adminPin = String(pins.admin || '').trim();
  if (adminPin && safeSecretEquals(clean, adminPin)) {
    return { ok: true, isAdminOverride: true, hasConfiguredPins: true };
  }

  if (target.kind === 'admin') {
    return { ok: false, isAdminOverride: false, hasConfiguredPins: Boolean(adminPin) };
  }

  if (target.kind === 'chapel') {
    const chapelPin = String(pins.chapels?.[target.id] || '').trim();
    const chapelsDeptPin = String(pins.units?.chapels_dept || '').trim();
    const ok =
      (chapelPin !== '' && safeSecretEquals(clean, chapelPin)) ||
      (chapelsDeptPin !== '' && safeSecretEquals(clean, chapelsDeptPin));
    return {
      ok,
      isAdminOverride: false,
      hasConfiguredPins: Boolean(chapelPin || chapelsDeptPin || adminPin)
    };
  }

  const unitPin = String(pins.units?.[target.id] || '').trim();
  if (unitPin && safeSecretEquals(clean, unitPin)) {
    return { ok: true, isAdminOverride: false, hasConfiguredPins: true };
  }

  if (target.id === 'children_ministry') {
    const coordPin = String(pins.childrenCoordinator || '').trim();
    const leaderPin = String(pins.leader || '').trim();
    if (
      (coordPin && safeSecretEquals(clean, coordPin)) ||
      (leaderPin && safeSecretEquals(clean, leaderPin))
    ) {
      return { ok: true, isAdminOverride: false, hasConfiguredPins: true };
    }
    const teachers: any[] = Array.isArray(db.teachers) ? db.teachers : [];
    const matchedTeacher = teachers.some((t) => {
      const tPin = String(t?.pin || '').trim();
      return tPin !== '' && safeSecretEquals(clean, tPin);
    });
    if (matchedTeacher) {
      return { ok: true, isAdminOverride: false, hasConfiguredPins: true };
    }
  }

  if (target.id === 'youth_ministry') {
    const yPin = String(pins.youthCoordinator || '').trim();
    if (yPin && safeSecretEquals(clean, yPin)) {
      return { ok: true, isAdminOverride: false, hasConfiguredPins: true };
    }
  }

  return { ok: false, isAdminOverride: false, hasConfiguredPins: true };
}

function getUnlockedInlineKeyboard(target: BotTarget): InlineKeyboardButton[][] {
  if (target.kind === 'chapel') {
    return [
      [
        { text: '🎯 ዕቅዶች', callback_data: 'sec:plans' },
        { text: '💰 ገቢ/ተሳትፎ', callback_data: 'sec:finance' }
      ],
      [
        { text: '👥 አባላት/መሪዎች', callback_data: 'sec:members' },
        { text: '📋 አጠቃላይ', callback_data: 'sec:overview' }
      ],
      [{ text: '🚪 ዝጋ / ውጣ', callback_data: 'sec:logout' }]
    ];
  }
  return [
    [
      { text: '🎯 ዕቅዶች', callback_data: 'sec:plans' },
      { text: '📋 ተግባራት', callback_data: 'sec:activities' }
    ],
    [
      { text: '💰 ገቢ እና ወጪ', callback_data: 'sec:finance' },
      { text: '👥 አባላት/መሪዎች', callback_data: 'sec:members' }
    ],
    [
      { text: '📄 ሪፖርቶች', callback_data: 'sec:submissions' },
      { text: '📊 አጠቃላይ', callback_data: 'sec:overview' }
    ],
    [{ text: '🚪 ዝጋ / ውጣ', callback_data: 'sec:logout' }]
  ];
}

function inlineSafeText(value: unknown): string {
  return escapeHtml(String(value ?? '').replace(/[\r\n]+/g, ' ').trim());
}

function getActiveYearFromDb(db: Record<string, any>): string {
  return String(
    db.activeYear ||
      (Array.isArray(db.years) && db.years.length > 0 ? db.years[db.years.length - 1] : '') ||
      '2019'
  );
}

function getSundayClassMapFromDb(db: Record<string, any>): Record<string, any[]> {
  const studentsObj = db.students;
  if (!studentsObj || typeof studentsObj !== 'object') return {};
  const activeYear = getActiveYearFromDb(db);
  if (studentsObj[activeYear] && typeof studentsObj[activeYear] === 'object' && !Array.isArray(studentsObj[activeYear])) {
    return studentsObj[activeYear] as Record<string, any[]>;
  }
  const merged: Record<string, any[]> = {};
  for (const [k, v] of Object.entries(studentsObj)) {
    if (Array.isArray(v)) {
      merged[k] = v;
    } else if (v && typeof v === 'object') {
      for (const [clsName, arr] of Object.entries(v as Record<string, unknown>)) {
        if (Array.isArray(arr)) {
          merged[clsName] = [...(merged[clsName] || []), ...arr];
        }
      }
    }
  }
  return merged;
}

function countSundayStudentsFromDb(db: Record<string, any>, chapelFilter?: string): number {
  const classMap = getSundayClassMapFromDb(db);
  let total = 0;
  const targetNorm = chapelFilter ? normalizeAmharicBotText(chapelFilter) : '';
  for (const arr of Object.values(classMap)) {
    if (!Array.isArray(arr)) continue;
    if (!targetNorm) {
      total += arr.length;
    } else {
      for (const st of arr) {
        if (normalizeAmharicBotText(String(st?.chapel || '')) === targetNorm) {
          total += 1;
        }
      }
    }
  }
  return total;
}

function sumFiscalMonthlyPayments(monthly: Record<string, any> | undefined): number {
  if (!monthly || typeof monthly !== 'object') return 0;
  let sum = 0;
  for (const v of Object.values(monthly)) {
    const n = Number(v) || 0;
    if (n > 0) sum += n;
  }
  return sum;
}

function computeUnitMetrics(unitId: string, db: Record<string, any>) {
  const ws = (db.departmentData && db.departmentData[unitId]) || {};
  const rawWsPlans: any[] = Array.isArray(ws.plans)
    ? ws.plans
    : Array.isArray(ws.annualPlans)
      ? ws.annualPlans
      : [];

  let plans: any[] = [];
  if (unitId === 'children_ministry') {
    plans = [...(Array.isArray(db.plans) ? db.plans : []), ...rawWsPlans];
  } else if (unitId === 'chapels_dept') {
    const chapelPlansMap = ws.chapelPlans && typeof ws.chapelPlans === 'object' ? ws.chapelPlans : {};
    const flatChapelPlans: any[] = [];
    for (const [cName, list] of Object.entries(chapelPlansMap)) {
      if (Array.isArray(list)) {
        list.forEach((p: any) => flatChapelPlans.push({ ...p, _chapelName: cName }));
      }
    }
    plans = [...flatChapelPlans, ...rawWsPlans];
  } else {
    plans = rawWsPlans;
  }

  const activities: any[] = Array.isArray(ws.activities)
    ? ws.activities
    : Array.isArray(ws.activityLogs)
      ? ws.activityLogs
      : [];
  const finances: any[] = Array.isArray(ws.finances)
    ? ws.finances
    : Array.isArray(ws.financialEntries)
      ? ws.financialEntries
      : [];
  const members: any[] = Array.isArray(ws.members) ? ws.members : [];
  const leaders: any[] = Array.isArray(ws.leaders) ? ws.leaders : [];
  const submissions: any[] = (Array.isArray(db.submissions) ? db.submissions : []).filter(
    (s: any) => s?.senderUnitId === unitId
  );

  let planTarget = 0;
  let planDone = 0;
  plans.forEach((p: any) => {
    planTarget += Number(p?.yearPlan) || 0;
    planDone +=
      (Number(p?.q1Done) || 0) +
      (Number(p?.q2Done) || 0) +
      (Number(p?.q3Done) || 0) +
      (Number(p?.q4Done) || 0);
  });
  const executionPct = planTarget > 0 ? Math.min(100, Math.round((planDone / planTarget) * 100)) : 0;

  let income = 0;
  let expense = 0;
  finances.forEach((f: any) => {
    const amt = Number(f?.amount) || 0;
    if (f?.type === 'ገቢ' || f?.type === 'income') income += amt;
    else if (f?.type === 'ወጪ' || f?.type === 'expense') expense += amt;
  });

  if (unitId === 'evangelism') {
    if (Array.isArray(ws.evangelismPaymentRecords)) {
      ws.evangelismPaymentRecords.forEach((r: any) => {
        income += sumFiscalMonthlyPayments(r?.monthlyPayments);
      });
    }
    if (Array.isArray(ws.evangelismDonations)) {
      ws.evangelismDonations.forEach((d: any) => {
        income += Number(d?.amount) || 0;
      });
    }
  }
  if (unitId === 'children_ministry') {
    if (Array.isArray(ws.childrenEvangelismRecords)) {
      ws.childrenEvangelismRecords.forEach((r: any) => {
        income += sumFiscalMonthlyPayments(r?.monthlyPayments);
      });
    }
    if (Array.isArray(ws.childrenCompassionRecords)) {
      ws.childrenCompassionRecords.forEach((r: any) => {
        const monthlySum = sumFiscalMonthlyPayments(r?.monthlyPayments);
        const amt = monthlySum > 0 ? monthlySum : Number(r?.amount) || 0;
        if (r?.role === 'supporter') income += amt;
        else if (r?.role === 'permanent_beneficiary' || r?.role === 'temporary_beneficiary') expense += amt;
      });
    }
  }

  return {
    ws,
    plans,
    activities,
    finances,
    members,
    leaders,
    submissions,
    planTarget,
    planDone,
    executionPct,
    income,
    expense,
    balance: income - expense
  };
}

function getPlanDoneCount(p: any): number {
  return (Number(p?.q1Done) || 0) + (Number(p?.q2Done) || 0) + (Number(p?.q3Done) || 0) + (Number(p?.q4Done) || 0);
}

function getBibleSchoolSemesterLabelAm(sem: string): string {
  if (sem === 'sem1') return '1ኛ ሰሚስተር';
  if (sem === 'sem2') return '2ኛ ሰሚስተር';
  if (sem === 'summer') return 'ክረምት / ልዩ';
  return sem || '1ኛ ሰሚስተር';
}

function getBibleSchoolProgramLabelAm(prog: string): string {
  return prog === 'diploma' ? 'ድፕሎማ (Diploma)' : 'ድግሪ (Degree)';
}

function formatServerTargetHtml(
  target: BotTarget,
  section: 'overview' | 'plans' | 'activities' | 'finance' | 'members' | 'submissions',
  cached: FirestoreCachedDb
): string {
  const db = cached.data;
  const activeYear = escapeHtml(getActiveYearFromDb(db));
  const churchMembers = cached.allMembers;
  const churchChildren: any[] = Array.isArray(db.churchChildren) ? db.churchChildren : [];
  const sundayClassMap = getSundayClassMapFromDb(db);
  const sundayTeachers: any[] = Array.isArray(db.teachers) ? db.teachers : [];
  const officialLetters: any[] = Array.isArray(db.officialLetters) ? db.officialLetters : [];
  const allSubmissions: any[] = Array.isArray(db.submissions) ? db.submissions : [];

  if (target.kind === 'admin') {
    const unitSummaries = BOT_ORG_SECTORS.map((u) => ({
      def: u,
      m: computeUnitMetrics(u.id, db)
    }));
    const totTarget = unitSummaries.reduce((a, b) => a + b.m.planTarget, 0);
    const totDone = unitSummaries.reduce((a, b) => a + b.m.planDone, 0);
    const totPct = totTarget > 0 ? Math.min(100, Math.round((totDone / totTarget) * 100)) : 0;
    const totIncome = unitSummaries.reduce((a, b) => a + b.m.income, 0);
    const totExpense = unitSummaries.reduce((a, b) => a + b.m.expense, 0);
    const totActs = unitSummaries.reduce((a, b) => a + b.m.activities.length, 0);
    const totSunday = countSundayStudentsFromDb(db);
    const hrList: any[] = Array.isArray(db.departmentData?.admin_finance?.hrRecords)
      ? db.departmentData.admin_finance.hrRecords
      : [];
    const totalPayroll = hrList.reduce((a, h) => a + (Number(h?.monthlySalary) || 0), 0);

    if (section === 'plans') {
      const out: string[] = [
        `<b>🎯 ሁሉም ዘርፎች ሙሉ የስራ ክንውን ዕቅዶች (${totPct}% · ${totDone.toLocaleString()}/${totTarget.toLocaleString()})</b>`
      ];
      unitSummaries.forEach((x) => {
        if (x.m.plans.length === 0) return;
        out.push(
          '',
          `<b>[${escapeHtml(x.def.code)}] ${escapeHtml(x.def.name)} — ${x.m.planDone.toLocaleString()}/${x.m.planTarget.toLocaleString()} (${x.m.executionPct}%) · ${x.m.plans.length} ዕቅዶች</b>`
        );
        x.m.plans.forEach((p: any, idx: number) => {
          const tVal = Number(p?.yearPlan) || 0;
          const dVal = getPlanDoneCount(p);
          const pct = tVal > 0 ? Math.min(100, Math.round((dVal / tVal) * 100)) : 0;
          const chTag = p?._chapelName ? ` [${inlineSafeText(p._chapelName)}]` : '';
          out.push(
            `${idx + 1}.${chTag} ${inlineSafeText(p?.task || 'ዕቅድ')} — ${dVal.toLocaleString()}/${tVal.toLocaleString()} (${pct}%)`
          );
        });
      });
      if (out.length === 1) out.push('• የተመዘገበ ዕቅድ የለም።');
      return out.join('\n');
    }

    if (section === 'activities') {
      const out: string[] = [`<b>📋 የሁሉም ዘርፎች ሙሉ የተከናወኑ ተግባራት (ጠቅላላ ${totActs})</b>`];
      unitSummaries.forEach((x) => {
        if (x.m.activities.length === 0) return;
        out.push('', `<b>[${escapeHtml(x.def.code)}] ${escapeHtml(x.def.name)} (${x.m.activities.length})</b>`);
        x.m.activities.forEach((a: any, idx: number) => {
          const parts: string[] = [
            `${idx + 1}. <b>${inlineSafeText(a?.title || 'ተግባር')}</b> (${inlineSafeText(a?.date || '-')})`,
            inlineSafeText(a?.status || '')
          ];
          if (a?.participantsCount) parts.push(`${Number(a.participantsCount).toLocaleString()} ተሳታፊ`);
          if (a?.locationOrGroup) parts.push(`ቦታ: ${inlineSafeText(a.locationOrGroup)}`);
          if (a?.summary) parts.push(`— ${inlineSafeText(a.summary)}`);
          out.push(parts.join(' · '));
        });
      });
      if (out.length === 1) out.push('• የተመዘገበ ተግባር የለም።');
      return out.join('\n');
    }

    if (section === 'finance') {
      const out: string[] = [
        `<b>💰 ሙሉ የቤተ ክርስቲያን ፋይናንስ ሪፖርት</b>`,
        `• ጠቅላላ ገቢ፦ <b>${totIncome.toLocaleString()} ብር</b>`,
        `• ጠቅላላ ወጪ፦ <b>${totExpense.toLocaleString()} ብር</b>`,
        `• የተጣራ ቀሪ ሂሳብ፦ <b>${(totIncome - totExpense).toLocaleString()} ብር</b>`
      ];
      unitSummaries.forEach((x) => {
        if (x.m.income === 0 && x.m.expense === 0 && x.m.finances.length === 0) return;
        out.push(
          '',
          `<b>[${escapeHtml(x.def.code)}] ${escapeHtml(x.def.name)}</b> — ገቢ ${x.m.income.toLocaleString()} | ወጪ ${x.m.expense.toLocaleString()} | ቀሪ ${x.m.balance.toLocaleString()} ብር`
        );
        x.m.finances.forEach((f: any, idx: number) => {
          const typ = f?.type === 'ገቢ' || f?.type === 'income' ? 'ገቢ' : 'ወጪ';
          out.push(
            `  ${idx + 1}. [${typ}] ${inlineSafeText(f?.category || '')} — ${(Number(f?.amount) || 0).toLocaleString()} ብር (${inlineSafeText(f?.date || '-')})${f?.description ? ` · ${inlineSafeText(f.description)}` : ''}`
          );
        });
      });
      return out.join('\n');
    }

    if (section === 'members') {
      const chapels: string[] =
        Array.isArray(db.chapels) && db.chapels.length > 0 ? db.chapels : BOT_DEFAULT_CHAPELS;
      const out: string[] = [
        `<b>👥 ሙሉ የቤተ ክርስቲያን አባላት፣ ልጆች፣ ተማሪዎች እና አገልጋዮች</b>`,
        `• የቤ/ክ ዋና አባላት (Master Registry)፦ <b>${cached.totalMembers.toLocaleString()}</b>`,
        `• የቤ/ክ ልጆች (0–14)፦ <b>${churchChildren.length.toLocaleString()}</b>`,
        `• የሰንበት ት/ቤት ተማሪዎች፦ <b>${totSunday.toLocaleString()}</b> | መምህራን፦ <b>${sundayTeachers.length}</b>`,
        `• የHR አገልጋዮች፦ <b>${hrList.length}</b> (ወርሃዊ ደመወዝ: <b>${totalPayroll.toLocaleString()} ብር</b>)`,
        '',
        `<b>⛪ በየቻፕሉ የአባላት እና ልጆች ስርጭት (${chapels.length})፦</b>`
      ];
      chapels.forEach((cName, idx) => {
        const normC = normalizeAmharicBotText(String(cName));
        const mCnt = cached.membersByChapel[normC] || 0;
        const chCnt = churchChildren.filter(
          (ch: any) => normalizeAmharicBotText(String(ch?.chapel || '')) === normC
        ).length;
        const ssCnt = countSundayStudentsFromDb(db, String(cName));
        out.push(
          `${idx + 1}. ${escapeHtml(String(cName))} — አባላት ${mCnt.toLocaleString()} · ልጆች ${chCnt.toLocaleString()} · ሰንበት ${ssCnt.toLocaleString()}`
        );
      });
      if (Object.keys(sundayClassMap).length > 0) {
        out.push('', `<b>📚 የሰንበት ት/ቤት ክፍሎች እና ተማሪዎች፦</b>`);
        Object.entries(sundayClassMap).forEach(([cls, arr]) => {
          out.push(`• ${inlineSafeText(cls)}፦ ${Array.isArray(arr) ? arr.length : 0} ተማሪዎች`);
        });
      }
      if (hrList.length > 0) {
        out.push('', `<b>💼 የሰው ኃይል (HR) ሙሉ ዝርዝር (${hrList.length})፦</b>`);
        hrList.forEach((h: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(h?.name || '')} — ${inlineSafeText(h?.roleTitle || h?.position || h?.category || '')} · ደመወዝ ${(Number(h?.monthlySalary) || 0).toLocaleString()} ብር${h?.phone ? ` · ${inlineSafeText(h.phone)}` : ''}`
          );
        });
      }
      out.push('', `<b>🏛 በየዘርፉ የተመዘገቡ አባላትና መሪዎች፦</b>`);
      unitSummaries.forEach((x) => {
        if (x.m.members.length === 0 && x.m.leaders.length === 0) return;
        out.push(
          `• [${escapeHtml(x.def.code)}] ${escapeHtml(x.def.name)} — አባላት ${x.m.members.length} | መሪዎች ${x.m.leaders.length}`
        );
      });
      return out.join('\n');
    }

    if (section === 'submissions') {
      const out: string[] = [`<b>📄 የቀረቡ ሪፖርቶች እና ይፋዊ ደብዳቤዎች</b>`];
      out.push('', `<b>1) የቀረቡ ሪፖርቶች (${allSubmissions.length})፦</b>`);
      if (allSubmissions.length === 0) {
        out.push('• የቀረበ ሪፖርት የለም።');
      } else {
        allSubmissions.forEach((s: any, i: number) => {
          out.push(
            `${i + 1}. [${inlineSafeText(s?.senderUnitName || '')}] <b>${inlineSafeText(s?.title || '')}</b> (${inlineSafeText(s?.period || s?.year || '')}) — ${inlineSafeText(s?.status || '')}${s?.summaryText ? `\n   ${inlineSafeText(s.summaryText)}` : ''}`
          );
        });
      }
      out.push('', `<b>2) ይፋዊ የቤተ ክርስቲያን ደብዳቤዎች (${officialLetters.length})፦</b>`);
      if (officialLetters.length === 0) {
        out.push('• የተመዘገበ ደብዳቤ የለም።');
      } else {
        officialLetters.forEach((ltr: any, i: number) => {
          out.push(
            `${i + 1}. [${inlineSafeText(ltr?.letterNumber || '-')}] ${inlineSafeText(ltr?.subjectName || '')} — ${inlineSafeText(ltr?.letterSubjectLine || ltr?.letterType || '')} (${inlineSafeText(ltr?.issueDate || '')})`
          );
        });
      }
      return out.join('\n');
    }

    // Admin overview: full KPI + ALL 18 sectors breakdown + ALL chapels
    const out: string[] = [
      `<b>🛡 ዋና አዲሚን — የተረጋገጠ ሙሉ መረጃ (${activeYear} ዓ/ም)</b>`,
      `• አባላት፦ <b>${cached.totalMembers.toLocaleString()}</b> | ልጆች (0–14)፦ <b>${churchChildren.length.toLocaleString()}</b> | ሰንበት ተማሪ፦ <b>${totSunday.toLocaleString()}</b>`,
      `• አጠቃላይ የስራ ክንውን፦ <b>${totPct}%</b> (${totDone.toLocaleString()}/${totTarget.toLocaleString()})`,
      `• ተግባራት፦ <b>${totActs}</b> | የቀረቡ ሪፖርቶች፦ <b>${allSubmissions.length}</b> | ደብዳቤዎች፦ <b>${officialLetters.length}</b>`,
      `• ጠቅላላ ገቢ፦ <b>${totIncome.toLocaleString()} ብር</b> | ወጪ፦ <b>${totExpense.toLocaleString()} ብር</b> | የተጣራ ቀሪ፦ <b>${(totIncome - totExpense).toLocaleString()} ብር</b>`,
      '',
      `<b>🏛 የሁሉም ዘርፎች ዝርዝር ሁኔታ (${unitSummaries.length})፦</b>`
    ];
    unitSummaries.forEach((x, idx) => {
      out.push(
        `${idx + 1}. <b>[${escapeHtml(x.def.code)}] ${escapeHtml(x.def.name)}</b> — ዕቅድ ${x.m.executionPct}% (${x.m.planDone}/${x.m.planTarget}) · ተግባር ${x.m.activities.length} · ገቢ ${x.m.income.toLocaleString()} · ወጪ ${x.m.expense.toLocaleString()} ብር`
      );
    });
    out.push('', 'ሙሉ የእያንዳንዱን ክፍል ዝርዝር ለማየት ከታች ያሉትን አዝራሮች ይጫኑ።');
    return out.join('\n');
  }

  if (target.kind === 'chapel') {
    const chapelsWs = (db.departmentData && db.departmentData.chapels_dept) || {};
    const cPlans: any[] = chapelsWs.chapelPlans?.[target.id] || [];
    const targetNorm = normalizeAmharicBotText(target.id);
    const cLeaders: any[] = (Array.isArray(chapelsWs.chapelLeaders) ? chapelsWs.chapelLeaders : []).filter(
      (l: any) => normalizeAmharicBotText(String(l?.chapel || '')) === targetNorm
    );
    const cTarget = cPlans.reduce((a, p) => a + (Number(p?.yearPlan) || 0), 0);
    const cDone = cPlans.reduce((a, p) => a + getPlanDoneCount(p), 0);
    const cPct = cTarget > 0 ? Math.min(100, Math.round((cDone / cTarget) * 100)) : 0;
    const chapelMembers = churchMembers.filter(
      (mem: any) => normalizeAmharicBotText(String(mem?.chapel || '')) === targetNorm
    );
    const chapelChildren = churchChildren.filter(
      (ch: any) => normalizeAmharicBotText(String(ch?.chapel || '')) === targetNorm
    );
    const cSunday = countSundayStudentsFromDb(db, target.id);

    const evgPayList: any[] = (Array.isArray(db.departmentData?.evangelism?.evangelismPaymentRecords)
      ? db.departmentData.evangelism.evangelismPaymentRecords
      : []
    ).filter((r: any) => normalizeAmharicBotText(String(r?.chapel || '')) === targetNorm);
    const evgTotal = evgPayList.reduce((a, r) => a + sumFiscalMonthlyPayments(r?.monthlyPayments), 0);

    const chEvgList: any[] = (Array.isArray(db.departmentData?.children_ministry?.childrenEvangelismRecords)
      ? db.departmentData.children_ministry.childrenEvangelismRecords
      : []
    ).filter((r: any) => normalizeAmharicBotText(String(r?.chapel || '')) === targetNorm);
    const chEvgTotal = chEvgList.reduce((a, r) => a + sumFiscalMonthlyPayments(r?.monthlyPayments), 0);

    if (section === 'plans') {
      const lines = cPlans.map(
        (p: any, i: number) => {
          const tVal = Number(p?.yearPlan) || 0;
          const dVal = getPlanDoneCount(p);
          const pct = tVal > 0 ? Math.min(100, Math.round((dVal / tVal) * 100)) : 0;
          return `${i + 1}. ${inlineSafeText(p?.task || '')} — ${dVal.toLocaleString()}/${tVal.toLocaleString()} (${pct}%)`;
        }
      );
      return [
        `<b>🎯 የ${escapeHtml(target.label)} ሙሉ የስራ ክንውን ዕቅዶች (${cPlans.length})</b>`,
        `• አጠቃላይ ክንውን፦ <b>${cDone.toLocaleString()}/${cTarget.toLocaleString()} (${cPct}%)</b>`,
        '',
        ...(lines.length ? lines : ['• የተመዘገበ የቻፕል ዕቅድ የለም።'])
      ].join('\n');
    }

    if (section === 'finance') {
      const out: string[] = [
        `<b>💰 የ${escapeHtml(target.label)} የተሳትፎ ገቢ ሙሉ መረጃ</b>`,
        `• የቻፕሉ ዕቅድ አፈጻጸም፦ <b>${cPct}%</b>`,
        `• የወንጌል አባላት ተሳትፎ ክፍያ፦ <b>${evgTotal.toLocaleString()} ብር</b> (${evgPayList.length} መዝገቦች)`,
        `• የልጆች ወንጌል ተሳትፎ ገቢ፦ <b>${chEvgTotal.toLocaleString()} ብር</b> (${chEvgList.length} መዝገቦች)`
      ];
      if (evgPayList.length > 0) {
        out.push('', `<b>የወንጌል ተሳትፎ ከፋይ አባላት (${evgPayList.length})፦</b>`);
        evgPayList.forEach((r: any, idx: number) => {
          out.push(`${idx + 1}. ${inlineSafeText(r?.name || '')} — ${sumFiscalMonthlyPayments(r?.monthlyPayments).toLocaleString()} ብር`);
        });
      }
      if (chEvgList.length > 0) {
        out.push('', `<b>የልጆች ወንጌል ተሳትፎ ከፋዮች (${chEvgList.length})፦</b>`);
        chEvgList.forEach((r: any, idx: number) => {
          out.push(`${idx + 1}. ${inlineSafeText(r?.name || '')} — ${sumFiscalMonthlyPayments(r?.monthlyPayments).toLocaleString()} ብር`);
        });
      }
      return out.join('\n');
    }

    if (section === 'members') {
      const out: string[] = [
        `<b>👥 የ${escapeHtml(target.label)} ሙሉ አባላት፣ ልጆች እና መሪዎች</b>`,
        `• የቤ/ክ አባላት፦ <b>${chapelMembers.length.toLocaleString()}</b>`,
        `• ልጆች (0–14)፦ <b>${chapelChildren.length.toLocaleString()}</b>`,
        `• የሰንበት ት/ቤት ተማሪዎች፦ <b>${cSunday.toLocaleString()}</b>`,
        '',
        `<b>የቻፕሉ መሪዎች (${cLeaders.length})፦</b>`
      ];
      if (cLeaders.length === 0) out.push('• ምንም መሪ አልተመዘገበም');
      else {
        cLeaders.forEach((l: any, i: number) => {
          out.push(`${i + 1}. ${inlineSafeText(l?.name || '')} (${inlineSafeText(l?.category || '')})${l?.phone ? ` · ${inlineSafeText(l.phone)}` : ''}`);
        });
      }
      if (chapelMembers.length > 0) {
        out.push('', `<b>የቤ/ክ አባላት ሙሉ ስም ዝርዝር (${chapelMembers.length})፦</b>`);
        chapelMembers.forEach((mem: any, i: number) => {
          out.push(
            `${i + 1}. ${inlineSafeText(mem?.memberCode ? `[${mem.memberCode}] ` : '')}${inlineSafeText(mem?.name || '')}${mem?.gender ? ` (${inlineSafeText(mem.gender)})` : ''}${mem?.phone ? ` · ${inlineSafeText(mem.phone)}` : ''}`
          );
        });
      }
      if (chapelChildren.length > 0) {
        out.push('', `<b>የቻፕሉ ልጆች (0–14) ሙሉ ስም ዝርዝር (${chapelChildren.length})፦</b>`);
        chapelChildren.forEach((ch: any, i: number) => {
          out.push(`${i + 1}. ${inlineSafeText(ch?.name || '')} (${inlineSafeText(ch?.gender || '')}${ch?.age ? ` · ${ch.age} ዓመት` : ''})`);
        });
      }
      return out.join('\n');
    }

    return [
      `<b>⛪ ${escapeHtml(target.label)} — የተረጋገጠ ሙሉ መረጃ (${activeYear} ዓ/ም)</b>`,
      `• የቤ/ክ አባላት፦ <b>${chapelMembers.length.toLocaleString()}</b> | ልጆች፦ <b>${chapelChildren.length.toLocaleString()}</b> | ሰንበት፦ <b>${cSunday.toLocaleString()}</b>`,
      `• የስራ ክንውን፦ <b>${cPct}%</b> (${cDone.toLocaleString()}/${cTarget.toLocaleString()} · ${cPlans.length} ዕቅዶች)`,
      `• የወንጌል ተሳትፎ ገቢ፦ <b>${evgTotal.toLocaleString()} ብር</b> | የልጆች ገቢ፦ <b>${chEvgTotal.toLocaleString()} ብር</b>`,
      `• የቻፕል መሪዎች፦ <b>${cLeaders.length}</b>`,
      '',
      'ሙሉ ዝርዝሩን ለማየት ከታች ያሉትን አዝራሮች ይጫኑ።'
    ].join('\n');
  }

  // Organizational Sector Unit
  const m = computeUnitMetrics(target.id, db);
  const completedActs = m.activities.filter(
    (a: any) => a?.status === 'ተጠናቋል' || a?.status === 'completed'
  ).length;

  if (section === 'plans') {
    const lines = m.plans.map((p: any, i: number) => {
      const tVal = Number(p?.yearPlan) || 0;
      const dVal = getPlanDoneCount(p);
      const pct = tVal > 0 ? Math.min(100, Math.round((dVal / tVal) * 100)) : 0;
      const prefix = p?._chapelName ? `[${inlineSafeText(p._chapelName)}] ` : '';
      return `${i + 1}. ${prefix}${inlineSafeText(p?.task || '')} — ${dVal.toLocaleString()}/${tVal.toLocaleString()} (${pct}%)${p?.role ? ` · ${inlineSafeText(p.role)}` : ''}`;
    });
    return [
      `<b>🎯 [${escapeHtml(target.code)}] ${escapeHtml(target.label)} — ሙሉ የስራ ክንውን ዕቅዶች (${m.plans.length})</b>`,
      `አጠቃላይ አፈጻጸም፦ <b>${m.planDone.toLocaleString()}/${m.planTarget.toLocaleString()} (${m.executionPct}%)</b>`,
      '',
      ...(lines.length ? lines : ['• የተመዘገበ ዕቅድ የለም።'])
    ].join('\n');
  }

  if (section === 'activities') {
    const out: string[] = [
      `<b>📋 [${escapeHtml(target.code)}] ${escapeHtml(target.label)} — ሙሉ የተከናወኑ ተግባራት (${m.activities.length})</b>`
    ];
    if (m.activities.length === 0) {
      out.push('• የተመዘገበ ተግባር የለም።');
    } else {
      m.activities.forEach((a: any, i: number) => {
        const parts = [
          `${i + 1}. <b>${inlineSafeText(a?.title || '')}</b> (${inlineSafeText(a?.date || '-')})`,
          inlineSafeText(a?.status || '')
        ];
        if (a?.category) parts.push(inlineSafeText(a.category));
        if (a?.participantsCount) parts.push(`${Number(a.participantsCount).toLocaleString()} ተሳታፊ`);
        if (a?.summary) parts.push(`— ${inlineSafeText(a.summary)}`);
        out.push(parts.join(' · '));
      });
    }
    if (target.id === 'evangelism') {
      const mReps: any[] = Array.isArray(m.ws.missionaryReports) ? m.ws.missionaryReports : [];
      out.push('', `<b>🌍 የሚሽነሪ ሩብ ዓመት ሪፖርቶች (${mReps.length})፦</b>`);
      if (mReps.length === 0) out.push('• የተመዘገበ የሚሽነሪ ሪፖርት የለም።');
      else {
        mReps.forEach((mr: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(mr?.missionaryName || mr?.name || '')} (${inlineSafeText(mr?.missionField || mr?.chapel || '')}) · ${inlineSafeText(mr?.year || '')}`
          );
        });
      }
    }
    return out.join('\n');
  }

  if (section === 'finance') {
    const out: string[] = [
      `<b>💰 [${escapeHtml(target.code)}] ${escapeHtml(target.label)} — ሙሉ የገቢ እና ወጪ መረጃ</b>`,
      `• ጠቅላላ ገቢ፦ <b>${m.income.toLocaleString()} ብር</b>`,
      `• ጠቅላላ ወጪ፦ <b>${m.expense.toLocaleString()} ብር</b>`,
      `• ቀሪ ሂሳብ፦ <b>${m.balance.toLocaleString()} ብር</b>`,
      ''
    ];
    if (m.finances.length === 0) {
      out.push('• የተመዘገበ መደበኛ የፋይናንስ ዝውውር የለም።');
    } else {
      out.push(`<b>የገቢ እና ወጪ መዝገብ (${m.finances.length})፦</b>`);
      m.finances.forEach((f: any, i: number) => {
        const typ = f?.type === 'ገቢ' || f?.type === 'income' ? 'ገቢ' : 'ወጪ';
        out.push(
          `${i + 1}. [${typ}] ${inlineSafeText(f?.category || '')} — <b>${(Number(f?.amount) || 0).toLocaleString()} ብር</b> (${inlineSafeText(f?.date || '-')})${f?.description ? ` · ${inlineSafeText(f.description)}` : ''}${f?.receiptOrRef ? ` · ደረሰኝ ${inlineSafeText(f.receiptOrRef)}` : ''}`
        );
      });
    }

    if (target.id === 'bible_school') {
      const fees: any[] = Array.isArray(m.ws.bibleSchoolFeeDecisions) ? m.ws.bibleSchoolFeeDecisions : [];
      out.push('', `<b>📜 የሰሚስተር ክፍያ ውሳኔዎች (${fees.length})፦</b>`);
      if (fees.length === 0) out.push('• የተመዘገበ የክፍያ ውሳኔ የለም።');
      else {
        fees.forEach((fd: any, i: number) => {
          const tuition = Number(fd?.tuitionAmount) || 0;
          const reg = Number(fd?.registrationFee) || 0;
          const books = Number(fd?.bookAndExamFee) || 0;
          const tot = tuition + reg + books;
          out.push(
            `${i + 1}. <b>${inlineSafeText(fd?.year || '')} ${getBibleSchoolSemesterLabelAm(String(fd?.semester || ''))} (${getBibleSchoolProgramLabelAm(String(fd?.program || ''))})</b> — ጠቅላላ <b>${tot.toLocaleString()} ብር</b> (ትምህርት ${tuition.toLocaleString()} + ምዝገባ ${reg.toLocaleString()} + መጽሐፍ/ፈተና ${books.toLocaleString()})${fd?.dueDate ? ` · የመጨረሻ ቀን ${inlineSafeText(fd.dueDate)}` : ''}${fd?.decisionRef ? ` · ቁጥር ${inlineSafeText(fd.decisionRef)}` : ''}${fd?.approvedBy ? ` · ያጸደቀው ${inlineSafeText(fd.approvedBy)}` : ''}${fd?.decisionNotes ? ` · መመሪያ: ${inlineSafeText(fd.decisionNotes)}` : ''}`
          );
        });
      }
    } else if (target.id === 'evangelism') {
      const evgPays: any[] = Array.isArray(m.ws.evangelismPaymentRecords) ? m.ws.evangelismPaymentRecords : [];
      if (evgPays.length > 0) {
        out.push('', `<b>የወንጌል አባላት ተሳትፎ ክፍያ ዝርዝር (${evgPays.length})፦</b>`);
        evgPays.forEach((r: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(r?.name || '')}${r?.chapel ? ` (${inlineSafeText(r.chapel)})` : ''} — ${sumFiscalMonthlyPayments(r?.monthlyPayments).toLocaleString()} ብር`
          );
        });
      }
    } else if (target.id === 'children_ministry') {
      const chEvg: any[] = Array.isArray(m.ws.childrenEvangelismRecords) ? m.ws.childrenEvangelismRecords : [];
      const chCmp: any[] = Array.isArray(m.ws.childrenCompassionRecords) ? m.ws.childrenCompassionRecords : [];
      if (chEvg.length > 0) {
        out.push('', `<b>በልጆች የወንጌል አባልነት ተሳትፎ ክፍያ (${chEvg.length})፦</b>`);
        chEvg.forEach((r: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(r?.name || '')}${r?.chapel ? ` (${inlineSafeText(r.chapel)})` : ''} — ${sumFiscalMonthlyPayments(r?.monthlyPayments).toLocaleString()} ብር`
          );
        });
      }
      if (chCmp.length > 0) {
        out.push('', `<b>በልጆች የፍቅርና ርኅራሄ መዝገብ (${chCmp.length})፦</b>`);
        chCmp.forEach((r: any, idx: number) => {
          const ms = sumFiscalMonthlyPayments(r?.monthlyPayments);
          const amt = ms > 0 ? ms : Number(r?.amount) || 0;
          const roleLbl =
            r?.role === 'supporter'
              ? 'ደጋፊ/ለጋሽ'
              : r?.role === 'permanent_beneficiary'
                ? 'ቋሚ ተረጂ'
                : 'ጊዜያዊ ተረጂ';
          out.push(`${idx + 1}. [${roleLbl}] ${inlineSafeText(r?.name || '')} — ${amt.toLocaleString()} ብር`);
        });
      }
    } else if (target.id === 'admin_finance') {
      const hr: any[] = Array.isArray(m.ws.hrRecords) ? m.ws.hrRecords : [];
      if (hr.length > 0) {
        out.push('', `<b>💼 የሰራተኞች እና አገልጋዮች ወርሃዊ ደመወዝ (${hr.length})፦</b>`);
        hr.forEach((h: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(h?.name || '')} — ${(Number(h?.monthlySalary) || 0).toLocaleString()} ብር/ወር (${inlineSafeText(h?.roleTitle || h?.position || h?.category || '')})`
          );
        });
      }
      const assets: any[] = Array.isArray(m.ws.assetRecords) ? m.ws.assetRecords : [];
      if (assets.length > 0) {
        out.push('', `<b>🏢 የቤተ ክርስቲያን ንብረቶች ዝርዝር (${assets.length})፦</b>`);
        assets.forEach((a: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(a?.name || a?.itemName || '')} — ብዛት ${Number(a?.quantity) || 1} · ግምት ${(Number(a?.estimatedValue) || 0).toLocaleString()} ብር (${inlineSafeText(a?.condition || a?.status || '')})`
          );
        });
      }
    }
    return out.join('\n');
  }

  if (section === 'members') {
    const out: string[] = [
      `<b>👥 [${escapeHtml(target.code)}] ${escapeHtml(target.label)} — ሙሉ አባላት፣ ተማሪዎች እና መሪዎች</b>`,
      `• የተመዘገቡ የዘርፉ አባላት፦ <b>${m.members.length.toLocaleString()}</b>`,
      '',
      `<b>የዘርፉ መሪዎች (${m.leaders.length})፦</b>`
    ];
    if (m.leaders.length === 0) out.push('• የተመዘገበ መሪ የለም።');
    else {
      m.leaders.forEach((l: any, i: number) => {
        out.push(
          `${i + 1}. ${inlineSafeText(l?.name || '')} — ${inlineSafeText(l?.roleTitle || l?.position || '')}${l?.phone ? ` · ${inlineSafeText(l.phone)}` : ''}`
        );
      });
    }

    if (m.members.length > 0) {
      out.push('', `<b>የዘርፉ አባላት ሙሉ ዝርዝር (${m.members.length})፦</b>`);
      m.members.forEach((mem: any, i: number) => {
        out.push(
          `${i + 1}. ${inlineSafeText(mem?.name || '')}${mem?.gender ? ` (${inlineSafeText(mem.gender)})` : ''}${mem?.roleOrClass ? ` — ${inlineSafeText(mem.roleOrClass)}` : ''}${mem?.phone ? ` · ${inlineSafeText(mem.phone)}` : ''}`
        );
      });
    }

    if (target.id === 'bible_school') {
      const bs: any[] = Array.isArray(m.ws.bibleSchoolStudents) ? m.ws.bibleSchoolStudents : [];
      const bt: any[] = Array.isArray(m.ws.bibleSchoolTeachers) ? m.ws.bibleSchoolTeachers : [];
      const degList = bs.filter((s: any) => s?.program === 'degree');
      const dipList = bs.filter((s: any) => s?.program !== 'degree');
      out.push('', `<b>🎓 የድግሪ ተማሪዎች ዝርዝር (${degList.length})፦</b>`);
      if (degList.length === 0) out.push('• የድግሪ ተማሪ የለም።');
      else {
        degList.forEach((st: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(st?.studentCode ? `[${st.studentCode}] ` : '')}${inlineSafeText(st?.name || '')} (${inlineSafeText(st?.yearLevel || '')} · ${getBibleSchoolSemesterLabelAm(String(st?.semester || ''))}) · የተከፈለ ${(Number(st?.paidAmount) || 0).toLocaleString()} ብር${st?.status ? ` · ${inlineSafeText(st.status)}` : ''}`
          );
        });
      }
      out.push('', `<b>📘 የድፕሎማ ተማሪዎች ዝርዝር (${dipList.length})፦</b>`);
      if (dipList.length === 0) out.push('• የድፕሎማ ተማሪ የለም።');
      else {
        dipList.forEach((st: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(st?.studentCode ? `[${st.studentCode}] ` : '')}${inlineSafeText(st?.name || '')} (${inlineSafeText(st?.yearLevel || '')} · ${getBibleSchoolSemesterLabelAm(String(st?.semester || ''))}) · የተከፈለ ${(Number(st?.paidAmount) || 0).toLocaleString()} ብር${st?.status ? ` · ${inlineSafeText(st.status)}` : ''}`
          );
        });
      }
      out.push('', `<b>👩‍🏫 የትምህርት ቤት መምህራን ፕሮፋይል (${bt.length})፦</b>`);
      if (bt.length === 0) out.push('• የተመዘገበ መምህር የለም።');
      else {
        bt.forEach((tch: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(tch?.name || '')} (${inlineSafeText(tch?.qualification || '')}) · ኮርሶች: ${inlineSafeText(tch?.coursesTaught || '-')}${tch?.phone ? ` · ${inlineSafeText(tch.phone)}` : ''}`
          );
        });
      }
    } else if (target.id === 'children_ministry') {
      const totSunday = countSundayStudentsFromDb(db);
      out.push(
        '',
        `• የቤ/ክ ልጆች (0–14)፦ <b>${churchChildren.length.toLocaleString()}</b>`,
        `• የሰንበት ት/ቤት ተማሪዎች፦ <b>${totSunday.toLocaleString()}</b> | መምህራን፦ <b>${sundayTeachers.length}</b>`
      );
      if (sundayTeachers.length > 0) {
        out.push('', `<b>የሰንበት ት/ቤት መምህራን (${sundayTeachers.length})፦</b>`);
        sundayTeachers.forEach((st: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(st?.name || '')}${st?.assignedClass ? ` — ${inlineSafeText(st.assignedClass)}` : ''}${st?.phone ? ` · ${inlineSafeText(st.phone)}` : ''}`
          );
        });
      }
      if (Object.keys(sundayClassMap).length > 0) {
        out.push('', `<b>የሰንበት ት/ቤት ክፍሎች እና ተማሪዎች፦</b>`);
        Object.entries(sundayClassMap).forEach(([cls, arr]) => {
          out.push(`• ${inlineSafeText(cls)} (${Array.isArray(arr) ? arr.length : 0} ተማሪዎች)`);
        });
      }
      if (churchChildren.length > 0) {
        out.push('', `<b>የቤ/ክ ልጆች (0–14) ዝርዝር (${churchChildren.length})፦</b>`);
        churchChildren.forEach((ch: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(ch?.name || '')} (${inlineSafeText(ch?.gender || '')}${ch?.age ? ` · ${ch.age} ዓመት` : ''})${ch?.chapel ? ` — ${inlineSafeText(ch.chapel)}` : ''}`
          );
        });
      }
    } else if (target.id === 'admin_finance') {
      const hr: any[] = Array.isArray(m.ws.hrRecords) ? m.ws.hrRecords : [];
      out.push('', `<b>💼 የሙሉ/ከፊል ጊዜ አገልጋዮች (HR) ዝርዝር (${hr.length})፦</b>`);
      if (hr.length === 0) out.push('• የተመዘገበ የHR መዝገብ የለም።');
      else {
        hr.forEach((h: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(h?.name || '')} — ${inlineSafeText(h?.position || h?.category || '')} · ደመወዝ ${(Number(h?.monthlySalary) || 0).toLocaleString()} ብር${h?.phone ? ` · ${inlineSafeText(h.phone)}` : ''}`
          );
        });
      }
    } else if (target.id === 'evangelism') {
      const mis: any[] = Array.isArray(m.ws.missionaryRecords) ? m.ws.missionaryRecords : [];
      out.push('', `<b>🌍 የሚሽነሪዎች ሙሉ ዝርዝር (${mis.length})፦</b>`);
      if (mis.length === 0) out.push('• የተመዘገበ ሚሽነሪ የለም።');
      else {
        mis.forEach((mr: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(mr?.name || '')} (${inlineSafeText(mr?.scope || '')}) — ${inlineSafeText(mr?.missionField || '')} · ድጋፍ ${(Number(mr?.monthlySupportAmount) || 0).toLocaleString()} ብር${mr?.phone ? ` · ${inlineSafeText(mr.phone)}` : ''}`
          );
        });
      }
    } else if (target.id === 'love_compassion') {
      const bens: any[] = Array.isArray(m.ws.beneficiaryRecords) ? m.ws.beneficiaryRecords : [];
      out.push('', `<b>🤝 የቋሚና ጊዜያዊ ተረጂዎች ሙሉ ዝርዝር (${bens.length})፦</b>`);
      if (bens.length === 0) out.push('• የተመዘገበ ተረጂ የለም።');
      else {
        bens.forEach((b: any, idx: number) => {
          out.push(
            `${idx + 1}. ${inlineSafeText(b?.name || '')} (${b?.supportType === 'permanent' ? 'ቋሚ' : 'ጊዜያዊ'}) — ${inlineSafeText(b?.aidCategory || '')} · ${(Number(b?.monthlyAidAmount) || 0).toLocaleString()} ብር${b?.chapel ? ` · ${inlineSafeText(b.chapel)}` : ''}`
          );
        });
      }
    } else if (target.id === 'chapels_dept') {
      const cLeadersAll: any[] = Array.isArray(m.ws.chapelLeaders) ? m.ws.chapelLeaders : [];
      const chapels: string[] =
        Array.isArray(db.chapels) && db.chapels.length > 0 ? db.chapels : BOT_DEFAULT_CHAPELS;
      out.push('', `<b>⛪ የ10ሩ ቻፕሎች አባላት እና መሪዎች (${chapels.length})፦</b>`);
      chapels.forEach((cName, idx) => {
        const nC = normalizeAmharicBotText(String(cName));
        const mCnt = cached.membersByChapel[nC] || 0;
        const lCnt = cLeadersAll.filter((l: any) => normalizeAmharicBotText(String(l?.chapel || '')) === nC).length;
        out.push(`${idx + 1}. ${escapeHtml(String(cName))} — አባላት ${mCnt.toLocaleString()} · መሪዎች ${lCnt}`);
      });
    }

    return out.join('\n');
  }

  if (section === 'submissions') {
    const out: string[] = [
      `<b>📄 [${escapeHtml(target.code)}] ${escapeHtml(target.label)} — ሙሉ የቀረቡ ሪፖርቶች (${m.submissions.length})</b>`
    ];
    if (m.submissions.length === 0) {
      out.push('• የቀረበ ሪፖርት የለም።');
    } else {
      m.submissions.forEach((s: any, i: number) => {
        out.push(
          `${i + 1}. <b>${inlineSafeText(s?.title || '')}</b> (${inlineSafeText(s?.period || s?.year || '')}) — ${inlineSafeText(s?.status || '')}${s?.summaryText ? `\n   ${inlineSafeText(s.summaryText)}` : ''}`
        );
      });
    }
    if (target.id === 'elders_council' || target.id === 'spiritual_council' || target.id === 'admin_finance') {
      out.push('', `<b>✉️ ይፋዊ የቤተ ክርስቲያን ደብዳቤዎች (${officialLetters.length})፦</b>`);
      if (officialLetters.length === 0) out.push('• የተመዘገበ ደብዳቤ የለም።');
      else {
        officialLetters.forEach((ltr: any, idx: number) => {
          out.push(
            `${idx + 1}. [${inlineSafeText(ltr?.letterNumber || '-')}] ${inlineSafeText(ltr?.subjectName || '')} — ${inlineSafeText(ltr?.letterSubjectLine || ltr?.letterType || '')} (${inlineSafeText(ltr?.issueDate || '')})`
          );
        });
      }
    }
    return out.join('\n');
  }

  // Default: Sector Overview
  const extraOverview: string[] = [];
  if (target.id === 'bible_school') {
    const bs: any[] = Array.isArray(m.ws.bibleSchoolStudents) ? m.ws.bibleSchoolStudents : [];
    const bt: any[] = Array.isArray(m.ws.bibleSchoolTeachers) ? m.ws.bibleSchoolTeachers : [];
    const fees: any[] = Array.isArray(m.ws.bibleSchoolFeeDecisions) ? m.ws.bibleSchoolFeeDecisions : [];
    extraOverview.push(`• ተማሪዎች፦ <b>${bs.length}</b> | መምህራን፦ <b>${bt.length}</b> | የክፍያ ውሳኔዎች፦ <b>${fees.length}</b>`);
  } else if (target.id === 'children_ministry') {
    extraOverview.push(`• የቤ/ክ ልጆች (0–14)፦ <b>${churchChildren.length.toLocaleString()}</b> | የሰንበት ተማሪዎች፦ <b>${countSundayStudentsFromDb(db).toLocaleString()}</b> | መምህራን፦ <b>${sundayTeachers.length}</b>`);
  } else if (target.id === 'evangelism') {
    const mRep = Array.isArray(m.ws.missionaryReports) ? m.ws.missionaryReports.length : 0;
    const mis = Array.isArray(m.ws.missionaryRecords) ? m.ws.missionaryRecords.length : 0;
    extraOverview.push(`• ሚሽነሪዎች፦ <b>${mis}</b> | የሚሽነሪ ሩብ ዓመት ሪፖርቶች፦ <b>${mRep}</b>`);
  } else if (target.id === 'admin_finance') {
    const hr = Array.isArray(m.ws.hrRecords) ? m.ws.hrRecords : [];
    extraOverview.push(`• የሰው ኃይል (HR) መዝገብ፦ <b>${hr.length}</b>`);
  }

  return [
    `<b>🔓 [${escapeHtml(target.code)}] ${escapeHtml(target.label)} — የተረጋገጠ ሙሉ መረጃ (${activeYear} ዓ/ም)</b>`,
    `• አባላት፦ <b>${m.members.length.toLocaleString()}</b> | መሪዎች፦ <b>${m.leaders.length}</b>`,
    `• የስራ ክንውን፦ <b>${m.executionPct}%</b> (${m.planDone.toLocaleString()}/${m.planTarget.toLocaleString()} · ${m.plans.length} ዕቅዶች)`,
    `• ተግባራት፦ <b>${completedActs} የተጠናቀቁ / ${m.activities.length} ጠቅላላ</b>`,
    `• ገቢ፦ <b>${m.income.toLocaleString()} ብር</b> | ወጪ፦ <b>${m.expense.toLocaleString()} ብር</b> | ቀሪ፦ <b>${m.balance.toLocaleString()} ብር</b>`,
    `• የቀረቡ ሪፖርቶች፦ <b>${m.submissions.length}</b>`,
    ...extraOverview,
    '',
    'ሙሉ ዝርዝር ለማየት ከታች ያሉትን አዝራሮች ይጫኑ ወይም 1–5 ይጻፉ።'
  ].join('\n');
}

function buildServerSectorsDirectoryHtml(db: Record<string, any>): string {
  const unitLines = BOT_ORG_SECTORS.map(
    (u, idx) => `${idx + 1}. [${escapeHtml(u.code)}] ${escapeHtml(u.name)}`
  );
  const chapels: string[] =
    Array.isArray(db.chapels) && db.chapels.length > 0 ? db.chapels : BOT_DEFAULT_CHAPELS;
  const chapelLines = chapels.map(
    (c, idx) => `${BOT_ORG_SECTORS.length + idx + 1}. ⛪ ${escapeHtml(String(c))}`
  );
  return [
    `<b>🏛 የቤተ ክርስቲያን ዘርፎች እና ቻፕሎች ዝርዝር</b>`,
    `የሚፈልጉትን ዘርፍ ስም ወይም ቁጥሩን ይጻፉ፤ ከዚያ የገጹን ምስጢር ቁጥር (PIN) ሲያስገቡ ሙሉ መረጃውን ያገኛሉ፦`,
    '',
    ...unitLines,
    '',
    `<b>⛪ ቻፕሎች፦</b>`,
    ...chapelLines,
    `${BOT_ORG_SECTORS.length + chapels.length + 1}. 🛡 ዋና አዲሚን (Super Admin)`
  ].join('\n');
}

function formatServerAnnouncementsHtml(db: Record<string, any>): string {
  const list: any[] = Array.isArray(db.announcements) ? [...db.announcements] : [];
  if (list.length === 0) {
    return '📢 በአሁኑ ጊዜ የተለጠፈ ማስታወቂያ የለም።';
  }
  list.sort((a, b) => {
    if (Boolean(a?.pinned) !== Boolean(b?.pinned)) return a?.pinned ? -1 : 1;
    return String(b?.createdAt || '').localeCompare(String(a?.createdAt || ''));
  });
  const lines = list.map((a, i) => {
    const title = inlineSafeText(a?.title || 'ማስታወቂያ');
    const cat = inlineSafeText(a?.category || 'አጠቃላይ');
    const body = escapeHtml(String(a?.body || ''));
    const metaParts: string[] = [];
    if (a?.postedBy) metaParts.push(`ላኪ: ${inlineSafeText(a.postedBy)}`);
    if (a?.targetAudience) metaParts.push(`ለ: ${inlineSafeText(a.targetAudience)}`);
    return [
      `${i + 1}. <b>[${cat}] ${title}</b>`,
      body,
      ...(metaParts.length > 0 ? [`<i>${metaParts.join(' · ')}</i>`] : [])
    ].join('\n');
  });
  return [`<b>📢 የቤተ ክርስቲያን ሙሉ ማስታወቂያዎች (${list.length})</b>`, ...lines].join('\n\n');
}

interface TelegramUpdatePayload {
  update_id?: number;
  message?: {
    message_id?: number;
    chat?: { id?: number | string; title?: string; first_name?: string; last_name?: string; username?: string };
    text?: string;
  };
  callback_query?: {
    id?: string;
    message?: {
      chat?: { id?: number | string; title?: string; first_name?: string; last_name?: string; username?: string };
    };
    data?: string;
  };
}

function recordDiscoveredChat(
  chat: { id?: number | string; title?: string; first_name?: string; last_name?: string; username?: string } | undefined,
  textHint: string
) {
  if (!chat || chat.id === undefined) return;
  const cid = String(chat.id);
  const displayName =
    cleanText(chat.title, 80) ||
    cleanText([chat.first_name, chat.last_name].filter(Boolean).join(' '), 80) ||
    cid;
  recentTelegramChats.set(cid, {
    chatId: cid,
    displayName,
    username: chat.username ? `@${chat.username}` : '',
    lastText: cleanText(textHint, 60),
    updatedAt: Date.now()
  });
}

async function handleTelegramUpdate(botToken: string, upd: TelegramUpdatePayload): Promise<void> {
  if (upd.callback_query) {
    const cb = upd.callback_query;
    const cbId = String(cb.id || '');
    const chat = cb.message?.chat;
    if (!chat || chat.id === undefined) {
      await answerTelegramCallbackQuery(botToken, cbId);
      return;
    }
    const chatId = String(chat.id);
    const data = String(cb.data || '');
    const session = getOrCreateTgSession(chatId);
    recordDiscoveredChat(chat, '');

    if (data === 'sec:cancel') {
      session.pendingTarget = undefined;
      session.ambiguousTargets = undefined;
      await answerTelegramCallbackQuery(botToken, cbId, 'ተሰርዟል');
      await dispatchTelegramMessage(
        botToken,
        chatId,
        '🔄 የምርጫ ሂደቱ ተሰርዟል። አዲስ የዘርፍ ስም ወይም /sectors ይጻፉ።'
      );
      return;
    }

    if (data === 'sec:logout') {
      session.unlockedTarget = undefined;
      session.unlockedAt = undefined;
      session.pendingTarget = undefined;
      session.ambiguousTargets = undefined;
      await answerTelegramCallbackQuery(botToken, cbId, 'ገጹ ተዘግቷል');
      await dispatchTelegramMessage(
        botToken,
        chatId,
        '🔒 የገጹ መረጃ በደህንነት ተዘግቷል። ሌላ ዘርፍ ለመክፈት የዘርፉን ስም ወይም /sectors ይጻፉ።'
      );
      return;
    }

    if (data.startsWith('picki:')) {
      const idx = parseInt(data.slice(6), 10);
      const picked = session.ambiguousTargets && session.ambiguousTargets[idx];
      if (!picked) {
        await answerTelegramCallbackQuery(botToken, cbId, 'ምርጫው አልተገኘም');
        await dispatchTelegramMessage(botToken, chatId, 'እባክዎ የዘርፉን ስም እንደገና ይጻፉ ወይም /sectors ይጠቀሙ።');
        return;
      }
      session.ambiguousTargets = undefined;
      session.pendingTarget = picked;
      session.unlockedTarget = undefined;
      session.unlockedAt = undefined;
      await answerTelegramCallbackQuery(botToken, cbId, 'PIN ያስገቡ');
      await dispatchTelegramMessage(
        botToken,
        chatId,
        [
          `🔐 <b>${escapeHtml(picked.label)}</b>`,
          `የዚህን ገጽ መረጃ ለማግኘት የገጹን <b>ምስጢር ቁጥር (PIN)</b> አሁን ያስገቡ፦`
        ].join('\n'),
        [[{ text: '❌ ሰርዝ (Cancel)', callback_data: 'sec:cancel' }]]
      );
      return;
    }

    if (data.startsWith('sec:')) {
      const sec = data.slice(4) as 'overview' | 'plans' | 'activities' | 'finance' | 'members' | 'submissions';
      if (!session.unlockedTarget) {
        await answerTelegramCallbackQuery(botToken, cbId, 'እባክዎ መጀመሪያ ዘርፍ ይክፈቱ');
        await dispatchTelegramMessage(
          botToken,
          chatId,
          '🔒 ክፍለ-ጊዜዎ አልቋል ወይም አልተከፈተም። እባክዎ የሚፈልጉትን ዘርፍ ስም በመጻፍ PIN ያስገቡ።'
        );
        return;
      }
      const cached = await loadAppwriteAppData();
      if (!cached) {
        await answerTelegramCallbackQuery(botToken, cbId, 'የዳታቤዝ ግንኙነት የለም');
        await dispatchTelegramMessage(botToken, chatId, '⚠️ የቤተ ክርስቲያን መረጃ ቋትን በአሁኑ ጊዜ ማግኘት አልተቻለም።');
        return;
      }
      await answerTelegramCallbackQuery(botToken, cbId);
      const html = formatServerTargetHtml(session.unlockedTarget, sec, cached);
      await dispatchTelegramMessage(botToken, chatId, html, getUnlockedInlineKeyboard(session.unlockedTarget));
      return;
    }

    await answerTelegramCallbackQuery(botToken, cbId);
    return;
  }

  const msg = upd.message;
  const chat = msg?.chat;
  if (!chat || chat.id === undefined || typeof msg?.text !== 'string') return;
  const chatId = String(chat.id);
  const rawText = msg.text.trim().slice(0, 180);
  if (!rawText) return;

  const session = getOrCreateTgSession(chatId);
  const isWaitingForPin = Boolean(session.pendingTarget && !rawText.startsWith('/'));
  recordDiscoveredChat(chat, isWaitingForPin ? '[PIN entry]' : rawText);

  const lower = rawText.toLowerCase();
  const cmd = lower.split('@')[0];

  if (cmd === '/start' || cmd === '/help' || cmd === 'help' || cmd === 'መመሪያ') {
    session.pendingTarget = undefined;
    session.ambiguousTargets = undefined;
    await dispatchTelegramMessage(
      botToken,
      chatId,
      [
        `<b>✝ እንኳን ወደ የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን ቦት በደህና መጡ!</b>`,
        '',
        `ማንኛውም ተጠቃሚ የሚጠቀምበትን <b>የዘርፍ ወይም የቻፕል ስም</b> በመጻፍና <b>የገጹን ምስጢር ቁጥር (PIN)</b> በማስገባት የገጹን መረጃ በቀጥታ ማግኘት ይችላል።`,
        '',
        `<b>ምሳሌ፦</b> <code>የልጆች አገልግሎት</code>፣ <code>አስተዳደርና ፋይናንስ</code>፣ <code>የወንጌል አገልግሎት</code>፣ <code>መጽሐፍ ቅዱስ</code>፣ <code>ኤልሮኢ ቻፕል</code> ወይም <code>ዋና አዲሚን</code> ብለው ይጻፉ።`,
        '',
        `<b>ትዕዛዞች፦</b>`,
        `• /sectors — የሁሉም ዘርፎች እና ቻፕሎች ዝርዝር`,
        `• /announcements — የቤተ ክርስቲያን ማስታወቂያዎች`,
        `• /summary — አጠቃላይ የቤተ ክርስቲያን ማጠቃለያ`,
        `• /logout — የተከፈተ ገጽ መዝጋት`
      ].join('\n')
    );
    return;
  }

  if (cmd === '/logout' || cmd === '/lock' || cmd === '/cancel' || cmd === 'ውጣ') {
    session.pendingTarget = undefined;
    session.ambiguousTargets = undefined;
    session.unlockedTarget = undefined;
    session.unlockedAt = undefined;
    await dispatchTelegramMessage(
      botToken,
      chatId,
      '🔒 የተከፈተው ገጽ ተዘግቷል። አዲስ ዘርፍ ለመጠየቅ የዘርፉን ስም ወይም /sectors ይጻፉ።'
    );
    return;
  }

  // Handle PIN verification first if waiting for a target PIN (unless user typed a slash command)
  if (session.pendingTarget && !rawText.startsWith('/')) {
    const now = Date.now();
    if (session.lockedUntil > now) {
      const minsLeft = Math.max(1, Math.ceil((session.lockedUntil - now) / 60_000));
      await dispatchTelegramMessage(
        botToken,
        chatId,
        `⛔ በተደጋጋሚ የተሳሳተ ምስጢር ቁጥር ስለገባ ለ<b>${minsLeft} ደቂቃ</b> ታግዷል። ከዚያ በኋላ እንደገና ይሞክሩ።`
      );
      return;
    }

    const cached = await loadAppwriteAppData(true);
    if (!cached) {
      await dispatchTelegramMessage(
        botToken,
        chatId,
        '⚠️ የቤተ ክርስቲያን መረጃ ቋትን ማገናኘት አልተቻለም። እባክዎ ትንሽ ቆይተው ይሞክሩ።'
      );
      return;
    }

    const target = session.pendingTarget;
    const verification = verifyTargetPinAgainstDb(target, rawText, cached.data);
    if (!verification.hasConfiguredPins) {
      session.pendingTarget = undefined;
      await dispatchTelegramMessage(
        botToken,
        chatId,
        '⚠️ ለዚህ ገጽ የተቀመጠ ምስጢር ቁጥር (PIN) በዳታቤዝ ውስጥ አልተገኘም። እባክዎ ዋና አዲሚንን ያነጋግሩ።'
      );
      return;
    }

    if (verification.ok) {
      session.failedAttempts = 0;
      session.lockedUntil = 0;
      session.pendingTarget = undefined;
      session.ambiguousTargets = undefined;
      session.unlockedTarget = target;
      session.unlockedAt = now;
      const html = formatServerTargetHtml(target, 'overview', cached);
      await dispatchTelegramMessage(botToken, chatId, html, getUnlockedInlineKeyboard(target));
      return;
    }

    session.failedAttempts += 1;
    if (session.failedAttempts >= MAX_PIN_ATTEMPTS) {
      session.lockedUntil = now + PIN_LOCK_MS;
      session.pendingTarget = undefined;
      await dispatchTelegramMessage(
        botToken,
        chatId,
        '⛔ 5 ጊዜ የተሳሳተ ምስጢር ቁጥር ስለገባ ለደህንነት ሲባል ለ10 ደቂቃ ታግዷል።'
      );
      return;
    }

    const remaining = MAX_PIN_ATTEMPTS - session.failedAttempts;
    await dispatchTelegramMessage(
      botToken,
      chatId,
      `❌ ያስገቡት የ<b>${escapeHtml(target.label)}</b> ምስጢር ቁጥር ትክክል አይደለም። የቀሩት ሙከራዎች፦ <b>${remaining}</b>። እንደገና ይሞክሩ ወይም ለመሰረዝ /cancel ይጻፉ።`,
      [[{ text: '❌ ሰርዝ (Cancel)', callback_data: 'sec:cancel' }]]
    );
    return;
  }

  const cached = await loadAppwriteAppData();
  if (!cached) {
    await dispatchTelegramMessage(
      botToken,
      chatId,
      '⚠️ የቤተ ክርስቲያን መረጃ ቋትን በአሁኑ ጊዜ ማግኘት አልተቻለም። እባክዎ ከጥቂት ሰከንዶች በኋላ ይሞክሩ።'
    );
    return;
  }
  const db = cached.data;

  if (cmd === '/sectors' || cmd === 'ዘርፎች' || cmd === 'ቻፕሎች') {
    session.pendingTarget = undefined;
    session.ambiguousTargets = undefined;
    await dispatchTelegramMessage(botToken, chatId, buildServerSectorsDirectoryHtml(db));
    return;
  }

  if (cmd.startsWith('/ann') || cmd === 'ማስታወቂያ' || cmd === 'ማስታወቂያዎች') {
    await dispatchTelegramMessage(botToken, chatId, formatServerAnnouncementsHtml(db));
    return;
  }

  if (cmd.startsWith('/sum') || cmd === 'ማጠቃለያ') {
    const allowFinance = db.telegramSettings?.allowPublicFinancialSummary !== false;
    const unitPairs = BOT_ORG_SECTORS.map((u) => ({ def: u, m: computeUnitMetrics(u.id, db) }));
    const totTarget = unitPairs.reduce((a, x) => a + x.m.planTarget, 0);
    const totDone = unitPairs.reduce((a, x) => a + x.m.planDone, 0);
    const totPct = totTarget > 0 ? Math.min(100, Math.round((totDone / totTarget) * 100)) : 0;
    const totActs = unitPairs.reduce((a, x) => a + x.m.activities.length, 0);
    const totChildren = Array.isArray(db.churchChildren) ? db.churchChildren.length : 0;
    const totSunday = countSundayStudentsFromDb(db);
    const chapelsList: string[] =
      Array.isArray(db.chapels) && db.chapels.length > 0 ? db.chapels : BOT_DEFAULT_CHAPELS;
    const lines = [
      `<b>📊 የቤተ ክርስቲያን ሙሉ መከታተያ (${escapeHtml(getActiveYearFromDb(db))} ዓ/ም)</b>`,
      `• አባላት፦ <b>${cached.totalMembers.toLocaleString()}</b> | ልጆች (0–14)፦ <b>${totChildren.toLocaleString()}</b> | ሰንበት ተማሪዎች፦ <b>${totSunday.toLocaleString()}</b>`,
      `• አጠቃላይ የስራ ክንውን፦ <b>${totPct}%</b> (${totDone.toLocaleString()}/${totTarget.toLocaleString()})`,
      `• የተመዘገቡ ተግባራት፦ <b>${totActs}</b> | ማስታወቂያዎች፦ <b>${Array.isArray(db.announcements) ? db.announcements.length : 0}</b>`
    ];
    if (allowFinance) {
      const totInc = unitPairs.reduce((a, x) => a + x.m.income, 0);
      const totExp = unitPairs.reduce((a, x) => a + x.m.expense, 0);
      lines.push(
        `• ፋይናንስ፦ ገቢ <b>${totInc.toLocaleString()} ብር</b> | ወጪ <b>${totExp.toLocaleString()} ብር</b> | ቀሪ <b>${(totInc - totExp).toLocaleString()} ብር</b>`
      );
    }
    lines.push('', `<b>🏛 በየዘርፉ ማጠቃለያ (${unitPairs.length})፦</b>`);
    unitPairs.forEach((x, idx) => {
      lines.push(
        `${idx + 1}. [${escapeHtml(x.def.code)}] ${escapeHtml(x.def.name)} — ዕቅድ ${x.m.executionPct}% (${x.m.planDone}/${x.m.planTarget}) · ተግባር ${x.m.activities.length}${allowFinance ? ` · ገቢ ${x.m.income.toLocaleString()} / ወጪ ${x.m.expense.toLocaleString()} ብር` : ''}`
      );
    });
    lines.push('', `<b>⛪ የቻፕሎች ማጠቃለያ (${chapelsList.length})፦</b>`);
    chapelsList.forEach((cName, idx) => {
      const nC = normalizeAmharicBotText(String(cName));
      const mCnt = cached.membersByChapel[nC] || 0;
      const chCnt = (Array.isArray(db.churchChildren) ? db.churchChildren : []).filter(
        (ch: any) => normalizeAmharicBotText(String(ch?.chapel || '')) === nC
      ).length;
      lines.push(`${idx + 1}. ${escapeHtml(String(cName))} — አባላት ${mCnt.toLocaleString()} · ልጆች ${chCnt.toLocaleString()}`);
    });
    lines.push('', 'የአንድን ዘርፍ ሙሉ ዝርዝር መረጃ ለማየት የዘርፉን ስም ይጻፉ (በPIN ይከፈታል)።');
    await dispatchTelegramMessage(botToken, chatId, lines.join('\n'));
    return;
  }

  // If currently unlocked and user sends section shortcut 1..6 or Amharic section keyword
  if (session.unlockedTarget) {
    const norm = normalizeAmharicBotText(rawText);
    let sec: 'overview' | 'plans' | 'activities' | 'finance' | 'members' | 'submissions' | null = null;
    if (rawText === '1' || norm === 'እቅዶች' || norm === 'ስራ ክንውን' || cmd === '/plans') sec = 'plans';
    else if (rawText === '2' || norm === 'ተግባራት' || cmd === '/activities') sec = 'activities';
    else if (rawText === '3' || norm === 'ገቢ' || norm === 'ወጪ' || norm === 'ፋይናንስ' || cmd === '/finance') sec = 'finance';
    else if (rawText === '4' || norm === 'አባላት' || norm === 'መሪዎች' || cmd === '/members') sec = 'members';
    else if (rawText === '5' || norm === 'ሪፖርቶች' || cmd === '/reports') sec = 'submissions';
    else if (rawText === '0' || rawText === '6' || norm === 'አጠቃላይ') sec = 'overview';

    if (sec) {
      const html = formatServerTargetHtml(session.unlockedTarget, sec, cached);
      await dispatchTelegramMessage(botToken, chatId, html, getUnlockedInlineKeyboard(session.unlockedTarget));
      return;
    }
  }

  // Disambiguation pick if user replied with 1..N when ambiguousTargets exist
  if (session.ambiguousTargets && session.ambiguousTargets.length > 0 && /^\d{1,2}$/.test(rawText)) {
    const idx = parseInt(rawText, 10) - 1;
    if (idx >= 0 && idx < session.ambiguousTargets.length) {
      const picked = session.ambiguousTargets[idx];
      session.ambiguousTargets = undefined;
      session.pendingTarget = picked;
      session.unlockedTarget = undefined;
      await dispatchTelegramMessage(
        botToken,
        chatId,
        `🔐 <b>${escapeHtml(picked.label)}</b>\nየዚህን ገጽ መረጃ ለማግኘት የገጹን <b>ምስጢር ቁጥር (PIN)</b> ያስገቡ፦`,
        [[{ text: '❌ ሰርዝ (Cancel)', callback_data: 'sec:cancel' }]]
      );
      return;
    }
  }

  // Try matching sector / chapel / admin name
  const candidates = findServerBotTargets(rawText, db);
  if (candidates.length === 1) {
    const chosen = candidates[0];
    session.ambiguousTargets = undefined;
    session.pendingTarget = chosen;
    session.unlockedTarget = undefined;
    session.unlockedAt = undefined;
    await dispatchTelegramMessage(
      botToken,
      chatId,
      `🔐 <b>${escapeHtml(chosen.label)}</b>\nየዚህን ገጽ መረጃ ለማግኘት የገጹን <b>ምስጢር ቁጥር (PIN)</b> ያስገቡ፦`,
      [[{ text: '❌ ሰርዝ (Cancel)', callback_data: 'sec:cancel' }]]
    );
    return;
  }

  if (candidates.length > 1) {
    session.ambiguousTargets = candidates;
    const listLines = session.ambiguousTargets.map(
      (c, i) => `${i + 1}. ${escapeHtml(c.label)}`
    );
    const kb: InlineKeyboardButton[][] = session.ambiguousTargets.map((c, i) => [
      { text: `${i + 1}. ${c.label.slice(0, 40)}`, callback_data: `picki:${i}` }
    ]);
    await dispatchTelegramMessage(
      botToken,
      chatId,
      [
        `🔍 ከጥያቄዎ ጋር የሚመሳሰሉ ገጾች ተገኝተዋል። የሚፈልጉትን ይምረጡ ወይም ቁጥሩን ይጻፉ፦`,
        '',
        ...listLines
      ].join('\n'),
      kb
    );
    return;
  }

  await dispatchTelegramMessage(
    botToken,
    chatId,
    `ለ"<b>${escapeHtml(rawText)}</b>" የሚዛመድ ዘርፍ አልተገኘም።\nየሁሉንም ዘርፎች ዝርዝር ለማየት /sectors ይጻፉ ወይም መመሪያ ለማየት /help ይጻፉ።`
  );
}

let telegramPollerActive = false;

export function startTelegramBotPoller(): void {
  const tgCfg = getTelegramRuntimeConfig();
  if (!tgCfg.configured || telegramPollerActive) return;
  telegramPollerActive = true;

  let offset = 0;
  const pollLoop = async () => {
    while (telegramPollerActive) {
      const cfg = getTelegramRuntimeConfig();
      if (!cfg.configured) break;
      try {
        const url = `https://api.telegram.org/bot${encodeURIComponent(
          cfg.botToken
        )}/getUpdates?offset=${offset}&timeout=20&allowed_updates=${encodeURIComponent(
          JSON.stringify(['message', 'callback_query'])
        )}`;
        const resp = await fetch(url);
        if (resp.status === 409) {
          console.info('Telegram polling paused: webhook is active on this bot token.');
          telegramPollerActive = false;
          return;
        }
        if (resp.ok) {
          const json = (await resp.json()) as {
            ok?: boolean;
            result?: Array<TelegramUpdatePayload>;
          };
          if (json.ok && Array.isArray(json.result)) {
            for (const upd of json.result) {
              if (typeof upd.update_id === 'number' && upd.update_id >= offset) {
                offset = upd.update_id + 1;
              }
              await handleTelegramUpdate(cfg.botToken, upd).catch(() => {});
            }
          }
        } else {
          await new Promise((r) => setTimeout(r, 4000));
        }
      } catch {
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  };

  void pollLoop();
}

function getBroadcastMailConfig() {
  const base = getMailRuntimeConfig();
  const smtpTransportReady = Boolean(base.smtpHost && base.smtpUser && base.smtpPass && base.smtpFrom);
  const resendTransportReady = Boolean(base.resendApiKey && base.smtpFrom);
  const transport: 'smtp' | 'resend' | 'none' = smtpTransportReady
    ? 'smtp'
    : resendTransportReady
      ? 'resend'
      : 'none';
  return {
    ...base,
    smtpTransportReady,
    resendTransportReady,
    broadcastTransport: transport
  };
}

async function dispatchEmailToAddresses(
  addresses: string[],
  subject: string,
  textBody: string,
  htmlBody: string
): Promise<{ sentCount: number; failedCount: number; transport: string; error?: string }> {
  const cfg = getBroadcastMailConfig();
  const cleanList = Array.from(
    new Set(addresses.map((e) => e.trim().toLowerCase()).filter(isValidEmailAddress))
  ).slice(0, 100);

  if (cleanList.length === 0) {
    return { sentCount: 0, failedCount: 0, transport: cfg.broadcastTransport, error: 'No valid email recipients' };
  }

  if (cfg.smtpTransportReady) {
    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      secure: cfg.smtpPort === 465,
      auth: {
        user: cfg.smtpUser,
        pass: cfg.smtpPass
      }
    });
    await transporter.sendMail({
      from: cfg.smtpFrom,
      to: cfg.smtpFrom,
      bcc: cleanList,
      subject,
      text: textBody,
      html: htmlBody
    });
    return { sentCount: cleanList.length, failedCount: 0, transport: 'smtp' };
  }

  if (cfg.resendTransportReady) {
    let sentCount = 0;
    let failedCount = 0;
    let lastError = '';
    for (const recipient of cleanList) {
      try {
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.resendApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: cfg.smtpFrom,
            to: [recipient],
            subject,
            text: textBody,
            html: htmlBody
          })
        });
        if (resp.ok) sentCount += 1;
        else {
          failedCount += 1;
          lastError = await resp.text().catch(() => resp.statusText);
        }
      } catch (err) {
        failedCount += 1;
        lastError = err instanceof Error ? err.message : 'Resend error';
      }
    }
    return {
      sentCount,
      failedCount,
      transport: 'resend',
      error: lastError ? lastError.slice(0, 140) : undefined
    };
  }

  return {
    sentCount: 0,
    failedCount: cleanList.length,
    transport: 'none',
    error: 'Email SMTP/Resend settings are not configured on the server.'
  };
}

const SERVER_BOOT_ID =
  (process.env.DEPLOY_ID || process.env.BUILD_ID || process.env.COMMIT_REF || '').trim() ||
  `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export function createApiApp(): express.Express {
  const app = express();

  const jsonBodyParser = express.json({ limit: '128kb' });
  const aiSearchJsonParser = express.json({ limit: '2mb' });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.readableEnded && req.body !== undefined && !Buffer.isBuffer(req.body)) {
      return next();
    }
    if (req.path === '/api/ai-search') {
      return aiSearchJsonParser(req, res, next);
    }
    return jsonBodyParser(req, res, next);
  });

  app.get('/api/runtime-version', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({ bootId: SERVER_BOOT_ID });
  });

  app.get('/api/firebase/config', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({
      configured: true,
      backend: 'firebase',
      projectId: FIREBASE_PROJECT_ID,
      storageBucket: FIREBASE_STORAGE_BUCKET
    });
  });

  app.get('/api/alerts/status', (_req: Request, res: Response) => {
    const cfg = getMailRuntimeConfig();
    const smsCfg = getSmsRuntimeConfig();
    res.json({
      configured: cfg.transport !== 'none',
      transport: cfg.transport,
      recipientConfigured: Boolean(cfg.adminAlertEmail),
      maskedRecipient: cfg.adminAlertEmail ? maskEmail(cfg.adminAlertEmail) : '',
      smtpHost: cfg.smtpHost ? cfg.smtpHost : '',
      smtpPort: cfg.smtpHost ? cfg.smtpPort : null,
      smtpConfigured: cfg.smtpReady,
      resendConfigured: cfg.resendReady,
      smsConfigured: smsCfg.provider !== 'none',
      smsProvider: smsCfg.provider,
      targetPhone: smsCfg.phone.local,
      e164Phone: smsCfg.phone.e164,
      maskedPhone: smsCfg.phone.masked
    });
  });

  app.post('/api/security-alert', async (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const browserId = cleanText(body.browserId, 64) || 'unknown';
    const allowed = checkRateLimit(getClientKey(req, `sec:${browserId}`), 10, 15 * 60_000);
    if (!allowed) {
      res.status(429).json({ ok: false, error: 'Too many alert requests. Please wait before retrying.' });
      return;
    }

    const cfg = getMailRuntimeConfig();
    const smsCfg = getSmsRuntimeConfig();
    const wantEmail = body.sendEmail !== false;
    const wantSms = body.sendSms !== false;

    const emailCanRun = wantEmail && cfg.transport !== 'none';
    const smsCanRun = wantSms && smsCfg.provider !== 'none';

    if (!emailCanRun && !smsCanRun) {
      res.status(202).json({
        ok: false,
        skipped: true,
        targetPhone: smsCfg.phone.local,
        reason: 'Neither email nor SMS gateway is configured on the server'
      });
      return;
    }

    const rawEvent = cleanText(body.eventType, 32);
    const eventType = rawEvent === 'browser_blocked' ? 'browser_blocked' : 'failed_login';
    const attemptedTarget = cleanText(body.attemptedTarget, 140) || 'Unknown Target';
    const attemptedRoleOrUnit = cleanText(body.attemptedRoleOrUnit, 80) || '—';
    const browserName = cleanText(body.browserName, 80) || 'Unknown Browser';
    const osName = cleanText(body.osName, 60) || 'Unknown OS';
    const deviceType = cleanText(body.deviceType, 24) || 'unknown';
    const browserFingerprint = cleanText(body.browserFingerprint, 64) || '—';
    const screenResolution = cleanText(body.screenResolution, 32) || '—';
    const timezone = cleanText(body.timezone, 64) || '—';
    const reason = cleanText(body.reason, 200);
    const timestamp = cleanText(body.timestamp, 48);
    const formattedDate = formatAlertDateTimeWithWeekday(timestamp);

    const isBlock = eventType === 'browser_blocked';
    const subject = isBlock
      ? `[ደህንነት ማስጠንቀቂያ] ብራውዘር ታግዷል — ${attemptedTarget}`
      : `[ደህንነት ማስጠንቀቂያ] የተሳሳተ PIN መግቢያ ሙከራ — ${attemptedTarget}`;

    const textLines = [
      isBlock
        ? 'የብርብር ቃለ ሕይወት ቤተክርስቲያን — የብራውዘር እገዳ ማሳወቂያ'
        : 'የብርብር ቃለ ሕይወት ቤተክርስቲያን — የተሳሳተ የመግቢያ ሙከራ ማስጠንቀቂያ',
      `ቀንና ሰዓት: ${formattedDate}`,
      `የተሞከረው ክፍል: ${attemptedTarget} (${attemptedRoleOrUnit})`,
      `ብራውዘርና መሣሪያ: ${browserName} · ${osName} (${deviceType})`,
      `Browser ID: ${browserId}`,
      `Fingerprint: ${browserFingerprint}`,
      `Screen / Timezone: ${screenResolution} / ${timezone}`,
      `የደህንነት ማሳወቂያ ስልክ: ${smsCfg.phone.local} (${smsCfg.phone.e164})`,
      reason ? `ምክንያት: ${reason}` : ''
    ].filter(Boolean);

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background: ${isBlock ? '#9f1239' : '#1e3a8a'}; color: #ffffff; padding: 16px 20px;">
          <h2 style="margin: 0; font-size: 16px;">${escapeHtml(subject)}</h2>
        </div>
        <div style="padding: 18px 20px; color: #1e293b; font-size: 13px; line-height: 1.6;">
          <p style="margin: 0 0 12px;"><strong>ቀንና ሰዓት:</strong> ${escapeHtml(formattedDate)}</p>
          <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
            <tr><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold;">የተሞከረው ክፍል</td><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9;">${escapeHtml(attemptedTarget)} (${escapeHtml(attemptedRoleOrUnit)})</td></tr>
            <tr><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold;">ብራውዘርና መሣሪያ</td><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9;">${escapeHtml(browserName)} · ${escapeHtml(osName)} (${escapeHtml(deviceType)})</td></tr>
            <tr><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold;">Browser ID</td><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-family: monospace;">${escapeHtml(browserId)}</td></tr>
            <tr><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold;">Fingerprint</td><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-family: monospace;">${escapeHtml(browserFingerprint)}</td></tr>
            <tr><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold;">Screen / Timezone</td><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9;">${escapeHtml(screenResolution)} / ${escapeHtml(timezone)}</td></tr>
            <tr><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold;">የስልክ ማሳወቂያ ቁጥር</td><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-family: monospace;">${escapeHtml(smsCfg.phone.local)} (${escapeHtml(smsCfg.phone.e164)})</td></tr>
            ${reason ? `<tr><td style="padding: 6px 8px; font-weight: bold;">ምክንያት</td><td style="padding: 6px 8px;">${escapeHtml(reason)}</td></tr>` : ''}
          </table>
        </div>
      </div>
    `;

    const smsText = isBlock
      ? `[ብርብር ቃለ ሕይወት ቤ/ክ ደህንነት] ብራውዘር ታግዷል! ክፍል: ${attemptedTarget} | መሣሪያ: ${browserName} (${osName}) | ID: ${browserId} | ${formattedDate}`
      : `[ብርብር ቃለ ሕይወት ቤ/ክ ደህንነት] የተሳሳተ PIN ሙከራ! የተሞከረው ክፍል: ${attemptedTarget} (${attemptedRoleOrUnit}) | መሣሪያ: ${browserName} · ${osName} | ID: ${browserId} | ${formattedDate}`;

    const [emailResult, smsResult] = await Promise.all([
      emailCanRun
        ? dispatchAdminEmail(cfg, subject, textLines.join('\n'), htmlBody).catch((err) => ({
            sent: false,
            transport: cfg.transport,
            error: err instanceof Error ? err.message.slice(0, 160) : 'SMTP error'
          }))
        : Promise.resolve({ sent: false, transport: 'skipped' as string }),
      smsCanRun
        ? dispatchAdminSms(smsCfg, smsText, { eventType, timestamp }).catch((err) => ({
            sent: false,
            provider: smsCfg.provider,
            to: smsCfg.phone.masked,
            error: err instanceof Error ? err.message.slice(0, 160) : 'SMS gateway error'
          }))
        : Promise.resolve({ sent: false, provider: 'skipped' as string, to: smsCfg.phone.masked })
    ]);

    const anySent = emailResult.sent || smsResult.sent;
    res.status(anySent ? 200 : 502).json({
      ok: anySent,
      email: emailResult,
      sms: smsResult
    });
  });

  app.post('/api/alerts/test-sms', async (req: Request, res: Response) => {
    const allowed = checkRateLimit(getClientKey(req, 'test-sms'), 4, 15 * 60_000);
    if (!allowed) {
      res.status(429).json({ ok: false, error: 'Too many test SMS requests. Please wait a few minutes.' });
      return;
    }

    const smsCfg = getSmsRuntimeConfig();
    if (smsCfg.provider === 'none') {
      res.status(503).json({
        ok: false,
        targetPhone: smsCfg.phone.local,
        e164Phone: smsCfg.phone.e164,
        error: `ወደ ${smsCfg.phone.local} በቀጥታ SMS ለመላክ የSMS ጌትዌይ ቁልፍ (AFROMESSAGE_TOKEN፣ GEEZSMS_TOKEN፣ TWILIO_* ወይም SMS_WEBHOOK_URL) በSettings -> Secrets ላይ ያስገቡ።`
      });
      return;
    }

    const nowFormatted = formatAlertDateTimeWithWeekday();
    const smsText = `[ብርብር ቃለ ሕይወት ቤ/ክ] የሙከራ የደህንነት SMS ማስጠንቀቂያ! ወደ ${smsCfg.phone.local} በተሳካ ሁኔታ ተገናኝቷል። ${nowFormatted}`;

    try {
      const result = await dispatchAdminSms(smsCfg, smsText, {
        eventType: 'test_sms',
        timestamp: new Date().toISOString()
      });
      if (!result.sent) {
        res.status(502).json({ ok: false, error: result.error || 'Failed to send test SMS' });
        return;
      }
      res.json({
        ok: true,
        provider: result.provider,
        maskedPhone: smsCfg.phone.masked,
        targetPhone: smsCfg.phone.local,
        sentAt: new Date().toISOString()
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SMS gateway error';
      res.status(502).json({ ok: false, error: msg.slice(0, 160) });
    }
  });

  app.post('/api/alerts/test', async (req: Request, res: Response) => {
    const allowed = checkRateLimit(getClientKey(req, 'test'), 4, 15 * 60_000);
    if (!allowed) {
      res.status(429).json({ ok: false, error: 'Too many test emails sent. Please wait a few minutes.' });
      return;
    }

    const cfg = getMailRuntimeConfig();
    if (cfg.transport === 'none') {
      res.status(503).json({
        ok: false,
        error: 'የኢሜይል ማስጠንቀቂያ ቅንብሮች (ADMIN_ALERT_EMAIL, SMTP_HOST, SMTP_USER, SMTP_PASS) በሰርቨር Environment Variables ውስጥ ገና አልተሞሉም።'
      });
      return;
    }

    const nowFormatted = formatAlertDateTimeWithWeekday();
    const subject = 'የሙከራ ደህንነት ማስጠንቀቂያ — የብርብር ቃለ ሕይወት ቤተክርስቲያን';
    const textBody = [
      'ይህ የሙከራ የደህንነት ማስጠንቀቂያ ኢሜይል ነው።',
      `የተላከበት ቀንና ሰዓት: ${nowFormatted}`,
      `Transport: ${cfg.transport.toUpperCase()}`,
      'ከአሁን በኋላ የተሳሳተ PIN ሙከራ ወይም የብራውዘር እገዳ ሲኖር ወዲያውኑ ወደዚህ ኢሜይል ይላካል።'
    ].join('\n');

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden;">
        <div style="background: #0f172a; color: #f8fafc; padding: 16px 20px;">
          <h2 style="margin: 0; font-size: 16px;">${escapeHtml(subject)}</h2>
        </div>
        <div style="padding: 18px 20px; color: #1e293b; font-size: 13px; line-height: 1.6;">
          <p style="margin-top: 0;">የአዲሚን የደህንነት ማስጠንቀቂያ ኢሜይል በትክክል ተገናኝቷል።</p>
          <p><strong>ቀንና ሰዓት:</strong> ${escapeHtml(nowFormatted)}</p>
          <p><strong>Transport:</strong> ${escapeHtml(cfg.transport.toUpperCase())}</p>
        </div>
      </div>
    `;

    try {
      const result = await dispatchAdminEmail(cfg, subject, textBody, htmlBody);
      if (!result.sent) {
        res.status(502).json({ ok: false, error: result.error || 'Failed to send test alert' });
        return;
      }
      res.json({
        ok: true,
        transport: result.transport,
        maskedRecipient: maskEmail(cfg.adminAlertEmail),
        sentAt: new Date().toISOString()
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SMTP error';
      res.status(502).json({ ok: false, error: msg.slice(0, 160) });
    }
  });

  // =========================================================================
  // COMMUNITY EMAIL & TELEGRAM BOT NOTIFICATIONS ENDPOINTS
  // =========================================================================

  app.get('/api/notifications/status', (_req: Request, res: Response) => {
    const mailCfg = getBroadcastMailConfig();
    const tgCfg = getTelegramRuntimeConfig();
    res.json({
      emailConfigured: mailCfg.broadcastTransport !== 'none',
      emailTransport: mailCfg.broadcastTransport,
      telegramConfigured: tgCfg.configured,
      botUsername: tgCfg.botUsername,
      defaultChatConfigured: Boolean(tgCfg.defaultChatId)
    });
  });

  app.post('/api/notifications/welcome', async (req: Request, res: Response) => {
    const allowed = checkRateLimit(getClientKey(req, 'notif-welcome'), 12, 15 * 60_000);
    if (!allowed) {
      res.status(429).json({ ok: false, error: 'Too many subscription requests. Please wait a moment.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const name = cleanText(body.name, 100) || 'ውድ አባል';
    const email = cleanText(body.email, 140);
    const telegramChatId = cleanText(body.telegramChatId, 60);

    const mailCfg = getBroadcastMailConfig();
    const tgCfg = getTelegramRuntimeConfig();

    let emailResult: { attempted: boolean; sent: boolean; error?: string } = { attempted: false, sent: false };
    let telegramResult: { attempted: boolean; sent: boolean; error?: string } = { attempted: false, sent: false };

    if (email && isValidEmailAddress(email) && mailCfg.broadcastTransport !== 'none') {
      emailResult.attempted = true;
      const subject = 'እንኳን ደህና መጡ — የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን ማስታወቂያዎች';
      const textBody = [
        `ሰላም ${name}፣`,
        'የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን ማስታወቂያዎችን፣ የአገልግሎት ክንውኖችን እና ሪፖርቶችን በኢሜይል ለመቀበል በተሳካ ሁኔታ ተመዝግበዋል።'
      ].join('\n\n');
      const htmlBody = `
        <div style="font-family: Arial, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden;">
          <div style="background: #1e3a8a; color: #ffffff; padding: 16px 20px;">
            <h2 style="margin: 0; font-size: 16px;">የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን</h2>
          </div>
          <div style="padding: 18px 20px; color: #1e293b; font-size: 13px; line-height: 1.6;">
            <p style="margin-top: 0;"><strong>ሰላም ${escapeHtml(name)}፣</strong></p>
            <p>የቤተ ክርስቲያኒቱን ማስታወቂያዎች፣ የስራ ክንውኖችን እና ጠቅላላ መረጃዎችን በኢሜይል ለመከታተል በተሳካ ሁኔታ ተመዝግበዋል።</p>
          </div>
        </div>
      `;
      try {
        const resMail = await dispatchEmailToAddresses([email], subject, textBody, htmlBody);
        emailResult = { attempted: true, sent: resMail.sentCount > 0, error: resMail.error };
      } catch (err) {
        emailResult = {
          attempted: true,
          sent: false,
          error: err instanceof Error ? err.message.slice(0, 140) : 'Email error'
        };
      }
    }

    if (telegramChatId && isValidTelegramChatId(telegramChatId) && tgCfg.configured) {
      telegramResult.attempted = true;
      const tgText = [
        `<b>የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን ቦት</b>`,
        `ሰላም <b>${escapeHtml(name)}</b>! የቴሌግራም ማስታወቂያና የገጽ መከታተያ አገልግሎትዎ ተገናኝቷል።`,
        `ከአሁን በኋላ አዳዲስ ማስታወቂያዎች እና የአገልግሎት ማጠቃለያዎች በቀጥታ ይደርስዎታል።`
      ].join('\n\n');
      try {
        const tgRes = await dispatchTelegramMessage(tgCfg.botToken, telegramChatId, tgText);
        telegramResult = { attempted: true, sent: tgRes.ok, error: tgRes.error };
      } catch (err) {
        telegramResult = {
          attempted: true,
          sent: false,
          error: err instanceof Error ? err.message.slice(0, 140) : 'Telegram error'
        };
      }
    }

    res.json({
      ok: true,
      email: emailResult,
      telegram: telegramResult
    });
  });

  app.post('/api/notifications/telegram/test', async (req: Request, res: Response) => {
    const allowed = checkRateLimit(getClientKey(req, 'tg-test'), 8, 15 * 60_000);
    if (!allowed) {
      res.status(429).json({ ok: false, error: 'Too many Telegram test requests. Wait a few minutes.' });
      return;
    }

    const tgCfg = getTelegramRuntimeConfig();
    if (!tgCfg.configured) {
      res.status(503).json({
        ok: false,
        error: 'የቴሌግራም ቦት ቶከን (TELEGRAM_BOT_TOKEN) በSettings -> Secrets ላይ ገና አልተሞላም።'
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const chatId = cleanText(body.chatId, 60) || tgCfg.defaultChatId;
    if (!chatId) {
      res.status(400).json({ ok: false, error: 'እባክዎ የሚሞከርበትን የTelegram Chat ID ወይም Channel (@username) ያስገቡ።' });
      return;
    }

    const nowLabel = formatAlertDateTimeWithWeekday();
    const message = [
      `<b>✝ የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን — የቴሌግራም ቦት ሙከራ</b>`,
      `ግንኙነቱ በተሳካ ሁኔታ ተረጋግጧል!`,
      `<i>${escapeHtml(nowLabel)}</i>`
    ].join('\n\n');

    try {
      const result = await dispatchTelegramMessage(tgCfg.botToken, chatId, message);
      if (!result.ok) {
        res.status(502).json({ ok: false, error: result.error || 'Telegram send failed' });
        return;
      }
      res.json({ ok: true, chatId: result.chatId, sentAt: new Date().toISOString() });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message.slice(0, 140) : 'Telegram network error'
      });
    }
  });

  app.get('/api/notifications/telegram/updates', async (req: Request, res: Response) => {
    const allowed = checkRateLimit(getClientKey(req, 'tg-updates'), 15, 10 * 60_000);
    if (!allowed) {
      res.status(429).json({ ok: false, error: 'Too many Telegram lookup requests.' });
      return;
    }
    const tgCfg = getTelegramRuntimeConfig();
    if (!tgCfg.configured) {
      res.status(503).json({ ok: false, error: 'TELEGRAM_BOT_TOKEN is not configured' });
      return;
    }

    const fromMemory = Array.from(recentTelegramChats.values())
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(({ chatId, displayName, username, lastText }) => ({
        chatId,
        displayName,
        username,
        lastText
      }));

    if (telegramPollerActive) {
      res.json({ ok: true, chats: fromMemory });
      return;
    }

    try {
      const resp = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(tgCfg.botToken)}/getUpdates?limit=25`
      );
      if (!resp.ok) {
        res.json({ ok: true, chats: fromMemory });
        return;
      }
      const data = (await resp.json()) as {
        ok?: boolean;
        result?: Array<TelegramUpdatePayload>;
      };
      const seen = new Map<string, { chatId: string; displayName: string; username: string; lastText: string }>();
      fromMemory.forEach((c) => seen.set(c.chatId, c));
      (data.result || []).forEach((upd) => {
        const msg = upd.message;
        const chat = msg?.chat;
        if (!chat || chat.id === undefined) return;
        const cid = String(chat.id);
        const displayName =
          cleanText(chat.title, 80) ||
          cleanText([chat.first_name, chat.last_name].filter(Boolean).join(' '), 80) ||
          cid;
        seen.set(cid, {
          chatId: cid,
          displayName,
          username: chat.username ? `@${chat.username}` : '',
          lastText: cleanText(msg?.text, 80)
        });
      });
      res.json({ ok: true, chats: Array.from(seen.values()) });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message.slice(0, 140) : 'Telegram updates error'
      });
    }
  });

  app.post('/api/telegram/webhook', async (req: Request, res: Response) => {
    const allowed = checkRateLimit(getClientKey(req, 'tg-webhook'), 120, 60_000);
    if (!allowed) {
      res.status(429).json({ ok: false, error: 'Too many requests' });
      return;
    }

    const expectedSecret = (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
    if (expectedSecret) {
      const incoming = String(req.headers['x-telegram-bot-api-secret-token'] || '');
      if (!safeSecretEquals(incoming, expectedSecret)) {
        res.status(401).json({ ok: false, error: 'Unauthorized' });
        return;
      }
    }

    const tgCfg = getTelegramRuntimeConfig();
    if (!tgCfg.configured) {
      res.status(503).json({ ok: false, error: 'Bot token not configured' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as TelegramUpdatePayload;
    try {
      await handleTelegramUpdate(tgCfg.botToken, body);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ ok: false });
    }
  });

  app.post('/api/notifications/broadcast', async (req: Request, res: Response) => {
    const allowed = checkRateLimit(getClientKey(req, 'notif-broadcast'), 10, 15 * 60_000);
    if (!allowed) {
      res.status(429).json({ ok: false, error: 'Too many broadcast requests. Please wait before retrying.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const title = cleanText(body.title, 140) || 'የቤተ ክርስቲያን ማስታወቂያ';
    const category = cleanText(body.category, 60) || 'አጠቃላይ';
    const rawContent = typeof body.message === 'string' ? body.message.trim().slice(0, 32000) : '';
    const postedBy = cleanText(body.postedBy, 100) || 'የቤተ ክርስቲያን አመራር';
    const rawEmails = Array.isArray(body.emails) ? body.emails.map((v) => String(v || '').trim()) : [];
    const rawChatIds = Array.isArray(body.telegramChatIds)
      ? body.telegramChatIds.map((v) => String(v || '').trim())
      : [];

    const mailCfg = getBroadcastMailConfig();
    const tgCfg = getTelegramRuntimeConfig();
    if (tgCfg.defaultChatId && !rawChatIds.includes(tgCfg.defaultChatId)) {
      rawChatIds.push(tgCfg.defaultChatId);
    }

    const cleanChatIds = Array.from(new Set(rawChatIds.filter(isValidTelegramChatId))).slice(0, 60);
    const cleanEmails = Array.from(
      new Set(rawEmails.map((e) => e.toLowerCase()).filter(isValidEmailAddress))
    ).slice(0, 100);

    let emailOutcome = { sentCount: 0, failedCount: 0, transport: mailCfg.broadcastTransport as string, error: '' };
    if (cleanEmails.length > 0 && mailCfg.broadcastTransport !== 'none') {
      const subject = `[${category}] ${title} — የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን`;
      const textBody = `${title}\nምድብ: ${category}\nላኪ: ${postedBy}\n\n${rawContent}`;
      const htmlBody = `
        <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden;">
          <div style="background: #1e3a8a; color: #ffffff; padding: 16px 20px;">
            <div style="font-size: 11px; opacity: 0.85;">${escapeHtml(category)} · የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን</div>
            <h2 style="margin: 4px 0 0; font-size: 17px;">${escapeHtml(title)}</h2>
          </div>
          <div style="padding: 18px 20px; color: #1e293b; font-size: 13px; line-height: 1.65; white-space: pre-wrap;">
            ${escapeHtml(rawContent)}
            <p style="margin-top: 16px; color: #475569; font-size: 11px;">ላኪ፦ ${escapeHtml(postedBy)}</p>
          </div>
        </div>
      `;
      const mailRes = await dispatchEmailToAddresses(cleanEmails, subject, textBody, htmlBody);
      emailOutcome = {
        sentCount: mailRes.sentCount,
        failedCount: mailRes.failedCount,
        transport: mailRes.transport,
        error: mailRes.error || ''
      };
    }

    let tgSent = 0;
    let tgFailed = 0;
    let tgLastErr = '';
    if (cleanChatIds.length > 0 && tgCfg.configured) {
      const tgMsg = [
        `<b>📢 ${escapeHtml(title)}</b>`,
        `<i>ምድብ፦ ${escapeHtml(category)} | ላኪ፦ ${escapeHtml(postedBy)}</i>`,
        escapeHtml(rawContent)
      ].join('\n\n');
      for (const cid of cleanChatIds) {
        const r = await dispatchTelegramMessage(tgCfg.botToken, cid, tgMsg);
        if (r.ok) tgSent += 1;
        else {
          tgFailed += 1;
          if (r.error) tgLastErr = r.error;
        }
      }
    }

    res.json({
      ok: true,
      email: emailOutcome,
      telegram: {
        configured: tgCfg.configured,
        sentCount: tgSent,
        failedCount: tgFailed,
        error: tgLastErr
      }
    });
  });

  app.post('/api/letters/generate-body', async (req: Request, res: Response) => {
    const allowed = checkRateLimit(getClientKey(req, 'letter-gen'), 40, 60_000);
    if (!allowed) {
      res.status(429).json({ ok: false, error: 'Too many requests' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const subject = cleanText(body.subject, 240);
    const keyPoint = typeof body.keyPoint === 'string' ? body.keyPoint.trim().slice(0, 1500) : '';
    const sectorNameAm = cleanText(body.sectorNameAm, 120) || 'የቤተክርስቲያን አገልግሎት ክፍል';
    const recipientAm = cleanText(body.recipientAm, 160) || 'ለሚመለከተው አካል';
    const direction = body.direction === 'incoming' ? 'incoming' : 'outgoing';
    const category = cleanText(body.category, 80) || 'መደበኛ ደብዳቤ';
    const dateText = cleanText(body.dateText, 120);
    const letterTypeLabel = cleanText(body.letterTypeLabel, 120);
    const intentKind = cleanText(body.intentKind, 40) || 'general';
    const requestedAmount = cleanText(body.requestedAmount, 100);
    const purposeDetail = typeof body.purposeDetail === 'string' ? body.purposeDetail.trim().slice(0, 600) : '';
    const eventDateOrPeriod = cleanText(body.eventDateOrPeriod, 160);
    const eventLocation = cleanText(body.eventLocation, 160);
    const participantsOrItemDetail = cleanText(body.participantsOrItemDetail, 240);
    const sectorContextSummary =
      typeof body.sectorContextSummary === 'string'
        ? body.sectorContextSummary.trim().slice(0, 1200)
        : '';
    const linkedPlanTask = cleanText(body.linkedPlanTask, 240);
    const planUnit = cleanText(body.planUnit, 80);
    const planAnnualTarget = cleanText(body.planAnnualTarget, 100);
    const planQuarterPeriod = cleanText(body.planQuarterPeriod, 100);
    const planQuarterDone = cleanText(body.planQuarterDone, 100);
    const planOwnerRole = cleanText(body.planOwnerRole, 120);

    if (!subject && !keyPoint && !purposeDetail) {
      res.status(400).json({ ok: false, error: 'Subject or keyPoint is required.' });
      return;
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.json({ ok: false, source: 'unavailable' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });

      const systemInstruction = [
        'አንተ የብርብር ከተማ አጥቢያ የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን ልምድ ያለው የጽሕፈት ቤት እና የአስተዳደር ጸሐፊ ነህ።',
        'ተጠቃሚው የሚሰጥህን ዋና ጉዳይ፣ የተሰጡ ዝርዝር ነጥቦች (ለምሳሌ የገንዘብ መጠን፣ ዓላማ፣ ጊዜ፣ ቦታ፣ ቁሳቁስ፣ እና ከዕቅዱ ጋር የተዛመዱ መለኪያዎች) እና በክፍሉ ሥር ያለውን ነባራዊ መረጃ ታሳቢ በማድረግ ሙሉ፣ የተደራጀ እና አሳማኝ ይፋዊ የአማርኛ ደብዳቤ አካል (body paragraphs ONLY) አዘጋጅ።',
        'ጥብቅ መመሪያዎች፦',
        '1. የደብዳቤውን አካል ብቻ (3 እስከ 4 የተሟሉ አንቀጾች) ጻፍ። የራስጌ (Letterhead)፣ "ቁጥር"፣ "ቀን"፣ "ለ፦"፣ "ጉዳዩ፦"፣ የፊርማ መስመር ወይም "ከሰላምታ ጋር" እና የጸሐፊ ስም አትድገም (እነዚህ በቅጹ ውስጥ ራሳቸው ስላሉ)።',
        '2. ምንም Markdown (ኮከብ *፣ #፣ bullet list፣ ወይም [ባዶ ቅንፍ]) አትጠቀም። ንጹሕ እና ተከታታይ የአማርኛ አንቀጾችን ብቻ ጻፍ።',
        '3. የገንዘብ/በጀት ጥያቄ ከሆነ የተጠቀሰውን የብር መጠንና የተዘጋጀበትን ዓላማ እንዲሁም የፋይናንስ ተጠያቂነትን በግልጽ አካትት። በክፍሉ ሥር የተሰጡ ነባራዊ መረጃዎች እና የዕቅድ መለኪያዎች ከቀረቡ ደብዳቤውን ለማጠናከር በተፈጥሮ አካትታቸው።',
        '4. ተጠቃሚው ያልሰጠውን የውሸት ቁጥር፣ የውሸት ቀን ወይም የውሸት ስም አትፍጠር።'
      ].join('\n');

      const promptInput = [
        `የደብዳቤው ዓይነት / አቅጣጫ: ${direction === 'incoming' ? 'ገቢ ደብዳቤ ማስተናገጃ/ምላሽ' : 'ወጪ ይፋዊ ደብዳቤ'}${letterTypeLabel ? ` (${letterTypeLabel})` : ''}`,
        `የጉዳዩ ምድብ (Intent): ${intentKind}`,
        `የላኪው/የሚመለከተው ክፍል: ${sectorNameAm}`,
        `ተቀባይ / የላከው አካል: ${recipientAm}`,
        `ምድብ: ${category}`,
        dateText ? `ቀን: ${dateText}` : '',
        `ዋና ርዕስ (Subject): ${subject || keyPoint || purposeDetail}`,
        keyPoint ? `ዋና ቁልፍ ሃሳብ: ${keyPoint}` : '',
        requestedAmount ? `የተጠየቀው የገንዘብ መጠን (ምን ያህል): ${requestedAmount}` : '',
        purposeDetail ? `ዓላማ / የሚውልበት ተግባር (ለምን ዓላማ): ${purposeDetail}` : '',
        linkedPlanTask ? `የዕቅዱ ዋና ተግባር: ${linkedPlanTask}` : '',
        planUnit ? `መለኪያ (Unit): ${planUnit}` : '',
        planAnnualTarget ? `የዓመቱ ዕቅድ ግብ: ${planAnnualTarget}` : '',
        planQuarterDone ? `እስካሁን ክንውን: ${planQuarterDone}` : '',
        (planQuarterPeriod || eventDateOrPeriod)
          ? `ወቅት / ሩብ ዓመት / ጊዜ: ${planQuarterPeriod || eventDateOrPeriod}`
          : '',
        planOwnerRole ? `ኃላፊ / አስፈጻሚ: ${planOwnerRole}` : '',
        eventLocation ? `ቦታ / አዳራሽ: ${eventLocation}` : '',
        participantsOrItemDetail ? `ተሳታፊዎች / ቁሳቁስ / ባለጉዳይ: ${participantsOrItemDetail}` : '',
        sectorContextSummary
          ? `በ${sectorNameAm} ሥር የተመዘገቡ ነባራዊ መረጃዎች (ታሳቢ እንዲደረጉ): ${sectorContextSummary}`
          : ''
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: systemInstruction,
        input: promptInput,
        store: false
      });

      const rawOutput =
        typeof (interaction as { output_text?: string }).output_text === 'string'
          ? (interaction as { output_text?: string }).output_text!.trim()
          : '';

      if (!rawOutput) {
        res.json({ ok: false, source: 'empty' });
        return;
      }

      const cleanedOutput = rawOutput
        .replace(/^\s*[-*•]+\s+/gm, '')
        .replace(/\*\*/g, '')
        .trim();

      res.json({ ok: true, bodyText: cleanedOutput, source: 'gemini' });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message.slice(0, 140) : 'Letter generation failed'
      });
    }
  });

  app.post('/api/ai-search', async (req: Request, res: Response) => {
    const allowed = checkRateLimit(getClientKey(req, 'ai-search'), 35, 60_000);
    if (!allowed) {
      res.status(429).json({
        ok: false,
        source: 'error',
        error: 'በጣም ብዙ ጥያቄዎች ተልከዋል። እባክዎ ትንሽ ቆይተው እንደገና ይሞክሩ።'
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const query = typeof body.query === 'string' ? body.query.trim().slice(0, 400) : '';
    const lang = body.lang === 'en' ? 'en' : 'am';
    const scopeObj = (body.scope && typeof body.scope === 'object' ? body.scope : {}) as Record<string, unknown>;
    const rawRole = cleanText(scopeObj.role, 40);
    const validRoles = new Set(['admin', 'children_coordinator', 'youth_coordinator', 'leader', 'teacher']);
    if (!validRoles.has(rawRole)) {
      res.status(403).json({
        ok: false,
        source: 'error',
        error: 'ያልተፈቀደ የተጠቃሚ ሚና (Unauthorized role).'
      });
      return;
    }
    if (!query) {
      res.status(400).json({
        ok: false,
        source: 'error',
        error: lang === 'en' ? 'Please enter a search question.' : 'እባክዎ የሚፈልጉትን ጥያቄ ያስገቡ።'
      });
      return;
    }

    const rawUnitId = cleanText(scopeObj.unitId, 60);
    const restrictedChapel = cleanText(scopeObj.chapel, 80);
    const restrictedClass = cleanText(scopeObj.className, 80);
    const scopeLabel = cleanText(scopeObj.label, 180) || rawRole;
    const isFullAdmin = rawRole === 'admin';

    const SPIRITUAL_CHILD_UNITS = [
      'evangelism',
      'deacons',
      'women_ministry',
      'youth_ministry',
      'children_ministry',
      'chapels_dept',
      'love_compassion',
      'bible_school',
      'rehoboth_school',
      'men_fellowship',
      'women_fellowship',
      'youth_children_dev_et1004'
    ];
    const ALL_KNOWN_UNITS = [
      'general_assembly',
      'auditor',
      'elders_council',
      'office',
      'holistic_community',
      'development',
      'admin_finance',
      'spiritual_council',
      ...SPIRITUAL_CHILD_UNITS
    ];

    let serverAllowedUnits: Set<string>;
    if (isFullAdmin || (rawRole === 'leader' && rawUnitId === 'general_assembly')) {
      serverAllowedUnits = new Set(ALL_KNOWN_UNITS);
    } else if (rawRole === 'leader' && rawUnitId === 'elders_council') {
      serverAllowedUnits = new Set(ALL_KNOWN_UNITS.filter((id) => id !== 'general_assembly' && id !== 'auditor'));
    } else if (rawRole === 'leader' && rawUnitId === 'office') {
      serverAllowedUnits = new Set(['office', 'holistic_community', 'development', 'admin_finance']);
    } else if (rawRole === 'leader' && rawUnitId === 'holistic_community') {
      serverAllowedUnits = new Set(['holistic_community', 'development']);
    } else if (rawRole === 'leader' && rawUnitId === 'spiritual_council') {
      serverAllowedUnits = new Set(['spiritual_council', ...SPIRITUAL_CHILD_UNITS]);
    } else if (rawRole === 'children_coordinator' || rawRole === 'teacher') {
      serverAllowedUnits = new Set(['children_ministry']);
    } else if (rawRole === 'youth_coordinator') {
      serverAllowedUnits = new Set(['youth_ministry']);
    } else if (restrictedChapel) {
      serverAllowedUnits = new Set(['chapels_dept']);
    } else if (rawUnitId && ALL_KNOWN_UNITS.includes(rawUnitId)) {
      serverAllowedUnits = new Set([rawUnitId]);
    } else {
      serverAllowedUnits = new Set();
    }

    const redactSecrets = (text: string): string =>
      text.replace(/\b(pin|password|passcode|token|secret)\s*[:=]\s*\S+/gi, '$1: [REDACTED]');

    const rawSummary = typeof body.summaryText === 'string' ? body.summaryText.slice(0, 6000) : '';
    const safeSummary = redactSecrets(rawSummary);
    const isFullListQuery = Boolean(body.isFullListQuery);
    const totalCount =
      typeof body.totalCount === 'number' && Number.isFinite(body.totalCount) && body.totalCount >= 0
        ? Math.floor(body.totalCount)
        : 0;
    const rawCompleteList =
      typeof body.completeListText === 'string' ? body.completeListText.slice(0, 35000) : '';
    const safeCompleteList = redactSecrets(rawCompleteList);

    const rawItems = Array.isArray(body.items) ? body.items.slice(0, 500) : [];
    const chapelNorm = restrictedChapel ? normalizeAmharicBotText(restrictedChapel) : '';
    const classNorm = restrictedClass ? normalizeAmharicBotText(restrictedClass) : '';

    const safeItems: Array<{
      id: string;
      category: string;
      title: string;
      subtitle: string;
      details: string;
    }> = [];
    const validItemIds = new Set<string>();

    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const id = cleanText(item.id, 120);
      const category = cleanText(item.category, 40);
      const itemUnit = cleanText(item.unitId, 60);
      const itemChapel = cleanText(item.chapel, 80);
      const itemClass = cleanText(item.className, 80);
      if (!id) continue;

      // Enforce strict server-side boundary rules
      if (!isFullAdmin) {
        if (category === 'security') continue;
        if (itemUnit && !serverAllowedUnits.has(itemUnit)) continue;
        if (chapelNorm && category !== 'announcement') {
          if (!itemChapel || !normalizeAmharicBotText(itemChapel).includes(chapelNorm.replace(/\s*ቻፕል$/, ''))) {
            continue;
          }
        }
        if (rawRole === 'teacher' && category !== 'announcement') {
          if (classNorm && (!itemClass || normalizeAmharicBotText(itemClass) !== classNorm)) continue;
          if (category === 'member' || category === 'child' || category === 'hr' || category === 'asset' || category === 'finance' || category === 'letter' || category === 'submission' || category === 'teacher') {
            continue;
          }
        }
      }

      validItemIds.add(id);
      safeItems.push({
        id,
        category,
        title: redactSecrets(cleanText(item.title, 140)),
        subtitle: redactSecrets(cleanText(item.subtitle, 160)),
        details: redactSecrets(cleanText(item.details, 260))
      });
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        ok: false,
        source: 'unavailable',
        error:
          lang === 'en'
            ? 'AI search service is not configured right now.'
            : 'የAI ፍለጋ አገልግሎት በአሁኑ ጊዜ አልተዘጋጀም።'
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });

      const systemInstruction = [
        lang === 'en'
          ? 'You are the official smart information finder for Birbir Town Kale Heywet Church Management System.'
          : 'አንተ የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን አስተዳደር ሥርዓት ይፋዊ የAI መረጃ ፈልጎ ማግኛ ነህ።',
        lang === 'en'
          ? 'Respond strictly in clear, concise English.'
          : 'ሁልጊዜ ግልጽ፣ አጭር እና ትክክለኛ በሆነ አማርኛ ብቻ መልስ ስጥ።',
        `USER ALLOWED SCOPE: ${scopeLabel}.`,
        'STRICT GROUNDING & PERMISSION RULES:',
        '1. Answer ONLY using facts explicitly present in the ALLOWED SUMMARY and ALLOWED RECORDS below. NEVER invent names, phone numbers, counts, or birr amounts.',
        '2. If the user asks for information outside their allowed scope or not present in the provided data, politely state that the information is either not found or outside their permitted scope.',
        '3. Never reveal passwords, PINs, or private system secrets.',
        '4. For Bible School upper-structure split questions, remember registration fees and all other non-tuition fees stay 100% with the school; ONLY student tuition is split with the upper structure.',
        '5. COMPLETE LIST RULE (CRITICAL): Whenever the user asks for a list, names, or roster (e.g., ስም ዝርዝር, ዝርዝር, ሁሉም, በሙሉ, እነማን, list, all, names), you MUST output EVERY SINGLE matching record as a complete numbered list (1. ..., 2. ..., 3. ... up to the very last item) inside `answer`. NEVER truncate, summarize, skip items, or write "ወዘተ / etc."!',
        '6. Put ALL relevant matching record IDs from ALLOWED RECORDS into `matchedIds` (do NOT cap at 8 when listing all matching items).',
        '7. Provide 2-3 short, practical follow-up questions strictly inside the user’s allowed scope in `followUpSuggestions`.'
      ].join('\n');

      const recordsText =
        safeItems.length > 0
          ? safeItems
              .map(
                (it, idx) =>
                  `${idx + 1}. [ID:${it.id}] (${it.category}) ${it.title} | ${it.subtitle}${it.details ? ` | ${it.details}` : ''}`
              )
              .join('\n')
          : '(No matching records found in allowed scope.)';

      const promptInput = [
        `USER QUESTION: ${query}`,
        `QUERY MODE: ${isFullListQuery ? 'COMPLETE UNTRUNCATED LIST REQUEST — include EVERY matching item!' : 'Standard search/Q&A'}`,
        totalCount > 0 ? `TOTAL MATCHING RECORDS IN ALLOWED SCOPE: ${totalCount}` : '',
        '',
        'ALLOWED SUMMARY:',
        safeSummary || '(No summary available)',
        '',
        `ALLOWED RECORDS (${safeItems.length} full items):`,
        recordsText,
        safeCompleteList && totalCount > safeItems.length
          ? `\nADDITIONAL COMPLETE NUMBERED ROSTER:\n${safeCompleteList}`
          : ''
      ]
        .filter((line) => line !== undefined)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: promptInput,
        generation_config: {
          thinking_level: 'low'
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              answer: {
                type: 'string',
                description: 'Direct, complete, grounded answer in the requested language. When listing records, include EVERY matching record numbered 1..N without skipping any.'
              },
              highlights: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    value: { type: 'string' }
                  },
                  required: ['label', 'value']
                },
                description: 'Up to 4 short key numbers or facts extracted from the records.'
              },
              matchedIds: {
                type: 'array',
                items: { type: 'string' },
                description: 'ALL exact record IDs from ALLOWED RECORDS that match the query.'
              },
              followUpSuggestions: {
                type: 'array',
                items: { type: 'string' },
                description: '2-3 short follow-up questions inside the user allowed scope.'
              }
            },
            required: ['answer', 'highlights', 'matchedIds', 'followUpSuggestions']
          }
        }
      });

      const rawOutput =
        typeof (interaction as { output_text?: string }).output_text === 'string'
          ? (interaction as { output_text?: string }).output_text!.trim()
          : '';

      if (!rawOutput) {
        res.status(502).json({
          ok: false,
          source: 'error',
          error: lang === 'en' ? 'Empty AI response received.' : 'ከAI ባዶ ምላሽ ተመልሷል።'
        });
        return;
      }

      let parsed: {
        answer?: string;
        highlights?: Array<{ label?: string; value?: string }>;
        matchedIds?: string[];
        followUpSuggestions?: string[];
      };
      try {
        parsed = JSON.parse(rawOutput);
      } catch {
        parsed = { answer: rawOutput, highlights: [], matchedIds: [], followUpSuggestions: [] };
      }

      const safeMatchedIds = Array.isArray(parsed.matchedIds)
        ? parsed.matchedIds.filter((id): id is string => typeof id === 'string' && validItemIds.has(id)).slice(0, 500)
        : [];

      const safeHighlights = Array.isArray(parsed.highlights)
        ? parsed.highlights
            .filter((h) => h && typeof h.label === 'string' && typeof h.value === 'string')
            .slice(0, 4)
            .map((h) => ({ label: h.label!.slice(0, 50), value: h.value!.slice(0, 80) }))
        : [];

      const safeFollowUps = Array.isArray(parsed.followUpSuggestions)
        ? parsed.followUpSuggestions
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .slice(0, 3)
            .map((s) => s.trim().slice(0, 90))
        : [];

      res.json({
        ok: true,
        source: 'gemini',
        answer: typeof parsed.answer === 'string' ? parsed.answer.trim() : '',
        highlights: safeHighlights,
        matchedIds: safeMatchedIds,
        followUpSuggestions: safeFollowUps
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        source: 'error',
        error:
          err instanceof Error
            ? err.message.slice(0, 160)
            : lang === 'en'
            ? 'AI search failed.'
            : 'የAI ፍለጋ አልተሳካም።'
      });
    }
  });

  return app;
}
