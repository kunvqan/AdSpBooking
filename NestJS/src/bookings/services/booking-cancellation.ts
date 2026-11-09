import type { Prisma, TrangThaiDonDat } from '../../generated/prisma/client.js';

export const cancellationDetails = {
  orderBy: { maYeuCauHuy: 'desc' },
  take: 1,
  select: {
    maYeuCauHuy: true,
    maNguoiXuLy: true,
    trangThai: true,
    lyDo: true,
    phanHoi: true,
    ngayTao: true,
    ngayXuLy: true,
    nguoiXuLy: { select: { hoTen: true } },
  },
} satisfies Prisma.DonDat$yeuCauHuyArgs;

type Cancellation = Prisma.YeuCauHuyGetPayload<{
  select: typeof cancellationDetails.select;
}>;

export function cancellationView(request: Cancellation | undefined) {
  if (!request) return null;
  return {
    id: request.maYeuCauHuy,
    status: request.trangThai,
    reason: request.lyDo,
    response: request.phanHoi,
    requestedAt: request.ngayTao.toISOString(),
    decidedAt: request.ngayXuLy?.toISOString() ?? null,
    decidedBy: request.nguoiXuLy?.hoTen ?? null,
  };
}

export function canCancelOrder(
  status: TrangThaiDonDat,
  slots: { batDau: Date }[],
  now: Date,
) {
  return (
    status === 'CONFIRMED' &&
    slots.length > 0 &&
    slots.every((slot) => slot.batDau > now)
  );
}
