import { describe, it } from 'node:test';

import { CommandNotFoundError } from './command-not-found.error.ts';

describe('new CommandNotFoundError(); → error', () => {
    const error = new CommandNotFoundError();

    it(`name = 'CommandNotFoundError'`, (t: it.TestContext) => {
        t.assert.ok(error instanceof Error);
        t.assert.strictEqual(error.name, 'CommandNotFoundError');
    });

    it('message', (t: it.TestContext) => {
        t.assert.strictEqual(error.message, `No command matches the given arguments.`);
    });
});
