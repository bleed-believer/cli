import { describe, it } from 'node:test';

import { ArgvParserError } from './argv-parser.error.ts';

describe('new ArgvParserError(expected, received); → error', () => {
    const error = new ArgvParserError([ 'start', ':target' ], [ 'build' ]);

    it(`name = 'ArgvParserError'`, (t: it.TestContext) => {
        t.assert.ok(error instanceof Error);
        t.assert.strictEqual(error.name, 'ArgvParserError');
    });

    it('message', (t: it.TestContext) => {
        t.assert.strictEqual(
            error.message,
            `Invalid positional arguments.\n` +
            `- Expected: "start :target"\n` +
            `- Received: "build"`
        );
    });

    it('properties', (t: it.TestContext) => {
        t.assert.deepStrictEqual(error.expected, [ 'start', ':target' ]);
        t.assert.deepStrictEqual(error.received, [ 'build' ]);
    });
});
