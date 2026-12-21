import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { vnpayConfig } from '../config/vnpay.config.js';

export type VnpayFields = Record<string, string>;
export class VnpayQueryError extends Error {
  constructor(readonly providerCode: string) {
    super(`VNPay QueryDr trả mã ${providerCode}; chưa có kết quả thanh toán được xác thực.`);
    this.name = 'VnpayQueryError';
  }
}
const encode = (value: string) =>
  encodeURIComponent(value).replace(/%20/g, '+');

export function vnpayQuery(fields: VnpayFields): string {
  return Object.keys(fields)
    .filter((key) => key !== 'vnp_SecureHash' && key !== 'vnp_SecureHashType')
    // VNPay canonicalizes parameter names in code-unit order, independent of locale.
    .sort((left, right) => {
      if (left === right) return 0;
      return left < right ? -1 : 1;
    })
    .map((key) => `${encode(key)}=${encode(fields[key])}`)
    .join('&');
}

export function vnpayDate(date: Date): string {
  return new Date(date.getTime() + 7 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace(/[-:T]/g, '');
}

export function parseVnpayDate(value: string): Date | null {
  if (!/^\d{14}$/.test(value)) return null;
  const date = new Date(
    `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T${value.slice(8, 10)}:${value.slice(10, 12)}:${value.slice(12, 14)}+07:00`,
  );
  return Number.isFinite(date.getTime()) && vnpayDate(date) === value
    ? date
    : null;
}

export function paymentIp(value: string): string {
  const ip = value.replace(/^::ffff:/, '');
  return isIP(ip) ? ip : '127.0.0.1';
}

@Injectable()
export class VnpayGateway {
  constructor(
    @Inject(vnpayConfig.KEY)
    private readonly config: ConfigType<typeof vnpayConfig>,
  ) {}

  private sign(value: string): string {
    return createHmac('sha512', this.config.hashSecret)
      .update(value)
      .digest('hex');
  }

  private matches(value: string, signature: string): boolean {
    if (!this.config.hashSecret || !/^[a-f0-9]{128}$/i.test(signature))
      return false;
    return timingSafeEqual(
      Buffer.from(this.sign(value), 'hex'),
      Buffer.from(signature, 'hex'),
    );
  }

  paymentUrl(input: {
    reference: string;
    bookingId: number;
    amount: string;
    createdAt: Date;
    expiresAt: Date;
    ip: string;
  }): string {
    const fields: VnpayFields = {
      vnp_Version: this.config.version,
      vnp_Command: 'pay',
      vnp_TmnCode: this.config.tmnCode,
      vnp_Amount: input.amount,
      vnp_CurrCode: this.config.currency,
      vnp_TxnRef: input.reference,
      vnp_OrderInfo: `Thanh toan don dat san ${input.bookingId}`,
      vnp_OrderType: 'other',
      vnp_Locale: this.config.locale,
      vnp_ReturnUrl: this.config.returnUrl,
      vnp_IpAddr: paymentIp(input.ip),
      vnp_CreateDate: vnpayDate(input.createdAt),
      vnp_ExpireDate: vnpayDate(input.expiresAt),
    };
    const query = vnpayQuery(fields);
    return `${this.config.paymentUrl}?${query}&vnp_SecureHash=${this.sign(query)}`;
  }

  verifyCallback(rawUrl: string): VnpayFields | null {
    if (rawUrl.length > 8192) return null;
    const query = new URL(rawUrl, 'http://localhost').searchParams;
    const fields: VnpayFields = {};
    for (const [key, value] of query) {
      if (!key.startsWith('vnp_')) continue;
      if (Object.hasOwn(fields, key) || key.length > 64 || value.length > 512)
        return null;
      fields[key] = value;
    }
    if (
      Object.keys(fields).length > 32 ||
      !this.matches(vnpayQuery(fields), fields.vnp_SecureHash ?? '')
    )
      return null;
    if (
      fields.vnp_TmnCode !== this.config.tmnCode ||
      !/^ASB[a-f0-9]{32}$/.test(fields.vnp_TxnRef ?? '') ||
      !/^\d{1,12}$/.test(fields.vnp_Amount ?? '') ||
      !/^\d{2}$/.test(fields.vnp_ResponseCode ?? '') ||
      !/^\d{2}$/.test(fields.vnp_TransactionStatus ?? '') ||
      (fields.vnp_TransactionNo && !/^\d{1,15}$/.test(fields.vnp_TransactionNo))
    )
      return null;
    return fields;
  }

  async query(input: {
    reference: string;
    createdAt: Date;
    ip: string;
    now: Date;
  }): Promise<VnpayFields | null> {
    const fields: VnpayFields = {
      vnp_RequestId: randomBytes(16).toString('hex'),
      vnp_Version: this.config.version,
      vnp_Command: 'querydr',
      vnp_TmnCode: this.config.tmnCode,
      vnp_TxnRef: input.reference,
      vnp_TransactionDate: vnpayDate(input.createdAt),
      vnp_CreateDate: vnpayDate(input.now),
      vnp_IpAddr: paymentIp(input.ip),
      vnp_OrderInfo: `Truy van giao dich ${input.reference}`,
    };
    const requestKeys = [
      'vnp_RequestId',
      'vnp_Version',
      'vnp_Command',
      'vnp_TmnCode',
      'vnp_TxnRef',
      'vnp_TransactionDate',
      'vnp_CreateDate',
      'vnp_IpAddr',
      'vnp_OrderInfo',
    ];
    fields.vnp_SecureHash = this.sign(
      requestKeys.map((key) => fields[key]).join('|'),
    );
    const response = await fetch(this.config.queryUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('VNPay query unavailable');
    const raw = await response.text();
    if (raw.length > 16384)
      throw new Error('VNPay query response is too large');
    const result: unknown = JSON.parse(raw);
    if (!result || typeof result !== 'object' || Array.isArray(result))
      return null;
    const parsed: VnpayFields = {};
    for (const [key, value] of Object.entries(result)) {
      if (typeof value === 'string' && value.length <= 512) parsed[key] = value;
      else if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) parsed[key] = String(value);
      else if (value === null) parsed[key] = '';
      else return null;
    }
    const providerCode = parsed.vnp_ResponseCode?.padStart(2, '0');
    // Error responses can be unsigned. They are diagnostic only, never payment evidence.
    if (providerCode && /^\d{2}$/.test(providerCode) && providerCode !== '00')
      throw new VnpayQueryError(providerCode);
    const responseKeys = [
      'vnp_ResponseId',
      'vnp_Command',
      'vnp_ResponseCode',
      'vnp_Message',
      'vnp_TmnCode',
      'vnp_TxnRef',
      'vnp_Amount',
      'vnp_BankCode',
      'vnp_PayDate',
      'vnp_TransactionNo',
      'vnp_TransactionType',
      'vnp_TransactionStatus',
      'vnp_OrderInfo',
      'vnp_PromotionCode',
      'vnp_PromotionAmount',
    ];
    if (
      !this.matches(
        responseKeys.map((key) => parsed[key] ?? '').join('|'),
        parsed.vnp_SecureHash ?? '',
      )
    )
      return null;
    // Verify the original wire values first; only then normalize numeric JSON status fields.
    for (const key of ['vnp_ResponseCode', 'vnp_TransactionStatus', 'vnp_TransactionType']) {
      if (/^\d{1,2}$/.test(parsed[key] ?? '')) parsed[key] = parsed[key].padStart(2, '0');
    }
    if (
      (parsed.vnp_Command && parsed.vnp_Command !== 'querydr') ||
      parsed.vnp_TmnCode !== this.config.tmnCode ||
      parsed.vnp_TxnRef !== input.reference ||
      parsed.vnp_ResponseCode !== '00' ||
      parsed.vnp_TransactionType !== '01'
    )
      return null;
    if (
      !/^\d{1,12}$/.test(parsed.vnp_Amount ?? '') ||
      !/^\d{2}$/.test(parsed.vnp_TransactionStatus ?? '') ||
      !/^\d{1,15}$/.test(parsed.vnp_TransactionNo ?? '')
    )
      return null;
    return parsed;
  }
}
