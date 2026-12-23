import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';

const CORE_MODULES = ['auth', 'venues', 'bookings', 'payments', 'chat', 'users'];
const MIN_CORE_LINE_COVERAGE = Number(process.env.COVERAGE_MIN_LINES ?? '70');

const apiDir = process.cwd();
const testDir = resolve(apiDir, 'test');
const coverageDir = resolve(apiDir, 'coverage');
const lcovPath = resolve(coverageDir, 'lcov.info');
const summaryPath = resolve(coverageDir, 'summary.json');

const cliArgs = process.argv.slice(2);
const enforceFlag = cliArgs.includes('--enforce');
const explicitFiles = cliArgs.filter((arg) => !arg.startsWith('--'));
const isFullSuite = explicitFiles.length === 0;
const shouldEnforce = isFullSuite || enforceFlag;

const testFiles = isFullSuite
  ? [
      ...readdirSync(testDir)
        .filter((name) => name.endsWith('.integration.mjs'))
        .sort()
        .map((name) => `test/${name}`),
      'test/booking-logic.unit.mjs',
      'test/vnpay.gateway.mjs',
      'test/payment-panel.mjs',
    ]
  : explicitFiles;

rmSync(coverageDir, { recursive: true, force: true });
mkdirSync(coverageDir, { recursive: true });

const nodeArgs = [
  '--enable-source-maps',
  '--test',
  '--test-concurrency=1',
  '--experimental-test-coverage',
  '--test-coverage-exclude=dist/generated/**',
  '--test-coverage-exclude=src/generated/**',
  '--test-coverage-exclude=test/**',
  '--test-reporter=spec',
  '--test-reporter-destination=stdout',
  '--test-reporter=lcov',
  '--test-reporter-destination=coverage/lcov.info',
  ...testFiles,
];

const result = spawnSync(process.execPath, nodeArgs, {
  cwd: apiDir,
  stdio: 'inherit',
});

if (result.error) {
  console.error('Failed to run node test runner:', result.error);
  process.exit(1);
}

const rawLcov = readFileSync(lcovPath, 'utf8');
const records = [];
let current = null;

// Normalize SF paths to POSIX and prefix with NestJS/ for root-level SonarQube analysis.
const normalizedLines = [];
for (const line of rawLcov.split(/\r?\n/)) {
  if (line.startsWith('SF:')) {
    const rawPath = line.slice(3).replaceAll('\\', '/');
    const relSrc = rawPath.startsWith('NestJS/') ? rawPath.slice(7) : rawPath;
    const sonarPath = relSrc.startsWith('src/') ? `NestJS/${relSrc}` : relSrc;
    normalizedLines.push(`SF:${sonarPath}`);
    current = { file: relSrc, linesFound: 0, linesHit: 0 };
    continue;
  }
  normalizedLines.push(line);
  if (!current) continue;
  if (line.startsWith('LF:')) {
    current.linesFound = Number(line.slice(3)) || 0;
  } else if (line.startsWith('LH:')) {
    current.linesHit = Number(line.slice(3)) || 0;
  } else if (line === 'end_of_record') {
    records.push(current);
    current = null;
  }
}

writeFileSync(lcovPath, normalizedLines.join('\n'), 'utf8');

const srcRecords = records.filter(
  (r) =>
    r.file.startsWith('src/') &&
    !r.file.startsWith('src/generated/') &&
    r.file.endsWith('.ts'),
);

const byModule = new Map();
for (const mod of CORE_MODULES) {
  byModule.set(mod, { module: mod, files: 0, linesHit: 0, linesFound: 0 });
}

let allHit = 0;
let allFound = 0;
for (const rec of srcRecords) {
  allHit += rec.linesHit;
  allFound += rec.linesFound;
  const modName = rec.file.split('/')[1];
  if (byModule.has(modName)) {
    const bucket = byModule.get(modName);
    bucket.files += 1;
    bucket.linesHit += rec.linesHit;
    bucket.linesFound += rec.linesFound;
  }
}

const moduleStats = [...byModule.values()].map((m) => ({
  ...m,
  linePct:
    m.linesFound > 0
      ? Number(((m.linesHit / m.linesFound) * 100).toFixed(2))
      : 0,
}));

const coreFiles = moduleStats.reduce((sum, m) => sum + m.files, 0);
const coreHit = moduleStats.reduce((sum, m) => sum + m.linesHit, 0);
const coreFound = moduleStats.reduce((sum, m) => sum + m.linesFound, 0);
const coreLinePct =
  coreFound > 0 ? Number(((coreHit / coreFound) * 100).toFixed(2)) : 0;
const allLinePct =
  allFound > 0 ? Number(((allHit / allFound) * 100).toFixed(2)) : 0;

const summary = {
  generatedAt: new Date().toISOString(),
  thresholdPct: MIN_CORE_LINE_COVERAGE,
  enforced: shouldEnforce,
  testsPassed: result.status === 0,
  coreModules: moduleStats,
  coreTotal: {
    files: coreFiles,
    linesHit: coreHit,
    linesFound: coreFound,
    linePct: coreLinePct,
  },
  backendTotal: {
    files: srcRecords.length,
    linesHit: allHit,
    linesFound: allFound,
    linePct: allLinePct,
  },
  passed:
    result.status === 0 &&
    coreFound > 0 &&
    (!shouldEnforce || coreLinePct >= MIN_CORE_LINE_COVERAGE),
};

writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + '\n', 'utf8');

console.log('\n=== Backend Coverage Summary ===');
for (const m of moduleStats) {
  console.log(
    `  - ${m.module.padEnd(10)} ${String(m.linesHit).padStart(5)} / ${String(m.linesFound).padEnd(5)} lines (${m.linePct.toFixed(2)}%) [${m.files} files]`,
  );
}
console.log('--------------------------------');
console.log(
  `  CORE        ${String(coreHit).padStart(5)} / ${String(coreFound).padEnd(5)} lines (${coreLinePct.toFixed(2)}%)`,
);
console.log(
  `  TOTAL       ${String(allHit).padStart(5)} / ${String(allFound).padEnd(5)} lines (${allLinePct.toFixed(2)}%) [${srcRecords.length} files]`,
);

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

if (shouldEnforce) {
  if (coreFound === 0) {
    console.error('\nNo coverage data collected for backend modules.');
    process.exit(1);
  }
  if (coreLinePct < MIN_CORE_LINE_COVERAGE) {
    console.error(
      `\nLine coverage (${coreLinePct.toFixed(2)}%) is below minimum threshold (${MIN_CORE_LINE_COVERAGE}%).`,
    );
    process.exit(1);
  }
}
