export function integerSetting(
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = process.env[name] ?? String(fallback);
  const value = Number(raw);
  if (
    !/^\d+$/.test(raw) ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  ) {
    throw new Error(`${name} phải là số nguyên từ ${min} đến ${max}.`);
  }
  return value;
}

export function booleanSetting(name: string, fallback: boolean): boolean {
  const raw = process.env[name] ?? String(fallback);
  if (raw !== 'true' && raw !== 'false')
    throw new Error(`${name} chỉ nhận true hoặc false.`);
  return raw === 'true';
}

export function secretSetting(name: string): string {
  const value = process.env[name] ?? '';
  if (value.length < 32 || value.startsWith('replace_')) {
    throw new Error(
      `${name} cần chuỗi ngẫu nhiên tối thiểu 32 ký tự trong file .env.`,
    );
  }
  return value;
}
