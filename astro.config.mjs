import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://designersandgeeks.com',
  trailingSlash: 'never',
  // /events/some-talk.html is served at /events/some-talk, matching the old site's URLs.
  build: { format: 'file' },
  integrations: [sitemap()],
});
