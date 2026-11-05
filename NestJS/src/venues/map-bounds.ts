import { BadRequestException } from '@nestjs/common';

export type MapBounds = {
  west: number;
  south: number;
  east: number;
  north: number;
};

export function mapBounds(value: unknown): MapBounds | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.length > 160)
    throw new BadRequestException(
      'Vùng bản đồ phải có dạng west,south,east,north.',
    );
  const parts = value.split(',').map((part) => part.trim());
  if (
    parts.length !== 4 ||
    parts.some((part) => !/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(part))
  )
    throw new BadRequestException('Tọa độ vùng bản đồ không hợp lệ.');
  const [west, south, east, north] = parts.map(Number);
  if (
    ![west, south, east, north].every(Number.isFinite) ||
    west < -180 ||
    east > 180 ||
    south < -90 ||
    north > 90 ||
    west >= east ||
    south >= north
  )
    throw new BadRequestException(
      'Vùng bản đồ phải nằm trong giới hạn kinh/vĩ độ và có độ rộng, độ cao lớn hơn 0.',
    );
  return { west, south, east, north };
}
