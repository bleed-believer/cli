import { describe, it } from 'node:test';

import { loaderUrl } from './loader-url.ts';

describe('loaderUrl; → the loader', () => {
    it('in the sources → src/index.ts', (t: it.TestContext) => {
        t.assert.strictEqual(loaderUrl, new URL('../../index.ts', import.meta.url).href);
        t.assert.match(loaderUrl, /\/src\/index\.ts$/);
    });
});
