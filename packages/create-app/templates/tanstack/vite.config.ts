import { samblUi } from '@sambl/ui-config/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    tanstackStart(),
    samblUi({ stylesheet: 'inline' }),
    nitro({
      // Keep one React dispatcher and one router context across the SSR bundle.
      traceDeps: [
        'react',
        'react-dom',
        '@tanstack/react-router',
        '@tanstack/router-core',
        /@ark-ui\/react/,
        /@zag-js\/react/,
      ],
    }),
    viteReact(),
  ],
});
