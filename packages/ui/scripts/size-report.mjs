import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import postcss from 'postcss';

const packageRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const distRoot = join(packageRoot, 'dist');
const reportRoot = join(packageRoot, '.temp');
const reportPath = join(reportRoot, 'size-report.json');
const withConsumer = process.argv.includes('--with-consumer');
const require = createRequire(import.meta.url);
const prior = await readFile(reportPath, 'utf8')
  .then((value) => JSON.parse(value))
  .catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });

async function filesIn(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name === '.DS_Store' || entry.name.startsWith('._')) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await filesIn(path)));
    else files.push(path);
  }
  return files;
}

function category(path) {
  if (/\.d\.[cm]ts$/.test(path)) return 'declarations';
  if (path.endsWith('.css')) return 'css';
  if (path.startsWith('generated/')) return 'generatedJavaScript';
  if (path.startsWith('components/')) return 'componentJavaScript';
  if (path.startsWith('system/')) return 'systemJavaScript';
  return 'other';
}

function sizes(value) {
  const bytes = Buffer.from(value);
  return {
    raw: bytes.byteLength,
    gzip: gzipSync(bytes).byteLength,
    brotli: brotliCompressSync(bytes).byteLength,
  };
}

function cssStats(source) {
  const result = { rules: 0, selectors: 0, keyframes: 0 };
  const sheet = postcss.parse(source);
  sheet.walkRules((rule) => {
    result.rules++;
    result.selectors += rule.selectors?.length ?? 1;
  });
  sheet.walkAtRules('keyframes', () => result.keyframes++);
  return result;
}

const files = await filesIn(distRoot);
const groups = {};
const hashes = new Map();
const largest = [];
for (const path of files) {
  const relativePath = relative(distRoot, path);
  const bytes = await readFile(path);
  const size = sizes(bytes);
  const groupName = category(relativePath);
  groups[groupName] ??= { files: 0, raw: 0, gzip: 0, brotli: 0 };
  const group = groups[groupName];
  group.files++;
  for (const key of ['raw', 'gzip', 'brotli']) group[key] += size[key];
  largest.push({ path: relativePath, ...size });
  const hash = createHash('sha256').update(bytes).digest('hex');
  hashes.set(hash, [...(hashes.get(hash) ?? []), { path: relativePath, raw: size.raw }]);
}
const duplicates = [...hashes.values()].filter((entries) => entries.length > 1);
const total = (key) => Object.values(groups).reduce((sum, group) => sum + group[key], 0);
const report = {
  schemaVersion: 2,
  createdAt: new Date().toISOString(),
  fileCount: files.length,
  groups,
  totals: {
    raw: total('raw'),
    gzip: total('gzip'),
    brotli: total('brotli'),
    cssRaw: groups.css?.raw ?? 0,
  },
  duplicateGroups: duplicates.length,
  duplicateBytes: duplicates.reduce(
    (sum, entries) => sum + (entries.length - 1) * entries[0].raw,
    0,
  ),
  largestFiles: largest.sort((a, b) => b.raw - a.raw).slice(0, 10),
};

const archivePath = join(tmpdir(), `sambl-ui-size-${process.pid}.tgz`);
const archive = spawnSync(
  'tar',
  [
    '--exclude=.DS_Store',
    '--exclude=._*',
    '-czf',
    archivePath,
    '-C',
    packageRoot,
    'dist',
    'package.json',
    'README.md',
  ],
  { env: { ...process.env, COPYFILE_DISABLE: '1' } },
);
if (archive.status !== 0) throw new Error('Could not measure package tarball');
report.archiveTarGzipBytes = (await stat(archivePath)).size;
await rm(archivePath);

// These payloads belong to @sambl/ui-config. They are not bytes shipped by @sambl/ui
// or loaded by a bare component import. A consumer chooses exactly one of them.
const { platformImports } = require('@sambl/ui-config/platforms');
report.platformConfigs = Object.fromEntries(
  Object.entries(platformImports).map(([mode, path]) => {
    const { config } = require(path);
    return [
      mode,
      { data: sizes(JSON.stringify(config)), css: sizes(config.css), ...cssStats(config.css) },
    ];
  }),
);

if (withConsumer) {
  await mkdir(reportRoot, { recursive: true });
  const consumerPath = join(reportRoot, 'consumer-size.json');
  const smokePath = join(packageRoot, '../../apps/ui-storybook/tooling/bundle-smoke.mjs');
  const smoke = spawnSync(process.execPath, [smokePath, `--report-json=${consumerPath}`], {
    cwd: packageRoot,
    encoding: 'utf8',
  });
  if (smoke.status !== 0)
    throw new Error(`Button consumer smoke failed:\n${smoke.stdout}\n${smoke.stderr}`);
  report.buttonConsumer = JSON.parse(await readFile(consumerPath, 'utf8'));
  const { compileUiConfigPlatforms, createUiConfigPlatformsArchive } = require('@sambl/ui-config');
  const { createDefaultTokenContract } = require('@sambl/token-contract');
  const compilerRequire = createRequire(require.resolve('@sambl/ui-config'));
  const { unzipSync } = compilerRequire('fflate');
  const zip = createUiConfigPlatformsArchive(
    compileUiConfigPlatforms(createDefaultTokenContract()),
  );
  const contents = unzipSync(zip);
  const manifest = JSON.parse(Buffer.from(contents['platforms.json']).toString());
  report.configArchive = {
    compressed: zip.byteLength,
    raw: Object.values(contents).reduce((sum, bytes) => sum + bytes.byteLength, 0),
    files: Object.keys(contents).length,
    platforms: Object.fromEntries(
      Object.entries(manifest).map(([mode, path]) => {
        const prefix = path.replace(/^\.\//, '').replace(/config$/, '');
        return [
          mode,
          Object.entries(contents)
            .filter(([name]) => name.startsWith(prefix))
            .reduce((sum, [, bytes]) => sum + bytes.byteLength, 0),
        ];
      }),
    ),
  };
}
if (prior?.budgetPass)
  report.previous = {
    createdAt: prior.createdAt,
    totals: prior.totals,
    archiveTarGzipBytes: prior.archiveTarGzipBytes,
  };

const budgets = {
  libraryRawBytes: 1_500_000,
  libraryArchiveBytes: 250_000,
  libraryCssBytes: 0,
  bareButtonJavaScriptBytes: 140_000,
  bareButtonJavaScriptGzipBytes: 20_000,
  selectedButtonJavaScriptBytes: 75_000,
  selectedButtonJavaScriptGzipBytes: 18_000,
  selectedConfigBytes: 25_000,
  platformDataBytes: 1_200_000,
  platformDataGzipBytes: 80_000,
  platformCssBytes: 625_000,
  platformCssGzipBytes: 45_000,
  archiveBytesPerPlatform: 80_000,
  archiveExtractedBytesPerPlatform: 1_150_000,
};
report.budgets = budgets;
report.budgetExplanation =
  'UI library excludes all design CSS/configs. External per-platform budgets cover the full component set (not a Button-only stylesheet). ZIP holds every independent platform, so its limit scales with mode count; per-platform limits still catch growth. Reset CSS is provider-owned JavaScript data and is not a CSS side effect.';
const modeCount = Object.keys(report.platformConfigs).length;
report.budgetPass =
  report.totals.raw <= budgets.libraryRawBytes &&
  report.archiveTarGzipBytes <= budgets.libraryArchiveBytes &&
  report.totals.cssRaw === budgets.libraryCssBytes &&
  Object.values(report.platformConfigs).every(
    ({ data, css }) =>
      data.raw <= budgets.platformDataBytes &&
      data.gzip <= budgets.platformDataGzipBytes &&
      css.raw <= budgets.platformCssBytes &&
      css.gzip <= budgets.platformCssGzipBytes,
  ) &&
  (!report.configArchive ||
    (report.configArchive.compressed <= modeCount * budgets.archiveBytesPerPlatform &&
      Object.values(report.configArchive.platforms).every(
        (raw) => raw <= budgets.archiveExtractedBytesPerPlatform,
      ))) &&
  (!report.buttonConsumer ||
    (report.buttonConsumer.initialJavaScript.raw <= budgets.bareButtonJavaScriptBytes &&
      report.buttonConsumer.initialJavaScript.gzip <= budgets.bareButtonJavaScriptGzipBytes &&
      report.buttonConsumer.selectedJavaScript.raw <= budgets.selectedButtonJavaScriptBytes &&
      report.buttonConsumer.selectedJavaScript.gzip <= budgets.selectedButtonJavaScriptGzipBytes &&
      report.buttonConsumer.selectedConfig.bytes <= budgets.selectedConfigBytes &&
      report.buttonConsumer.vite.total.raw <= budgets.selectedButtonJavaScriptBytes &&
      report.buttonConsumer.vite.total.gzip <= budgets.selectedButtonJavaScriptGzipBytes &&
      report.buttonConsumer.initialCss.raw === 0));
await mkdir(reportRoot, { recursive: true });
await writeFile(reportPath, JSON.stringify(report, null, 2));
process.stdout.write(
  `@sambl/ui runtime: ${report.totals.raw} B raw, ${report.archiveTarGzipBytes} B tar.gz, ${report.totals.cssRaw} B CSS\n`,
);
for (const [mode, { data, css, rules, selectors }] of Object.entries(report.platformConfigs))
  process.stdout.write(
    `External ${mode} config: ${data.raw}/${data.gzip}/${data.brotli} B raw/gzip/Brotli; CSS ${css.raw} B, ${rules} rules, ${selectors} selectors\n`,
  );
if (report.buttonConsumer)
  process.stdout.write(
    `Bare Button: ${report.buttonConsumer.initialJavaScript.raw}/${report.buttonConsumer.initialJavaScript.gzip} B JS raw/gzip, 0 B CSS; with web config+provider: ${report.buttonConsumer.configuredJavaScript.raw}/${report.buttonConsumer.configuredJavaScript.gzip} B JS raw/gzip\nSelected Button + provider: ${report.buttonConsumer.selectedJavaScript.raw}/${report.buttonConsumer.selectedJavaScript.gzip}/${report.buttonConsumer.selectedJavaScript.brotli} B JS raw/gzip/Brotli\n`,
  );
if (report.buttonConsumer) {
  const { js, css, total } = report.buttonConsumer.vite;
  process.stdout.write(
    `Vite Button + provider: ${js.raw} B JS + ${css.raw} B CSS, ${total.raw}/${total.gzip}/${total.brotli} B combined raw/gzip/Brotli\n`,
  );
}
if (report.configArchive)
  process.stdout.write(
    `All ${modeCount} platform config ZIP: ${report.configArchive.compressed} B compressed, ${report.configArchive.raw} B extracted\n`,
  );
if (report.previous?.totals)
  process.stdout.write(
    `Library delta: ${report.totals.raw - report.previous.totals.raw} B raw, ${report.totals.cssRaw - report.previous.totals.cssRaw} B CSS\n`,
  );
process.stdout.write(`Report: ${reportPath}\n`);
if (!report.budgetPass) throw new Error('Bundle-size budget exceeded; inspect size-report.json');
