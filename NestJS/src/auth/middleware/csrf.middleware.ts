import type { NextFunction, Request, Response } from 'express';
import { timingSafeEqual } from 'node:crypto';

export function csrfMiddleware(origins: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('Cache-Control', 'no-store');
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      next();
      return;
    }
    const origin = req.get('origin');
    const received = req.get('x-csrf-token') ?? '';
    const expected = req.session?.csrfToken ?? '';
    const a = Buffer.from(received);
    const b = Buffer.from(expected);
    if (
      !origin ||
      !origins.includes(origin) ||
      !expected ||
      a.length !== b.length ||
      !timingSafeEqual(a, b)
    ) {
      res.status(403).json({
        statusCode: 403,
        code: 'CSRF_INVALID',
        message: 'Phiên bảo vệ đã thay đổi. Vui lòng tải lại trang và thử lại.',
      });
      return;
    }
    if (
      req.get('content-type')?.split(';')[0].trim().toLowerCase() !==
      (req.method === 'POST' &&
      req.originalUrl.split('?')[0] === '/api/media/images'
        ? 'multipart/form-data'
        : 'application/json')
    ) {
      res
        .status(415)
        .json({ statusCode: 415, message: 'Yêu cầu phải có định dạng JSON.' });
      return;
    }
    next();
  };
}
