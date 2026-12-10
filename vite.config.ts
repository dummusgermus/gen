import { rmSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Keep personal media out of production builds even if it still exists under public/people locally. */
function stripPersonalData(): Plugin {
  return {
    name: 'strip-personal-data',
    closeBundle() {
      const peopleDir = path.resolve(__dirname, 'dist/people');
      rmSync(peopleDir, { recursive: true, force: true });
    },
  };
}

export default defineConfig({
  // Custom domain serves from site root.
  base: '/',
  plugins: [stripPersonalData()],
});
