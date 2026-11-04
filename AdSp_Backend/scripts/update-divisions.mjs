import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Source: Open Admin Data, CC-BY-4.0.
// https://github.com/open-admin-data/vietnam-administrative-divisions
const source = 'https://raw.githubusercontent.com/open-admin-data/vietnam-administrative-divisions/main/data/hierarchy.json';
const response = await fetch(source);
if (!response.ok) throw new Error(`Không tải được dữ liệu địa giới: HTTP ${response.status}`);
const payload = await response.json();
const divisions = payload.data?.map((province) => ({
  code: province.id,
  name: province.name.local,
  wards: province.ward?.map((ward) => ({ code: ward.id, name: ward.name.local })) ?? [],
}));
if (!Array.isArray(divisions) || divisions.length !== 34 || divisions.reduce((n, province) => n + province.wards.length, 0) < 3300) {
  throw new Error('Dữ liệu địa giới không đúng cấu trúc hoặc không đầy đủ');
}
const target = fileURLToPath(new URL('../src/locations/divisions.ts', import.meta.url));
await mkdir(fileURLToPath(new URL('../src/locations/', import.meta.url)), { recursive: true });
await writeFile(target, `// Generated from ${source}\n// Open Admin Data, CC-BY-4.0. Do not edit manually.\nexport const divisions: { code: string; name: string; wards: { code: string; name: string }[] }[] = ${JSON.stringify(divisions)};\n`, 'utf8');
console.log(`Đã cập nhật ${divisions.length} tỉnh/thành và ${divisions.reduce((n, province) => n + province.wards.length, 0)} xã/phường.`);
