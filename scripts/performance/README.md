# Token compiler profiling

Run the profiler from the repository root after installing the workspace dependencies. Vite builds a temporary Node entry. The application never imports these scripts.

```sh
node --input-type=module <<'NODE'
import { build } from 'vite';
await build({
  configFile: false,
  build: {
    ssr: 'scripts/performance/token-compile-profile.ts',
    outDir: '.temp/profile',
    rolldownOptions: { output: { entryFileNames: 'token-compile-profile.mjs' } },
  },
});
NODE
node --expose-gc .temp/profile/token-compile-profile.mjs \
  --sizes=0,500,1000,2000,4000,8000 --repetitions=10 --warmups=3 \
  > .temp/profile/sambl-token-compile-scaling.json
```

Size is the number of additional literal palette tokens added to the default contract. Size 0
uses the unmodified default contract. `cold` means compilation without a manifest, not a Figma
creation benchmark. Populated manifests use synthetic native IDs. The patch changes one token;
its dependent plans can also appear in the output. The harness rejects compile diagnostics.

Use `--scenario=cold`, `--scenario=populated-manifest`, or `--scenario=single-token-patch` to isolate
one scenario. For a CPU profile restricted to measured repetitions, use one size and one scenario:

```sh
node --expose-gc .temp/profile/token-compile-profile.mjs \
  --sizes=8000 --scenario=cold --repetitions=10 --warmups=3 \
  --cpu-profile=.temp/profile/sambl-compile-8000-cold.cpuprofile
```

This inspector window starts after fixture creation and warmups. It excludes manual GC and memory
API calls. Normal automatic GC during compile remains part of the profile. Do not substitute its
instrumented duration for the independent wall-time comparison. For broader process diagnostics:

```sh
node --expose-gc --cpu-prof --cpu-prof-dir=/private/tmp \
  .temp/profile/token-compile-profile.mjs --sizes=8000 --scenario=cold
node --expose-gc --heap-prof --heap-prof-interval=32768 --heap-prof-dir=/private/tmp \
  .temp/profile/token-compile-profile.mjs --sizes=8000 --scenario=cold
```

CLI `--cpu-prof` profiles include startup, fixture/manifest construction, warmups and explicit GC as well as
measured compiles. Aggregate self time by function source location across call paths. Do not add
inclusive parent and child durations. Explicit GC time is not a production GC estimate.

`observedHeapAfterBytes` is the largest **post-compile sample**, not the true peak inside a
synchronous compile. Each normal sample includes `heapBeforeBytes` after preliminary GC,
`heapAfterBytes`, `heapDeltaAfterBytes`, `retainedHeapBytes` and `retainedDeltaBytes` after final GC.
The result is kept alive until after the final reading. Absolute readings include live fixtures
and manifest data; endpoint deltas are not total allocated bytes or leak measurements. Run each
size/scenario in a separate process when comparing memory. Heap sampling is statistical and does
not expose Figma's native heap. CPU-window mode omits memory readings.
