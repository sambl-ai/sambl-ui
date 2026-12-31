import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { API } from 'typescript/async';
import { describe, expect, it } from 'vitest';

const samples = {
  width: '<Box width="|" />',
  height: '<Box height="|" />',
  boxSize: '<Box boxSize="|" />',
  groupedBoxSize: '<Box md={{ boxSize: "|" }} />',
  responsiveBoxSize: '<Box boxSize={{ md: "|" }} />',
  minBoxSize: '<Box minBoxSize="|" />',
  groupedMinBoxSize: '<Box md={{ minBoxSize: "|" }} />',
  responsiveMinBoxSize: '<Box minBoxSize={{ md: "|" }} />',
  maxBoxSize: '<Box maxBoxSize="|" />',
  groupedMaxBoxSize: '<Box md={{ maxBoxSize: "|" }} />',
  responsiveMaxBoxSize: '<Box maxBoxSize={{ md: "|" }} />',
  padding: '<Box padding="|" />',
  margin: '<Box margin="|" />',
  color: '<Box color="|" />',
  background: '<Box background="|" />',
  mediaKeys: '<Box margin={{ | }} />',
  // A dangling `m` still yields only global suggestions in TypeScript 7.1.
  mediaPartial: '<Box margin={{ m|d: "300" }} />',
  maxMediaPartial: '<Box margin={{ maxM|d: "300" }} />',
  mediaValue: '<Box margin={{ md: "|" }} />',
  groupedKeys: '<Box md={{ | }} />',
  buttonSize: '<Button.Root size={{ md: "|" }} />',
} as const;

function within<T>(promise: Promise<T>, milliseconds: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`TypeScript ${label} timed out`)), milliseconds);
    }),
  ]).finally(() => clearTimeout(timer));
}

describe('native TypeScript completion results', () => {
  it('suggests scoped tokens, responsive keys and generated recipe values', async () => {
    const directory = await mkdtemp(join(process.cwd(), '.typegen-test-'));
    const positions = new Map<string, number>();
    const config = join(directory, 'tsconfig.json');
    const api = new API({ cwd: process.cwd() });
    try {
      for (const [name, jsx] of Object.entries(samples)) {
        const source = `import { Box } from '../src/components/layout';\nimport { Button } from '../src/components/button';\n${jsx};`;
        positions.set(name, source.indexOf('|'));
        await writeFile(join(directory, `${name}.tsx`), source.replace('|', ''));
      }
      await writeFile(
        join(directory, 'valid.tsx'),
        'import { Box } from \'../src/components/layout\';\n<Box padding="20px" margin="300" color="#fff" md={{ padding: \'300\' }} />;',
      );
      await writeFile(
        config,
        JSON.stringify({
          compilerOptions: {
            jsx: 'react-jsx',
            moduleResolution: 'Bundler',
            module: 'ESNext',
            target: 'ES2022',
            strict: true,
            skipLibCheck: true,
            allowJs: true,
            noEmit: true,
          },
          include: ['*.tsx'],
        }),
      );

      const snapshot = await within(
        api.createSnapshot({ openProjects: [config] }),
        10_000,
        'snapshot',
      );
      try {
        const project = snapshot.getConfiguredProject(config);
        if (!project) throw new Error('TypeScript did not open the completion test project');
        const cache = new Map<keyof typeof samples, Promise<Set<string>>>();
        const names = (name: keyof typeof samples): Promise<Set<string>> => {
          const cached = cache.get(name);
          if (cached) return cached;
          const position = positions.get(name);
          if (position === undefined) throw new Error(`No position for ${name}`);
          const completion = within(
            project.languageService.getCompletionsAtPosition(
              join(directory, `${name}.tsx`),
              position,
            ),
            10_000,
            `${name} completion`,
          ).then(
            (result) => new Set(result?.entries.map((entry) => entry.name.replace(/\?$/, ''))),
          );
          cache.set(name, completion);
          return completion;
        };

        const dimensions = await names('width');
        expect(dimensions).toContain('core.size.300');
        for (const name of [
          'height',
          'boxSize',
          'groupedBoxSize',
          'responsiveBoxSize',
          'minBoxSize',
          'groupedMinBoxSize',
          'responsiveMinBoxSize',
          'maxBoxSize',
          'groupedMaxBoxSize',
          'responsiveMaxBoxSize',
        ] as const) {
          expect(await names(name)).toEqual(dimensions);
        }
        expect(await names('padding')).toContain('300');
        expect(await names('margin')).toContain('300');
        const color = await names('color');
        expect(color).toContain('colors.content.brand-primary');
        expect(color).toContain('palette.brand.500');
        const background = await names('background');
        expect(background).toContain('colors.background.brand-high');
        for (const forbidden of [
          'ButtonHighlight',
          'AppWorkspace',
          'shadow.100',
          'core.palette.brand.500',
        ]) {
          expect(color).not.toContain(forbidden);
          expect(background).not.toContain(forbidden);
        }
        expect(await names('mediaKeys')).toContain('md');
        expect(await names('mediaKeys')).toContain('maxMd');
        expect(await names('mediaPartial')).toContain('md');
        expect(await names('maxMediaPartial')).toContain('maxMd');
        expect(await names('mediaValue')).toContain('300');
        expect(await names('groupedKeys')).toContain('padding');
        expect(await names('buttonSize')).toContain('400');
        expect(
          await within(
            project.program.getSemanticDiagnostics(join(directory, 'valid.tsx')),
            10_000,
            'diagnostics',
          ),
        ).toEqual([]);
      } finally {
        await within(snapshot.dispose(), 5_000, 'snapshot disposal');
      }
    } finally {
      try {
        await within(api.close(), 5_000, 'close');
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    }
  }, 30_000);
});
