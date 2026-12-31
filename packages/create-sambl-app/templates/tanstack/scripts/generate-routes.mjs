import { Generator, getConfig } from '@tanstack/router-generator';

// A clean checkout needs route types before the first dev server or build.
await new Generator({ config: getConfig(), root: process.cwd() }).run();
