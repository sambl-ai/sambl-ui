// pnpm resolves workspace ranges asynchronously. Keep development-only dependencies
// (including private @sambl/tsconfig) and their varying key order out of npm archives.
function beforePacking({ devDependencies: _development, ...manifest }) {
  return manifest;
}

module.exports = { hooks: { beforePacking } };
