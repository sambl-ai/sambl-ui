import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repositoryUrl = 'git+https://github.com/sambl-ai/sambl-ui.git';
export const packageOrder = [
  ['token-contract', '@sambl/token-contract'],
  ['ui-config', '@sambl/ui-config'],
  ['icons-generator', '@sambl/icons-generator'],
  ['ui', '@sambl/ui'],
  ['icons', '@sambl/icons'],
  ['create-app', '@sambl/create-app'],
];

const root = fileURLToPath(new URL('../../', import.meta.url));
const internalNames = new Set(packageOrder.map(([, name]) => name));
const localProtocol = /^(?:workspace:|catalog:|file:|link:|portal:)/;

function packageFile(name, version) {
  return `${name.replace(/^@/, '').replace('/', '-')}-${version}.tgz`;
}

function archiveText(archive, path) {
  return execFileSync('tar', ['-xOzf', archive, `package/${path}`], { encoding: 'utf8' });
}

function archiveManifest(archive) {
  const paths = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n');
  assert(paths.includes('package/package.json'), `Missing manifest in ${basename(archive)}`);
  for (const path of ['package/README.md', 'package/LICENSE']) {
    assert(paths.includes(path), `Missing ${path} in ${basename(archive)}`);
  }
  return JSON.parse(archiveText(archive, 'package.json'));
}

function archiveTemplates(archive) {
  return ['next', 'tanstack'].map((template) => {
    const entries = JSON.parse(archiveText(archive, `packed-templates/${template}/_files.json`));
    assert(Array.isArray(entries), `${template} template inventory is invalid`);
    const definition = entries.find(({ path }) => path === 'package.json');
    assert(definition?.file, `${template} template manifest is missing`);
    assert.match(definition.file, /^blobs\/\d+$/);
    return JSON.parse(archiveText(archive, `packed-templates/${definition.file}`));
  });
}

function validateManifest(manifest, folder, name, { packed = true } = {}) {
  assert.equal(manifest.name, name);
  assert.match(manifest.version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/);
  assert.equal(manifest.private, undefined, `${name} cannot be private`);
  assert.equal(manifest.publishConfig?.access, 'public');
  assert.equal(manifest.license, 'MIT');
  assert.equal(manifest.repository?.type, 'git');
  assert.equal(manifest.repository?.url, repositoryUrl);
  assert.equal(manifest.repository?.directory, `packages/${folder}`);
  if (packed) {
    assert.equal(
      manifest.devDependencies,
      undefined,
      `${name} was packed without the workspace hook`,
    );
    for (const field of [
      'dependencies',
      'optionalDependencies',
      'peerDependencies',
      'devDependencies',
    ]) {
      for (const [dependency, version] of Object.entries(manifest[field] ?? {})) {
        assert(!localProtocol.test(version), `${name} has a local ${dependency} dependency`);
      }
    }
  }
  return manifest;
}

function validateInternalDependencies(manifests, templateManifests) {
  const versions = new Map(manifests.map((manifest) => [manifest.name, manifest.version]));
  for (const manifest of manifests) {
    for (const field of [
      'dependencies',
      'optionalDependencies',
      'peerDependencies',
      'devDependencies',
    ]) {
      for (const [dependency, range] of Object.entries(manifest[field] ?? {})) {
        if (!internalNames.has(dependency)) continue;
        const version = versions.get(dependency);
        assert(version, `Unknown ${dependency} dependency`);
        assert(
          [version, `^${version}`, `~${version}`].includes(range),
          `${manifest.name} references ${dependency}@${range}, expected ${version}`,
        );
      }
    }
  }
  assert.equal(manifests.at(-1)?.name, '@sambl/create-app');
  const required = ['@sambl/token-contract', '@sambl/ui-config', '@sambl/ui', '@sambl/icons'];
  for (const [index, template] of templateManifests.entries()) {
    const dependencies = Object.keys(template.dependencies ?? {}).filter((name) =>
      name.startsWith('@sambl/'),
    );
    assert.deepEqual(
      dependencies.sort(),
      [...required].sort(),
      `Template ${index} Sambl dependencies`,
    );
    for (const name of required) {
      assert.equal(
        template.dependencies[name],
        versions.get(name),
        `Template ${index} requires ${name}`,
      );
    }
  }
}

function archiveVersion(archives, name) {
  const prefix = `${name.replace(/^@/, '').replace('/', '-')}-`;
  const files = archives.filter(
    (file) =>
      file.startsWith(prefix) &&
      /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?\.tgz$/.test(file.slice(prefix.length)),
  );
  assert.equal(files.length, 1, `Expected one archive for ${name}`);
  return files[0].slice(prefix.length, -4);
}

export async function inspectRelease(directory, { checkSource = false } = {}) {
  const archives = (await readdir(directory)).filter((file) => file.endsWith('.tgz'));
  assert.equal(
    archives.length,
    packageOrder.length,
    'Expected only the six Sambl release archives',
  );
  const entries = [];
  const manifests = [];
  let templateManifests;
  for (const [folder, name] of packageOrder) {
    const source = checkSource
      ? JSON.parse(await readFile(join(root, 'packages', folder, 'package.json'), 'utf8'))
      : undefined;
    const version = source?.version ?? archiveVersion(archives, name);
    const file = packageFile(name, version);
    const archive = join(directory, file);
    const manifest = validateManifest(archiveManifest(archive), folder, name);
    assert.equal(manifest.version, version);
    if (source) validateManifest(source, folder, name, { packed: false });
    if (folder === 'create-app') {
      templateManifests = archiveTemplates(archive);
      if (checkSource) {
        for (const [index, template] of ['next', 'tanstack'].entries()) {
          const sourceTemplate = JSON.parse(
            await readFile(
              join(root, 'packages', folder, 'templates', template, 'package.json'),
              'utf8',
            ),
          );
          assert.deepEqual(
            templateManifests[index],
            sourceTemplate,
            `${template} packed template differs from source`,
          );
        }
      }
    }
    const contents = await readFile(archive);
    entries.push({
      name,
      version,
      file,
      sha256: createHash('sha256').update(contents).digest('hex'),
    });
    manifests.push(manifest);
  }
  validateInternalDependencies(manifests, templateManifests);
  return entries;
}

export async function prepareRelease(directory, commit, publishTag = null) {
  assert.match(commit, /^[0-9a-f]{40}$/);
  const plan = {
    schemaVersion: 1,
    commit,
    publishTag,
    packages: await inspectRelease(directory, { checkSource: true }),
  };
  await writeFile(join(directory, 'release-plan.json'), `${JSON.stringify(plan, null, 2)}\n`);
  return plan;
}

export async function checkRelease(directory, expectedCommit) {
  const plan = JSON.parse(await readFile(join(directory, 'release-plan.json'), 'utf8'));
  assert.equal(plan.schemaVersion, 1);
  assert.equal(plan.commit, expectedCommit);
  assert.deepEqual(plan.packages, await inspectRelease(directory));
  return plan;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, directory, commit, publishTag] = process.argv.slice(2);
  assert(['prepare', 'check'].includes(mode), 'Use prepare or check');
  assert(directory && commit, 'Pass the archive directory and commit SHA');
  const plan =
    mode === 'prepare'
      ? await prepareRelease(resolve(directory), commit, publishTag || null)
      : await checkRelease(resolve(directory), commit);
  console.log(
    `${mode === 'prepare' ? 'Prepared' : 'Checked'} ${plan.packages.length} release archives from ${plan.commit}`,
  );
}
