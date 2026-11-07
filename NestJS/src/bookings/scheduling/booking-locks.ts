import { Prisma } from '../../generated/prisma/client.js';

// Every existing-order writer locks courts first, then the order, in this order.
export async function lockBooking(
  tx: Prisma.TransactionClient,
  id: number,
  courtIds: number[],
): Promise<void> {
  const ids = [...new Set(courtIds)].sort((a, b) => a - b);
  if (ids.length)
    await tx.$queryRaw`SELECT maSan FROM san WHERE maSan IN (${Prisma.join(ids)}) ORDER BY maSan FOR UPDATE`;
  await tx.$queryRaw`SELECT maDon FROM don_dat WHERE maDon = ${id} FOR UPDATE`;
}

export const bookingTransactionOptions = {
  isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
  maxWait: 10000,
  timeout: 15000,
};
