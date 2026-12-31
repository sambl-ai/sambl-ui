import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import NotFound from '../app/not-found';

describe('not-found page', () => {
  it('offers a descriptive way home without client JavaScript', () => {
    const html = renderToStaticMarkup(<NotFound />);
    expect(html).toContain('<h1>Page not found</h1>');
    expect(html).toContain('href="/"');
    expect(html).toContain('Go to home page');
  });
});
