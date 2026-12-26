v12: Vercel SSR build correction
- Explicit export const prerender = false on 36 Astro pages and 41 API endpoints.
- Preserve existing astro.config.mjs (output: server, Vercel adapter).
- Add vercel.json (Astro framework, npm run build).
- package.json version 0.12.0; dependencies unchanged.
- ZIP root contains package.json; Vercel Root Directory should be ./ when uploaded at repository root.
- No database changes relative to v11. Existing v11 preview limitations remain.
- npm install attempted on Node 22.16.0; failed due to DNS EAI_AGAIN for registry.npmjs.org. Build and runtime tests not performed.
- Redeploy the new commit; confirm build uses astro.config.mjs and no static output override.
