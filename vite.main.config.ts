import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const releaseNotes = new URL('./release-notes-data.json', import.meta.url);

export default defineConfig({
  define: {
    __WEBRAD_GITHUB_CLIENT_ID__: JSON.stringify(process.env.WEBRAD_GITHUB_CLIENT_ID ?? ''),
    __WEBRAD_GITHUB_APP_SLUG__: JSON.stringify(process.env.WEBRAD_GITHUB_APP_SLUG ?? ''),
    __WEBRAD_RELEASE_REPOSITORY__: JSON.stringify(
      process.env.WEBRAD_RELEASE_REPOSITORY || 'Atentor/WebRad',
    ),
    __WEBRAD_RELEASE_NOTES__: existsSync(releaseNotes)
      ? readFileSync(releaseNotes, 'utf8')
      : 'null',
  },
  build: {
    // Tailwind's PostCSS plugin loads a platform-native Oxide binary. Keep the
    // Node packages external so Electron can load the packaged native module.
    rolldownOptions: {
      external: ['@tailwindcss/postcss', 'postcss', 'sharp'],
    },
    sourcemap: true,
  },
});
