import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

type Compiler = {
  compile: (
    source: string,
    options: { jsx: true; format: 'mdx' },
  ) => Promise<{ toString(): string }>;
};

// Reuse the application's MDX toolchain. Plain JS/TS projects don't install or load a Markdown parser.
function compilerPath(root: string) {
  const project = createRequire(join(root, 'package.json'));
  try {
    return project.resolve('@mdx-js/mdx');
  } catch {
    try {
      return createRequire(project.resolve('@mdx-js/loader')).resolve('@mdx-js/mdx');
    } catch {
      return undefined;
    }
  }
}

export function mdxReader(root: string) {
  let compiler: Promise<Compiler> | undefined;
  let warned = false;
  return async (file: string, source: string) => {
    if (!compiler) {
      const path = compilerPath(root);
      if (!path) {
        if (!warned) {
          console.warn(
            `[sambl:next] Cannot scan ${file}. Install @mdx-js/mdx or include components and tokens explicitly.`,
          );
          warned = true;
        }
        return '';
      }
      compiler = import(pathToFileURL(path).href);
    }
    try {
      // Compile only to JSX for static analysis. Never evaluate the page or its imports.
      return String(await (await compiler).compile(source, { jsx: true, format: 'mdx' }));
    } catch (error) {
      console.warn(
        `[sambl:next] Cannot scan ${file}. Include its components and tokens explicitly.`,
        error,
      );
      return '';
    }
  };
}
