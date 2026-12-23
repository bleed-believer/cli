/** The URL of this package's loader (`index.js` once built, `index.ts` in the sources). */
export const loaderUrl: string = new URL(import.meta.url.endsWith('.ts') ? '../../index.ts' : '../../index.js', import.meta.url).href;
