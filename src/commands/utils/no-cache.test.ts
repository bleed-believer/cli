import { describe, it } from 'node:test';

import { childEnv } from './no-cache.ts';

describe('childEnv(noCache, env); → environment of the child', () => {
    it('without --no-cache → undefined (the child inherits the environment)', (t: it.TestContext) => {
        t.assert.strictEqual(childEnv(false, { PATH: '/bin' }), undefined);
    });

    it('with --no-cache → the environment, with the caches disabled', (t: it.TestContext) => {
        const env = { PATH: '/bin', BLEED_DISABLE_CACHE: '0' };
        t.assert.deepStrictEqual(childEnv(true, env), { PATH: '/bin', BLEED_DISABLE_CACHE: '1' });
        t.assert.strictEqual(env.BLEED_DISABLE_CACHE, '0');
    });

    it('with --no-cache, by default → this process\'s environment', (t: it.TestContext) => {
        t.assert.deepStrictEqual(childEnv(true), { ...process.env, BLEED_DISABLE_CACHE: '1' });
    });
});
