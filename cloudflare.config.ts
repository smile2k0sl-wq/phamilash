import { bindings, defineConfig } from '@cloudflare/config/public';

export default defineConfig({
  worker: {
    name: 'phamilash-global',
    compatibilityDate: '2026-12-01',
    compatibilityFlags: ['nodejs_compat'],
    env: {
      DATA_SOURCE: bindings.text('d1'),
      SITE_NAME: bindings.text('Phamilash'),
      DB: bindings.d1({
        id: '41f1469b-deb9-44db-a266-00fcc8e93797',
        name: 'phamilash-db',
      }),
      SESSION: bindings.kv({
        id: '14369a5b4b1c48f5a56a757907b9c3d1',
      }),
      MEDIA_BUCKET: bindings.r2({ name: 'phamilash-media' }),
    },
  },
});
