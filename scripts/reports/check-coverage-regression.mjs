import { readFileSync, realpathSync } from 'node:fs';
import { join, relative } from 'node:path';

const suites = [
  'apps/entry',
  'apps/operations',
  'apps/studio',
  'packages/auth',
  'packages/fascia',
  'packages/schemas',
];
const metrics = ['statements', 'branches', 'functions', 'lines'];

const readSummary = (root, suite) => {
  const path = join(root, suite, 'coverage', 'coverage-summary.json');
  const report = JSON.parse(readFileSync(path, 'utf8'));
  if (!report.total) throw new Error(`Missing coverage totals in ${path}`);
  return new Map(
    Object.entries(report).map(([file, counts]) => [
      file === 'total' ? file : relative(root, file),
      counts,
    ]),
  );
};

const percentage = (counts, label) => {
  const { covered, total } = counts ?? {};
  if (!Number.isSafeInteger(covered) || !Number.isSafeInteger(total) || covered < 0 || covered > total)
    throw new Error(`Invalid coverage counts for ${label}`);
  return total === 0 ? 100 : (covered / total) * 100;
};

const compare = (label, base, current, printAll = false) => {
  for (const metric of metrics) {
    const before = percentage(base[metric], `${label} base ${metric}`);
    const after = percentage(current[metric], `${label} current ${metric}`);
    const message = `${label} ${metric}: ${before.toFixed(4)}% → ${after.toFixed(4)}%`;
    if (after < before) {
      console.error(`Coverage decreased: ${message}`);
      process.exitCode = 1;
    } else if (printAll) {
      console.log(message);
    }
  }
};

const [baseRoot, currentRoot] = process.argv.slice(2);
if (!baseRoot || !currentRoot) {
  throw new Error('Usage: node scripts/reports/check-coverage-regression.mjs <base> <current>');
}

const basePath = realpathSync(baseRoot);
const currentPath = realpathSync(currentRoot);
for (const suite of suites) {
  const base = readSummary(basePath, suite);
  const current = readSummary(currentPath, suite);
  compare(suite, base.get('total'), current.get('total'), true);

  if (suite.startsWith('packages/')) {
    for (const [file, counts] of current) {
      if (file !== 'total' && base.has(file)) compare(file, base.get(file), counts);
    }
  }
}
