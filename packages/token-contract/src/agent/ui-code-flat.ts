const childCode = (exportName: string, parts: readonly string[]): string => {
  if (parts.includes('Track') && parts.includes('Indicator')) {
    return `\n  <${exportName}.Track><${exportName}.Indicator /></${exportName}.Track>\n`;
  }
  if (parts.includes('Content'))
    return `\n  <${exportName}.Content>Design</${exportName}.Content>\n`;
  if (parts.includes('Label')) {
    return `\n  <${exportName}.Label>3</${exportName}.Label>\n`;
  }
  if (parts.includes('Surface')) {
    return `\n  <${exportName}.Surface width="12rem" height="1rem" />\n`;
  }
  if (exportName === 'Link') return 'View documentation';
  if (exportName === 'SemanticText') return 'Project updated';
  return exportName === 'Tappable' ? 'Choose a project' : 'Project overview';
};

export function nativeAttributes(element: string | undefined, router: string | undefined) {
  if (element === 'a' && !router) return ['href="#usage"'];
  return element === 'textarea' ? ['aria-label="Example"'] : [];
}

function renderRouterLink(router: string, attributes: string) {
  const [binding, anchor] =
    router === 'next'
      ? ["NextLink from 'next/link'", '<NextLink href="/">Home</NextLink>']
      : [
          "{ Link as RouterLink } from '@tanstack/react-router'",
          '<RouterLink to="/">Home</RouterLink>',
        ];
  return `import { Link } from '@sambl/ui';
import ${binding};

<Link${attributes} asChild>
  ${anchor}
</Link>;`;
}

export const renderRootCode = (
  exportName: string,
  attributes: string,
  rootElement: string | undefined,
  parts: readonly string[],
  router?: string,
): string => {
  if (exportName === 'Link' && router) return renderRouterLink(router, attributes);
  const prefix = `import { ${exportName} } from '@sambl/ui';\n\n`;
  const tag = parts.includes('Root') ? `${exportName}.Root` : exportName;
  if (rootElement === 'hr') return `${prefix}<${tag}${attributes} />;`;
  if (rootElement === 'textarea') {
    return `${prefix}<${tag}${attributes} placeholder="Project notes" />;`;
  }
  const body = childCode(exportName, parts);
  return `${prefix}<${tag}${attributes}>${body}</${tag}>;`;
};
