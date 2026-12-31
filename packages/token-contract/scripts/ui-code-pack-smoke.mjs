import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkArguments } from './ui-code-arguments.mjs';

const packageRoot = fileURLToPath(new URL('../', import.meta.url));
const uiPackageRoot = fileURLToPath(new URL('../../ui/', import.meta.url));
const temporaryRoot = await mkdtemp(join(tmpdir(), 'sambl-ui-code-pack-'));
const consumer = join(temporaryRoot, 'consumer');
const artifact = join(temporaryRoot, 'reference.json');

const run = (command, args, cwd = packageRoot) =>
  execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

try {
  await mkdir(consumer);
  const packageJson = JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8'));
  const uiPackageJson = JSON.parse(await readFile(join(uiPackageRoot, 'package.json'), 'utf8'));
  run('pnpm', ['pack', '--pack-destination', temporaryRoot]);
  run('pnpm', ['pack', '--pack-destination', temporaryRoot], uiPackageRoot);
  const tarball = join(temporaryRoot, `sambl-token-contract-${packageJson.version}.tgz`);
  const uiTarball = join(temporaryRoot, `sambl-ui-${uiPackageJson.version}.tgz`);
  for (const [packageName, archive] of [
    ['token-contract', tarball],
    ['ui', uiTarball],
  ]) {
    const destination = join(consumer, 'node_modules/@sambl', packageName);
    await mkdir(destination, { recursive: true });
    run('tar', ['-xzf', archive, '-C', destination, '--strip-components=1']);
  }
  const license = await readFile(join(consumer, 'node_modules/@sambl/token-contract/LICENSE'));
  const repositoryLicense = await readFile(join(packageRoot, '../../LICENSE'));
  if (!license.equals(repositoryLicense) || packageJson.license !== 'MIT') {
    throw new Error('Packed CLI does not contain the repository MIT license.');
  }
  const installed = join(consumer, 'node_modules/@sambl/token-contract');
  const { bin: commands } = JSON.parse(await readFile(join(installed, 'package.json'), 'utf8'));
  assert.deepEqual(Object.keys(commands), ['sambl-ui-gen']);
  const bin = join(installed, commands['sambl-ui-gen']);
  for (const router of ['next', 'tanstack']) {
    const snippet = run('node', [bin, 'code', 'link', '--input', `router=${router}`], consumer);
    assert.match(snippet, /<Link asChild>/);
    assert.match(snippet, router === 'next' ? /<NextLink href="\/">/ : /<RouterLink to="\/">/);
  }
  const help = run('node', [bin, '--help'], consumer);
  const button = JSON.parse(run('node', [bin, 'code', 'button', '--json'], consumer)).data;
  assert.deepEqual(button.runtime.components, ['Button']);
  assert.ok(help.includes(button.runtime.command));
  assert.ok(help.includes('samblUi() from @sambl/ui-config/vite'));
  assert.match(help, /starter contract on web/);
  assert.match(help, /--contract <project.json>.*--platform/);
  assert.match(help, /@sambl\/ui-config\/web.*SamblProvider/);
  assert.ok(
    help.includes(
      'pnpm sambl-ui-config --components Button,Icon --platform web --runtime-out ./src/sambl-config.ts',
    ),
  );
  assert.equal(run('node', [bin, 'code', 'button'], consumer), `${button.code}\n`);
  const { createDefaultTokenContract } = await import(
    join(consumer, 'node_modules/@sambl/token-contract/dist/index.js')
  );
  const contract = createDefaultTokenContract();
  assert.equal(contract.components.shared.list.layers.item.extends, 'components.items.list-item');
  const contractFile = join(consumer, 'contract.json');
  const manifestFile = join(consumer, 'node_modules/@sambl/ui/dist/ui-code-api.json');
  const args = ['--contract', contractFile, '--api-manifest', manifestFile, '--json'];
  for (const invalid of [undefined, '{broken']) {
    if (invalid) await writeFile(contractFile, invalid);
    const result = spawnSync('node', [bin, 'code', 'button', ...args], {
      cwd: consumer,
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    const failure = JSON.parse(result.stdout);
    assert.equal(failure.ok, false);
    assert.equal(failure.diagnostics[0].code, 'INVALID_CONTRACT');
    assert.match(failure.diagnostics[0].message, invalid ? /Malformed JSON/ : /Could not read/);
  }
  for (const width of [
    { type: 'number', value: -1 },
    {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'number',
        values: { light: 1, dark: '{core.space.100} - 10000' },
      },
    },
  ]) {
    contract.components.items.button.theme.default.base.root.width = width;
    await writeFile(contractFile, JSON.stringify(contract));
    const result = spawnSync('node', [bin, 'code', 'button', ...args], {
      cwd: consumer,
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    const failure = JSON.parse(result.stdout);
    assert.equal(failure.ok, false);
    assert.equal(failure.diagnostics[0].code, 'INVALID_CONTRACT');
    assert.equal(
      failure.diagnostics[0].path,
      'components.items.button.theme.default.base.root.width',
    );
    assert.equal(failure.data, undefined);
  }
  for (const width of [
    { type: 'number', value: 0 },
    { type: 'string', value: 'calc(100% - 2rem)' },
  ]) {
    contract.components.items.button.theme.default.base.root.width = width;
    await writeFile(contractFile, JSON.stringify(contract));
    assert.equal(JSON.parse(run('node', [bin, 'code', 'button', ...args], consumer)).ok, true);
  }
  run('node', [bin, 'export', '--out', artifact, ...args], consumer);
  const graph = JSON.parse(await readFile(artifact, 'utf8'));
  assert.deepEqual(graph.components.find((node) => node.name === 'list-item').usedBy, [
    { section: 'shared', component: 'list', layer: 'item' },
  ]);
  for (const source of [args, ['--reference', artifact, '--json']]) {
    const request = (...command) => JSON.parse(run('node', [bin, ...command, ...source], consumer));
    assert.equal(request('show', 'list').data.recipeParts['items.list-item'], 'List.Item');
    assert.match(request('code', 'list').data.code, /<List\.Item/);
    assert.deepEqual(
      request('list', '--query', 'SegmentedControl.Item.Label').data.map((row) => [
        row.name,
        row.matchedParts,
      ]),
      [['segmented-control', ['Item.Label']]],
    );
    assert.match(request('code', 'segmented-control').data.code, /<SegmentedControl\.Item\.Label>/);
  }

  const code = JSON.parse(
    run(
      'node',
      [
        bin,
        'code',
        'input',
        '--reference',
        artifact,
        '--size',
        '500',
        '--part',
        'AddonStart',
        '--json',
      ],
      consumer,
    ),
  );
  if (!code.ok || !code.data.code.includes('<Input.AddonStart>')) {
    throw new Error('Packed CLI did not generate the expected Input composition.');
  }
  // The CLI can be hoisted separately from the project's UI package.
  const isolated = join(temporaryRoot, 'isolated');
  await mkdir(isolated);
  run('tar', ['-xzf', tarball, '-C', isolated, '--strip-components=1']);
  const discovered = JSON.parse(
    run('node', [join(isolated, 'dist/ui-code-cli.js'), 'code', 'board', '--json'], consumer),
  );
  if (!discovered.ok || !discovered.data.code.includes('<Board.Root>')) {
    throw new Error('Packed CLI did not discover installed @sambl/ui public API.');
  }
  const shape = JSON.parse(
    run('node', [bin, 'code', 'shape', '--prop', 'shape=circle', '--json'], consumer),
  );
  if (!shape.ok || !shape.data.code.includes('<Shape.Root shape="circle"')) {
    throw new Error('Packed CLI did not use the source-derived Shape public prop.');
  }
  const shapeVector = JSON.parse(
    run('node', [bin, 'code', 'shape', '--part-prop', 'Vector.shape=circle', '--json'], consumer),
  );
  if (
    !shapeVector.ok ||
    !shapeVector.data.code.includes('<Shape.Vector shape="circle" display="inline-block"')
  )
    throw new Error('Packed CLI did not generate the public Shape.Vector part.');
  const chips = JSON.parse(
    run('node', [bin, 'code', 'chips', '--prop', 'layout=single-row', '--json'], consumer),
  );
  const nav = JSON.parse(
    run(
      'node',
      [bin, 'code', 'nav-bar', '--part-prop', 'Center.variant=prominent', '--json'],
      consumer,
    ),
  );
  if (!chips.ok || !chips.data.code.includes('<Chips.Root layout="single-row"'))
    throw new Error('Packed CLI did not apply the Chips Root prop.');
  if (!nav.ok || !nav.data.code.includes('<NavBar.Center variant="prominent"'))
    throw new Error('Packed CLI did not apply the NavBar part prop.');
  for (const [component, flag, value] of [
    ['chips', '--prop', 'layout=grid'],
    ['nav-bar', '--part-prop', 'Center.variant=invalid'],
  ]) {
    try {
      run('node', [bin, 'code', component, flag, value], consumer);
      throw new Error(`Packed CLI accepted invalid ${component} authored prop.`);
    } catch (error) {
      if (error.message === `Packed CLI accepted invalid ${component} authored prop.`) throw error;
      if (error.status === 0 || !error.stderr?.includes('Unsupported'))
        throw new Error(`Packed CLI did not reject invalid ${component} authored prop.`);
    }
  }
  try {
    run('node', [bin, 'code', 'board', '--ui-version', '9.0.0', '--json'], consumer);
    throw new Error('Packed CLI accepted a mismatched @sambl/ui version.');
  } catch (error) {
    if (error.message === 'Packed CLI accepted a mismatched @sambl/ui version.') throw error;
    const failure = JSON.parse(error.stdout ?? '{}');
    if (error.status === 0 || failure.diagnostics?.[0]?.code !== 'UI_VERSION_MISMATCH') {
      throw new Error('Packed CLI did not return structured version failure with nonzero exit.');
    }
  }
  checkArguments({ run, bin, artifact, contractFile, consumer });
  const reference = JSON.parse(await readFile(artifact, 'utf8'));
  if (
    reference.kind !== 'sambl-ui-code-reference' ||
    reference.publicApi?.package?.version !== uiPackageJson.version ||
    !reference.components.some((component) => component.name === 'board')
  ) {
    throw new Error('Packed CLI did not export the expected portable reference.');
  }
  const incompatibleArtifact = join(temporaryRoot, 'incompatible-reference.json');
  await writeFile(
    incompatibleArtifact,
    JSON.stringify({
      ...reference,
      publicApi: {
        ...reference.publicApi,
        package: { name: '@sambl/ui', version: '9.0.0' },
      },
    }),
  );
  try {
    run('node', [bin, 'code', 'button', '--reference', incompatibleArtifact], consumer);
    throw new Error('Packed CLI accepted an incompatible reference artifact.');
  } catch (error) {
    if (error.message === 'Packed CLI accepted an incompatible reference artifact.') throw error;
    if (error.status === 0 || !error.stderr?.includes('UI_VERSION_MISMATCH')) {
      throw new Error('Packed CLI did not reject the incompatible reference artifact.');
    }
  }
  await rm(join(consumer, 'node_modules/@sambl/ui'), { recursive: true, force: true });
  const missingManifest = join(temporaryRoot, 'missing-manifest-consumer');
  await mkdir(join(missingManifest, 'node_modules/@sambl/token-contract'), { recursive: true });
  run('tar', [
    '-xzf',
    tarball,
    '-C',
    join(missingManifest, 'node_modules/@sambl/token-contract'),
    '--strip-components=1',
  ]);
  const tokenOnlyBin = join(
    missingManifest,
    'node_modules/@sambl/token-contract/dist/ui-code-cli.js',
  );
  try {
    run('node', [tokenOnlyBin, 'code', 'button', '--json'], missingManifest);
    throw new Error('Packed CLI generated code without a public API manifest.');
  } catch (error) {
    if (error.message === 'Packed CLI generated code without a public API manifest.') throw error;
    const failure = JSON.parse(error.stdout ?? '{}');
    if (error.status === 0 || failure.diagnostics?.[0]?.code !== 'NEEDS_INPUT') {
      throw new Error('Packed CLI did not reject code without a public API manifest.');
    }
  }
  process.stdout.write('ui-code packed install smoke passed\n');
} finally {
  await rm(temporaryRoot, { recursive: true, force: true });
}
