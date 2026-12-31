import { generateIcons } from '@sambl/icons-generator';

await generateIcons({ inputDir: 'raw-icons/mono', outputDir: 'src/icons/mono' });
await generateIcons({
  inputDir: 'raw-icons/color',
  outputDir: 'src/icons/color',
  colorMode: 'preserve',
});
