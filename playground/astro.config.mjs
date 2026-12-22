// @ts-check
import { defineConfig } from 'astro/config';

/**
 * The playground exists to render components to real HTML, which
 * scripts/build-demos.mjs then extracts and injects into the docs pages.
 * Nothing here is deployed, so the config optimises for a stable, readable
 * build output rather than for shipping.
 *
 *   build.format: 'file'   → dist/demos/badge.html, not dist/demos/badge/index.html
 *   compressHTML: false    → keep Astro's own indentation so extracted markup is legible
 *   inlineStylesheets      → irrelevant to extraction; CSS parity is check:parity's job
 *   assetsInlineLimit      → every SCRIPT inline, whatever its size. build-demos
 *                            keeps each component's behaviour bundle by copying
 *                            the inline <script> into the docs page; Vite moves
 *                            one over 4 KiB to /_astro/, which the docs site does
 *                            not serve. ProductSearch crossed it on 2026-12-22
 *                            and its demos went dead. Other assets keep Vite's
 *                            default (`undefined`), and build-demos refuses an
 *                            external script if one gets out anyway.
 */
export default defineConfig({
  build: { format: 'file' },
  vite: { build: { assetsInlineLimit: (file) => (file.endsWith('.js') ? true : undefined) } },
  compressHTML: false,
  devToolbar: { enabled: false },
});
