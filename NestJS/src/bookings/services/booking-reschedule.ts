import type { Prisma } from '../../generated/prisma/client.js';

export const rescheduleHistoryDetails = {
  orderBy: { maLichSu: 'desc' },
  select: { maLichSu: true, lichCu: true, lichMoi: true, ngayDoi: true },
} satisfies Prisma.DonDat$lichSuDoiDatSanArgs;

export function rescheduleHistoryView(
  history: Prisma.LichSuDoiDatSanGetPayload<{
    select: typeof rescheduleHistoryDetails.select;
  }>[],
) {
  return history.map((row) => ({
    id: row.maLichSu,
    previous: row.lichCu,
    next: row.lichMoi,
    changedAt: row.ngayDoi.toISOString(),
  }));
}
