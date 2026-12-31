import {
  compileTokenContractPreview,
  type TokenCompilePreviewResult,
  type TokenContractV1,
  type TokenFigmaBindingManifest,
} from '../../packages/token-contract/src';
import { startCpuProfile } from './token-compile-profile.cpu';
import {
  createAppliedManifest,
  createProfileContract,
  patchContract,
} from './token-compile-profile.fixtures';

type Scenario = 'cold' | 'populated-manifest' | 'single-token-patch';

type MemorySnapshot = {
  heapUsed: number;
  rss: number;
};

type Sample = {
  durationMs: number;
  heapAfterBytes?: number;
  heapBeforeBytes?: number;
  heapDeltaAfterBytes?: number;
  operationCount: number;
  retainedDeltaBytes?: number;
  retainedHeapBytes?: number;
  rssAfterBytes?: number;
  rssBeforeBytes?: number;
  rssRetainedBytes?: number;
  variableCount: number;
};

type Summary = {
  medianMs: number;
  observedHeapAfterBytes?: number;
  p95Ms: number;
  retainedHeapBytes?: number;
};

const defaultSizes = [500, 1_000, 2_000, 4_000, 8_000];
const defaultRepetitions = 10;
const defaultWarmups = 3;

const isScenario = (value: string | undefined): value is Scenario =>
  value === 'cold' || value === 'populated-manifest' || value === 'single-token-patch';

const parsePositiveInteger = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const parseSizes = (value: string | undefined): number[] => {
  if (!value) return defaultSizes;
  const parsed = value
    .split(',')
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isInteger(item) && item >= 0);
  return parsed.length > 0 ? parsed : defaultSizes;
};

const readOption = (name: string): string | undefined => {
  const prefix = `--${name}=`;
  return process.argv.find((argument) => argument.startsWith(prefix))?.slice(prefix.length);
};

const memorySnapshot = (): MemorySnapshot => {
  const memory = process.memoryUsage();
  return { heapUsed: memory.heapUsed, rss: memory.rss };
};

const collectRetainedMemory = (): MemorySnapshot => {
  if (typeof globalThis.gc === 'function') globalThis.gc();
  return memorySnapshot();
};

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const lower = sorted[middle - 1] ?? sorted[middle] ?? 0;
  const upper = sorted[middle] ?? 0;
  return sorted.length % 2 === 0 ? (lower + upper) / 2 : upper;
};

const percentile = (values: readonly number[], percentileValue: number): number => {
  const sorted = [...values].sort((left, right) => left - right);
  const index = Math.min(sorted.length - 1, Math.ceil(sorted.length * percentileValue) - 1);
  return sorted[index] ?? 0;
};

const compileScenario = (input: {
  contract: TokenContractV1;
  manifest?: TokenFigmaBindingManifest;
  patchPath?: string;
  scenario: Scenario;
}): TokenCompilePreviewResult => {
  if (input.scenario === 'single-token-patch') {
    return compileTokenContractPreview({
      contract: input.contract,
      existingManifest: input.manifest,
      options: { changedPaths: input.patchPath ? [input.patchPath] : undefined },
    });
  }
  return compileTokenContractPreview({
    contract: input.contract,
    existingManifest: input.manifest,
  });
};

const assertValidPreview = (preview: TokenCompilePreviewResult, label: string): void => {
  if (preview.diagnostics.length > 0) {
    throw new Error(`${label} has ${preview.diagnostics.length} compile diagnostics`);
  }
};

const measureScenario = async (input: {
  contract: TokenContractV1;
  cpuProfilePath?: string;
  manifest?: TokenFigmaBindingManifest;
  patchPath?: string;
  repetitions: number;
  scenario: Scenario;
  warmups: number;
}): Promise<{ samples: Sample[]; summary: Summary }> => {
  for (let index = 0; index < input.warmups; index += 1) {
    assertValidPreview(compileScenario(input), `${input.scenario} warmup`);
  }

  const samples: Sample[] = [];
  const profiler = input.cpuProfilePath ? await startCpuProfile(input.cpuProfilePath) : undefined;
  try {
    for (let index = 0; index < input.repetitions; index += 1) {
      if (profiler) {
        const startedAt = performance.now();
        const result = compileScenario(input);
        assertValidPreview(result, input.scenario);
        const durationMs = performance.now() - startedAt;
        const operationCount = result.plan.applyOperations?.length ?? 0;
        const variableCount = result.plan.variablesPlan?.length ?? 0;
        samples.push({ durationMs, operationCount, variableCount });
        continue;
      }

      const memoryBefore = collectRetainedMemory();
      const startedAt = performance.now();
      const result = compileScenario(input);
      assertValidPreview(result, input.scenario);
      const durationMs = performance.now() - startedAt;
      const memoryAfter = memorySnapshot();
      const memoryRetained = collectRetainedMemory();
      const operationCount = result.plan.applyOperations?.length ?? 0;
      const variableCount = result.plan.variablesPlan?.length ?? 0;
      samples.push({
        durationMs,
        heapAfterBytes: memoryAfter.heapUsed,
        heapBeforeBytes: memoryBefore.heapUsed,
        heapDeltaAfterBytes: memoryAfter.heapUsed - memoryBefore.heapUsed,
        operationCount,
        retainedDeltaBytes: memoryRetained.heapUsed - memoryBefore.heapUsed,
        retainedHeapBytes: memoryRetained.heapUsed,
        rssAfterBytes: memoryAfter.rss,
        rssBeforeBytes: memoryBefore.rss,
        rssRetainedBytes: memoryRetained.rss,
        variableCount,
      });
    }
  } finally {
    await profiler?.stop();
  }
  const durations = samples.map((sample) => sample.durationMs);
  const heapAfterValues = samples.flatMap((sample) =>
    sample.heapAfterBytes === undefined ? [] : [sample.heapAfterBytes],
  );
  const retainedHeapValues = samples.flatMap((sample) =>
    sample.retainedHeapBytes === undefined ? [] : [sample.retainedHeapBytes],
  );
  return {
    samples,
    summary: {
      medianMs: median(durations),
      observedHeapAfterBytes: heapAfterValues.length > 0 ? Math.max(...heapAfterValues) : undefined,
      p95Ms: percentile(durations, 0.95),
      retainedHeapBytes:
        retainedHeapValues.length > 0 ? Math.max(...retainedHeapValues) : undefined,
    },
  };
};

const main = async (): Promise<void> => {
  const cpuProfilePath = readOption('cpu-profile');
  const repetitions = parsePositiveInteger(readOption('repetitions'), defaultRepetitions);
  const selectedScenario = readOption('scenario');
  const sizes = parseSizes(readOption('sizes'));
  const warmups = parsePositiveInteger(readOption('warmups'), defaultWarmups);
  if (cpuProfilePath && (sizes.length !== 1 || !isScenario(selectedScenario))) {
    throw new Error(
      '--cpu-profile requires exactly one --sizes value and one valid --scenario value',
    );
  }
  const report = [] as Array<Record<string, unknown>>;
  for (const requestedTokenCount of sizes) {
    const { contract, patchPath } = createProfileContract(requestedTokenCount);
    const initial = compileTokenContractPreview({ contract });
    assertValidPreview(initial, `initial ${requestedTokenCount}`);
    const manifest = createAppliedManifest(initial);
    const patchedContract = patchContract(contract, patchPath);
    const scenarios: Array<{
      contract: TokenContractV1;
      manifest?: TokenFigmaBindingManifest;
      patchPath?: string;
      scenario: Scenario;
    }> = [
      { contract, scenario: 'cold' },
      { contract, manifest, scenario: 'populated-manifest' },
      {
        contract: patchedContract,
        manifest,
        patchPath,
        scenario: 'single-token-patch',
      },
    ];
    const scenarioReports: Array<Record<string, unknown>> = [];
    for (const scenario of scenarios) {
      if (isScenario(selectedScenario) && scenario.scenario !== selectedScenario) continue;
      const measured = await measureScenario({
        ...scenario,
        cpuProfilePath,
        repetitions,
        warmups,
      });
      const first = measured.samples[0];
      if (!first) throw new Error('Profile did not produce a sample');
      scenarioReports.push({
        requestedTokenCount,
        scenario: scenario.scenario,
        resultOperationCount: first.operationCount,
        resultVariableCount: first.variableCount,
        ...measured.summary,
        samples: measured.samples,
      });
    }
    report.push(...scenarioReports);
  }
  console.log(
    JSON.stringify(
      {
        command: 'node --expose-gc token-compile-profile.mjs',
        heapMeasurement:
          'heapBeforeBytes is sampled after explicit GC; heapAfterBytes is post-compile before GC; retainedHeapBytes is post-GC while the result remains live. Run one size and scenario per process for memory comparisons.',
        repetitions,
        selectedScenario: isScenario(selectedScenario) ? selectedScenario : 'all',
        cpuProfilePath,
        sizes,
        warmups,
        report,
      },
      null,
      2,
    ),
  );
};

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
