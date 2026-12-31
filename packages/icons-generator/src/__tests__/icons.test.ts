import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createIconIndex, generateIcons, prepareIcons, transformIcon } from '../index';

const directories: string[] = [];
const directory = async () => {
  const path = await mkdtemp(join(tmpdir(), 'sambl-icons-'));
  directories.push(path);
  return path;
};
afterEach(async () => {
  for (const path of directories.splice(0)) await rm(path, { recursive: true, force: true });
});

describe('SVG components', () => {
  it('allows local fragments while keeping their IDs scoped', async () => {
    const code = await transformIcon(
      '<svg viewBox="0 0 20 20"><defs><path id="local-mark" d="M1 1h4"/></defs><use href="#local-mark"/></svg>',
      'MarkIcon',
    );
    expect(code).toContain('"-local-mark"');
    expect(code).toContain('href={');
  });
  it('keeps geometry and none while exposing fills, strokes and inherited paints through currentColor', async () => {
    const code = await transformIcon(
      '<svg viewBox="0 0 32 16" color="red"><path fill="none" stroke="#111" stroke-width="2" d="M1 1h8"/><circle cx="4" cy="4" r="2"/></svg>',
      'TestIcon',
    );
    expect(code).toContain('viewBox="0 0 32 16"');
    expect(code).toContain('fill="currentColor"');
    expect(code).toContain('fill="none"');
    expect(code).toContain('stroke="currentColor"');
    expect(code).toContain('strokeWidth={2}');
    expect(code).toContain('{...props}');
    expect(code).not.toContain('color="red"');
    expect(code).toContain('props: IconProps');
  });

  it('preserves authored paints and isolates gradient and clip references per render instance', async () => {
    const code = await transformIcon(
      '<svg viewBox="0 0 24 24"><defs><linearGradient id="fff"><stop stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient><clipPath id="clip"><rect width="12" height="24"/></clipPath></defs><path fill="url(#fff)" clip-path="url(#clip)" d="M0 0h24v24H0z"/><path fill="#fff" d="M0 0h2v2H0z"/></svg>',
      'GradientIcon',
      'preserve',
    );
    expect(code).toContain('useId()');
    expect(code).toContain('id={iconId + "-fff"}');
    expect(code).toContain('"url(#" + iconId + "-fff" + ")"');
    expect(code).toContain('"-clip"');
    expect(code).toContain('stopColor="#ff0000"');
    expect(code).toContain('stopColor="#0000ff"');
    expect(code).toContain('fill="#fff"');
    expect(code).not.toContain('currentColor');
  });

  it('retains mask luminance and converts presentation styles without regex XML conversion', async () => {
    const code = await transformIcon(
      '<svg viewBox="0 0 24 24"><defs><mask id="hole"><rect fill="white" width="24" height="24"/><circle fill="black" r="4"/></mask></defs><path style="fill: #ff0000; stroke: #000" mask="url(#hole)" d="M0 0h24v24H0z"/></svg>',
      'MaskedIcon',
    );
    expect(code).toContain('fill="white"');
    expect(code).toContain('fill="black"');
    expect(code).toContain('fill="currentColor"');
    expect(code).toContain('stroke="currentColor"');
  });

  it('keeps individual modes in the same sorted collection', async () => {
    const svg = '<svg viewBox="0 0 16 16"><path fill="#123456" d="M0 0h4v4z"/></svg>';
    const [brand, search] = await prepareIcons([
      { path: 'search.svg', svg },
      { path: 'brand.svg', svg, colorMode: 'preserve' },
    ]);
    expect(brand.source).toContain('#123456');
    expect(search.source).toContain('currentColor');
  });

  it.each([
    '<svg viewBox="0 0 0 0"/>',
    '<svg viewBox="0 0 1 1"><a href="#local"/></svg>',
    '<svg viewBox="0 0 1 1"><script:script/></svg>',
    '<svg viewBox="0 0 1 1"><use href="javascript:alert()"/></svg>',
    '<svg viewBox="0 0 24 24"><script>alert(1)</script></svg>',
    '<svg viewBox="0 0 24 24" onload="alert(1)"/>',
    '<svg viewBox="0 0 24 24"><use href="https://example.com/a.svg"/></svg>',
    '<svg viewBox="0 0 24 24"><path fill="url(https://example.com/a.svg)"/></svg>',
    '<svg viewBox="0 0 24 24"><path id="a"/><path id="a"/></svg>',
    '<svg width="24" height="24"/>',
  ])('rejects invalid or active input before emitting components', async (source) => {
    await expect(transformIcon(source, 'UnsafeIcon')).rejects.toThrow();
  });
});

describe('directory generation', () => {
  it('regenerates deterministically, cleans its obsolete files, and keeps unrelated files', async () => {
    const inputDir = await directory();
    const outputDir = await directory();
    await writeFile(
      join(inputDir, 'arrow-left.svg'),
      '<svg viewBox="0 0 16 16"><path d="M1 1h8"/></svg>',
    );
    await writeFile(join(outputDir, 'notes.md'), 'keep');
    await generateIcons({ inputDir, outputDir });
    const original = await readFile(join(outputDir, 'arrow-left.tsx'), 'utf8');
    await generateIcons({ inputDir, outputDir });
    expect(await readFile(join(outputDir, 'arrow-left.tsx'), 'utf8')).toBe(original);
    expect(original).toContain('ArrowLeftIcon');
    await rm(join(inputDir, 'arrow-left.svg'));
    await writeFile(join(inputDir, 'other.svg'), '<svg viewBox="0 0 16 16"/>');
    await generateIcons({ inputDir, outputDir });
    expect(await readdir(outputDir)).not.toContain('arrow-left.tsx');
    expect(await readFile(join(outputDir, 'notes.md'), 'utf8')).toBe('keep');
  });

  it('rejects export collisions and user file overwrites before changing output', async () => {
    const inputDir = await directory();
    const outputDir = await directory();
    await writeFile(join(inputDir, 'arrow-left.svg'), '<svg viewBox="0 0 16 16"/>');
    await writeFile(join(inputDir, 'arrow_left.svg'), '<svg viewBox="0 0 16 16"/>');
    await expect(generateIcons({ inputDir, outputDir })).rejects.toThrow('Duplicate icon name');
    expect(await readdir(outputDir)).toEqual([]);
    await rm(join(inputDir, 'arrow_left.svg'));
    await writeFile(join(outputDir, 'arrow-left.tsx'), '// my component');
    await expect(generateIcons({ inputDir, outputDir })).rejects.toThrow('not owned');
    expect(await readFile(join(outputDir, 'arrow-left.tsx'), 'utf8')).toBe('// my component');
  });

  it('CLI accepts preserve mode and emits the same files as the API', async () => {
    const inputDir = await directory();
    const apiOutput = await directory();
    const cliOutput = await directory();
    await writeFile(
      join(inputDir, 'brand.svg'),
      '<svg viewBox="0 0 16 16"><path fill="#ffcc00" d="M0 0h4v4H0z"/></svg>',
    );
    await generateIcons({ inputDir, outputDir: apiOutput, colorMode: 'preserve' });
    execFileSync(process.execPath, [
      resolve('dist/cli.js'),
      '--input',
      inputDir,
      '--output',
      cliOutput,
      '--color-mode',
      'preserve',
    ]);
    for (const file of await readdir(apiOutput))
      expect(await readFile(join(cliOutput, file), 'utf8')).toBe(
        await readFile(join(apiOutput, file), 'utf8'),
      );
  });
});

describe('browser preparation', () => {
  it('produces the same component and index as directory generation', async () => {
    const inputDir = await directory();
    const outputDir = await directory();
    const svg = '<svg viewBox="0 0 16 16"><path fill="#ffcc00" d="M0 0h4v4H0z"/></svg>';
    await writeFile(join(inputDir, 'brand.svg'), svg);
    const browser = await prepareIcons([{ path: 'brand.svg', svg }], 'preserve');
    const node = await generateIcons({ inputDir, outputDir, colorMode: 'preserve' });
    expect(browser).toEqual(node);
    expect(createIconIndex(browser)).toBe(await readFile(join(outputDir, 'index.ts'), 'utf8'));
  });

  it('rejects unsupported files, collisions, and invalid SVG before yielding output', async () => {
    await expect(prepareIcons([])).rejects.toThrow('Select at least one SVG');
    await expect(
      prepareIcons([{ path: 'readme.txt', svg: '<svg viewBox="0 0 1 1"/>' }]),
    ).rejects.toThrow('Only .svg');
    await expect(
      prepareIcons([
        { path: 'arrow-left.svg', svg: '<svg viewBox="0 0 1 1"/>' },
        { path: 'arrow_left.svg', svg: '<svg viewBox="0 0 1 1"/>' },
      ]),
    ).rejects.toThrow('Duplicate icon name');
    await expect(
      prepareIcons([{ path: 'broken.svg', svg: '<svg><script/></svg>' }]),
    ).rejects.toThrow('broken.svg:');
  });
});
