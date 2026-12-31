export async function formatSnippet(source: string, language: 'tsx' | 'json' = 'tsx') {
  if (!source || source.startsWith('pnpm ')) return source;
  if (language === 'tsx') {
    const snippets = (await import('./generated/formatted.json')).default as Record<string, string>;
    if (Object.hasOwn(snippets, source)) return snippets[source];
  }
  const [prettier, babel, estree] = await Promise.all([
    import('prettier/standalone'),
    import('prettier/plugins/babel'),
    import('prettier/plugins/estree'),
  ]);
  return (
    await prettier.format(source, {
      parser: language === 'tsx' ? 'babel-ts' : 'json',
      plugins: [babel, estree],
      singleQuote: true,
      printWidth: 80,
    })
  ).trimEnd();
}
