import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  // Keep the development catalog and HMR. A static Storybook can fetch only the
  // selected platform as data instead of parsing megabytes of generated JS.
  async viteFinal(vite, { configType }) {
    if (configType !== 'PRODUCTION') return vite;
    const catalog = await import('@sambl/ui-config/platforms');
    const id = '\0sambl-storybook-platforms';
    vite.plugins ??= [];
    vite.plugins.push({
      name: 'sambl-platform-data',
      enforce: 'pre',
      resolveId(source) {
        return source === '@sambl/ui-config/platforms' ? id : undefined;
      },
      async load(source) {
        if (source !== id) return;
        const assets = await Promise.all(
          catalog.platforms.map(async (platform) => {
            const ref = this.emitFile({
              type: 'asset',
              name: `sambl-${platform}.json`,
              source: JSON.stringify(await catalog.loadPlatformConfig(platform)),
            });
            return `[${JSON.stringify(platform)}]:import.meta.ROLLUP_FILE_URL_${ref}`;
          }),
        );
        return `export const platforms=${JSON.stringify(catalog.platforms)};
 export const recipeMetadata=JSON.parse(${JSON.stringify(JSON.stringify(catalog.recipeMetadata))});
 const resources={${assets.join(',')}};
 const cache=new Map();
 export async function loadPlatformConfig(name){
 if(!Object.hasOwn(resources,name))throw new Error('Unknown platform '+name);
 if(!cache.has(name))cache.set(name,fetch(resources[name]).then(response=>{
 if(!response.ok)throw new Error('Failed to load '+name);
 return response.json();
 }).catch(e=>{cache.delete(name);throw e}));
 return cache.get(name);
 }`;
      },
    });
    return vite;
  },
  staticDirs: ['../public'],
  stories: ['../src/**/*.stories.@(ts|tsx)', '../src/**/*.mdx'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
  framework: { name: '@storybook/react-vite', options: {} },
  docs: { defaultName: 'Documentation' },
};

export default config;
