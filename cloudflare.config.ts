import { bindings, defineConfig } from '@cloudflare/config/public';

export default defineConfig({
  worker: {
    name: 'phamilash-global',
    compatibilityDate: '2026-12-01',
    compatibilityFlags: ['nodejs_compat'],
    env: {
      DATA_SOURCE: bindings.text('d1'),
      SITE_NAME: bindings.text('Phamilash'),
      DB: bindings.d1({ name: 'phamilash-db' }),
      MEDIA_BUCKET: bindings.r2({ name: 'phamilash-media' }),
    },
  },
});
