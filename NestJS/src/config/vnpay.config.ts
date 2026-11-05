import { registerAs } from '@nestjs/config';
import { booleanSetting } from './settings.js';

const PAYMENT_URL = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
const QUERY_URL =
  'https://sandbox.vnpayment.vn/merchant_webapi/api/transaction';

function setting(name: string, fallback = ''): string {
  return process.env[name]?.trim() || fallback;
}

function requiredSetting(name: string, value: string): void {
  if (!value || /^(replace_|your_|<)/i.test(value)) {
    throw new Error(`${name} cần được điền trước khi bật VNPAY_ENABLED.`);
  }
}

function absoluteUrl(name: string, value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} phải là URL đầy đủ và hợp lệ.`);
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error(`${name} không được chứa tài khoản, query hoặc fragment.`);
  }
  return url;
}

function callbackUrl(name: string, value: string, path: string): void {
  requiredSetting(name, value);
  const url = absoluteUrl(name, value);
  if (
    url.protocol !== 'https:' ||
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== path
  ) {
    throw new Error(`${name} phải dùng HTTPS công khai và đường dẫn ${path}.`);
  }
}

export const vnpayConfig = registerAs('vnpay', () => {
  const enabled = booleanSetting('VNPAY_ENABLED', false);
  const tmnCode = setting('VNPAY_TMN_CODE');
  const hashSecret = setting('VNPAY_HASH_SECRET');
  const paymentUrl = setting('VNPAY_PAYMENT_URL', PAYMENT_URL);
  const queryUrl = setting('VNPAY_QUERY_URL', QUERY_URL);
  const returnUrl = setting('VNPAY_RETURN_URL');
  const ipnUrl = setting('VNPAY_IPN_URL');
  const resultUrl = setting(
    'PAYMENT_RESULT_URL',
    'http://localhost:5173/payments/result',
  );

  if (paymentUrl !== PAYMENT_URL || queryUrl !== QUERY_URL) {
    throw new Error('Cấu hình VNPay hiện chỉ hỗ trợ các endpoint Sandbox.');
  }

  if (enabled) {
    requiredSetting('VNPAY_TMN_CODE', tmnCode);
    requiredSetting('VNPAY_HASH_SECRET', hashSecret);
    callbackUrl('VNPAY_RETURN_URL', returnUrl, '/api/payments/vnpay/return');
    callbackUrl('VNPAY_IPN_URL', ipnUrl, '/api/payments/vnpay/ipn');

    const result = absoluteUrl('PAYMENT_RESULT_URL', resultUrl);
    const frontendOrigins = setting('FRONTEND_ORIGINS')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
    if (
      !['http:', 'https:'].includes(result.protocol) ||
      !frontendOrigins.includes(result.origin)
    ) {
      throw new Error(
        'PAYMENT_RESULT_URL phải thuộc một địa chỉ trong FRONTEND_ORIGINS.',
      );
    }
  }

  return {
    enabled,
    tmnCode,
    hashSecret,
    paymentUrl,
    queryUrl,
    returnUrl,
    ipnUrl,
    resultUrl,
    version: '2.1.0',
    currency: 'VND',
    locale: 'vn',
    timeZone: 'Asia/Ho_Chi_Minh',
  };
});
