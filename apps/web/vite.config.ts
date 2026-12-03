import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig(({ mode }) => {
  // One .env at the repo root serves both apps. Only the two public values are handed to the
  // browser; SUPABASE_SECRET_KEY never leaves the API.
  // A demo build is meant to be put on a public URL, so it never picks up real Supabase values.
  const env = mode === 'demo' ? {} : loadEnv(mode, repoRoot, '');
  return {
    envDir: repoRoot,
    plugins: [react(), tailwindcss()],
    // This checkout's own shared package. In the main checkout it is the same folder as node_modules/@erp/shared; in a git worktree
    // (which has no node_modules of its own) the package name would resolve to the main checkout's copy instead.
    resolve: { alias: { '@erp/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)) } },
    server: { port: 5173 },
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(env.SUPABASE_URL ?? ''),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(env.SUPABASE_PUBLISHABLE_KEY ?? ''),
      // Show "Continue with Google" only once the provider is set up in Supabase Auth.
      'import.meta.env.VITE_AUTH_GOOGLE_ENABLED': JSON.stringify(env.AUTH_GOOGLE_ENABLED ?? ''),
      // Sample-data demo (npm run dev:demo): no API, database or sign-in. Off in every other mode.
      // Accounts that see "Fill with sample data" in the setup wizard (comma-separated). Empty = nobody. Never set in the demo build.
      'import.meta.env.VITE_DEMO_AUTOFILL_EMAILS': JSON.stringify(env.DEMO_AUTOFILL_EMAILS ?? ''),
      'import.meta.env.VITE_DEMO_MODE': JSON.stringify(mode === 'demo' ? 'true' : ''),
      // Shows the "Demo environment: sample data only" bar. On in the sample-data build, and in a real build
      // when it is made for a demo (set DEMO_ENVIRONMENT=true for that build only).
      'import.meta.env.VITE_DEMO_ENV': JSON.stringify(mode === 'demo' || env.DEMO_ENVIRONMENT === 'true' ? 'true' : ''),
      // Design Lab (components/DesignLab.tsx): always in the dev server. In a build only when DESIGN_LAB=1 is set for that one build,
      // which only the manual preview workflow (preview-deploy.yml) does. Every normal build leaves this empty, so the branch in
      // main.tsx is constant-false and the Lab code is dropped from the bundle.
      'import.meta.env.VITE_DESIGN_LAB': JSON.stringify(process.env.DESIGN_LAB === '1' ? '1' : ''),
      // The new UI (src/lib/uiMode.ts): always in the dev server; in a build only when NEW_UI=1 is set for that one build (previews).
      // The live build leaves it empty, so it runs the old UI only.
      'import.meta.env.VITE_NEW_UI': JSON.stringify(process.env.NEW_UI === '1' ? '1' : ''),
      // Design Lab 2 (src/lab2): only in the hosted Lab build, made with LAB2=1 together with --mode demo and NEW_UI=1. Every other build
      // leaves it empty, so the branch in main.tsx is constant-false and the Lab 2 code is dropped from the bundle.
      'import.meta.env.VITE_LAB2': JSON.stringify(process.env.LAB2 === '1' && mode === 'demo' ? '1' : ''),
      // The live new UI (bellvox-app, real data and sign-in since 1 Dec 2026): each screen as Ben decided it, no Lab panel
      // (lab2/applySpecs.ts). Only with APP_SPECS=1 (with NEW_UI=1); every other build, including erp-live's, leaves it empty.
      'import.meta.env.VITE_APP_SPECS': JSON.stringify(process.env.APP_SPECS === '1' ? '1' : ''),
      // The new ERP screens (bx) on real data (bellvox-app, Ben's demo of 4 Dec 2026): after sign-in, /bx is the app. Only with BX_LIVE=1;
      // every other build, including erp-live's, leaves it empty.
      'import.meta.env.VITE_BX_LIVE': JSON.stringify(process.env.BX_LIVE === '1' ? '1' : ''),
    },
  };
});