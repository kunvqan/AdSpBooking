import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('payment panel separates payment success from the current order status for Guest and Customer', async () => {
  const vite = await createServer({
    root: fileURLToPath(new URL('../../ReactJS', import.meta.url)),
    cacheDir: fileURLToPath(new URL('../../node_modules/.cache/vite-tests/payment-panel', import.meta.url)),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  try {
    const { BookingPaymentPanel } = await vite.ssrLoadModule(
      '/src/features/payments/BookingPaymentPanel.tsx',
    );
    const { AuthContext } = await vite.ssrLoadModule(
      '/src/features/auth/auth.context.ts',
    );
    for (const user of [null, { id: 1, role: 'CUSTOMER' }]) {
      const context = {
        session: { user },
        status: 'ready',
        post: async () => {
          throw new Error('Rendering must not send payment requests');
        },
      };
      const payment = {
        reference: 'ASB' + 'a'.repeat(32),
        status: 'PENDING',
        processingStatus: 'UNPROCESSED',
        amount: '100000',
        responseCode: null,
        gatewayStatus: null,
      };
      const order = {
        id: 1,
        status: 'PENDING_PAYMENT',
        total: '100000',
        paymentEnabled: true,
        canPay: true,
        payments: [payment],
      };
      const render = (value = order, remaining = 480) =>
        renderToStaticMarkup(
          createElement(
            AuthContext.Provider,
            { value: context },
            createElement(BookingPaymentPanel, {
              order: value,
              remaining,
              retry() {},
            }),
          ),
        );
      assert.match(render(), />Tiếp tục thanh toán<\/button>/);
      assert.match(render(), /Tôi đã thanh toán — kiểm tra kết quả/);
      assert.match(render(), /không tạo giao dịch mới/);
      assert.doesNotMatch(render(order, 0), />Tiếp tục thanh toán<\/button>/);
      assert.doesNotMatch(
        render({ ...order, status: 'EXPIRED', canPay: false }),
        />Tiếp tục thanh toán<\/button>/,
      );
      const paidOrder = {
        ...order,
        status: 'CONFIRMED',
        canPay: false,
        payments: [
          { ...payment, status: 'SUCCEEDED', processingStatus: 'APPLIED' },
        ],
      };
      const confirmed = render(paidOrder);
      assert.match(confirmed, /Đơn đặt sân đã được xác nhận/);
      assert.doesNotMatch(confirmed, /<button/);
      const cancelled = render({ ...paidOrder, status: 'CANCELLED' });
      assert.match(cancelled, /Đã thanh toán 100\.000/);
      assert.doesNotMatch(cancelled, /Đơn đặt sân đã được xác nhận|<button/);
      const review = render({
        ...order,
        canPay: false,
        payments: [{ ...payment, processingStatus: 'NEEDS_REVIEW' }],
      });
      assert.match(review, /Đang xác minh thanh toán/);
      assert.doesNotMatch(review, />Tiếp tục thanh toán<\/button>/);
    }
  } finally {
    await vite.close();
  }
});
