#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { generateIcons } from './generate-icons';

try {
  const { values } = parseArgs({
    options: {
      input: { type: 'string' },
      output: { type: 'string' },
      'color-mode': { type: 'string', default: 'monochrome' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(
      'sambl-icons --input raw-icons --output src/icons [--color-mode monochrome|preserve]',
    );
  } else {
    if (!values.input || !values.output) throw new Error('--input and --output are required');
    const mode = values['color-mode'];
    if (mode !== 'monochrome' && mode !== 'preserve') throw new Error('Unknown --color-mode');
    const icons = await generateIcons({
      inputDir: values.input,
      outputDir: values.output,
      colorMode: mode,
    });
    console.log(`Generated ${icons.length} icons in ${values.output}`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
