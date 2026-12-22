import { describe, it } from 'node:test';

import { ArgvParserError } from './errors/index.ts';
import { argvParser } from './argv-parser.ts';

describe('argvParser(settings, argv); → positionals', () => {
    it('exact words', (t: it.TestContext) => {
        const out = argvParser({ positionals: [ 'hello', 'world' ] }, [ 'hello', 'world' ]);
        t.assert.deepStrictEqual(out, { positionals: {}, flags: {}, args: [] });
    });

    it('a different word throws', (t: it.TestContext) => {
        t.assert.throws(
            () => argvParser({ positionals: [ 'hello', 'world' ] }, [ 'hello', 'moon' ]),
            ArgvParserError
        );
    });

    it('more positionals than expected throws', (t: it.TestContext) => {
        t.assert.throws(
            () => argvParser({ positionals: [ 'build', ':project?' ] }, [ 'build', 'a', 'b' ]),
            ArgvParserError
        );
    });

    it('no positionals expected, some received, throws', (t: it.TestContext) => {
        t.assert.throws(
            () => argvParser({ positionals: [] }, [ 'build' ]),
            ArgvParserError
        );
    });

    it('a required value', (t: it.TestContext) => {
        const out = argvParser({ positionals: [ 'kill', ':path' ] as const }, [ 'kill', './output.wav' ]);
        t.assert.deepStrictEqual(out.positionals, { path: './output.wav' });
    });

    it('a missing required value throws', (t: it.TestContext) => {
        t.assert.throws(
            () => argvParser({ positionals: [ 'kill', ':path' ] }, [ 'kill' ]),
            ArgvParserError
        );
    });

    it('an optional value, given', (t: it.TestContext) => {
        const out = argvParser({ positionals: [ 'help', ':target?' ] as const }, [ 'help', 'start' ]);
        t.assert.deepStrictEqual(out.positionals, { target: 'start' });
    });

    it('an optional value, omitted', (t: it.TestContext) => {
        const out = argvParser({ positionals: [ 'help', ':target?' ] as const }, [ 'help' ]);
        t.assert.deepStrictEqual(out.positionals, { target: undefined });
    });

    it('the remaining values', (t: it.TestContext) => {
        const out = argvParser(
            { positionals: [ 'merge', ':output', '...:inputs' ] as const },
            [ 'merge', './output.wav', './input-01.wav', './input-02.wav' ]
        );

        t.assert.deepStrictEqual(out.positionals, {
            output: './output.wav',
            inputs: [ './input-01.wav', './input-02.wav' ]
        });
    });

    it('the remaining values, none given', (t: it.TestContext) => {
        const out = argvParser({ positionals: [ 'merge', ':output', '...:inputs' ] as const }, [ 'merge', 'a' ]);
        t.assert.deepStrictEqual(out.positionals, { output: 'a', inputs: [] });
    });

    it('the remaining values, a missing required value before them throws', (t: it.TestContext) => {
        t.assert.throws(
            () => argvParser({ positionals: [ 'merge', ':output', '...:inputs' ] }, [ 'merge' ]),
            ArgvParserError
        );
    });
});

describe('argvParser(settings, argv); → flags', () => {
    const settings = {
        positionals: [ 'start', ':target' ],
        options: {
            watch: { type: 'boolean', short: 'w', default: false, info: 'Watch mode' },
            name: { type: 'string' }
        }
    } as const;

    it('given flags, with their short aliases', (t: it.TestContext) => {
        const out = argvParser(settings, [ 'start', '-w', 'a.ts', '--name', 'x' ]);
        t.assert.deepStrictEqual(out.flags, { watch: true, name: 'x' });
    });

    it('defaults apply to the omitted flags', (t: it.TestContext) => {
        const out = argvParser(settings, [ 'start', 'a.ts' ]);
        t.assert.deepStrictEqual(out.flags, { watch: false });
    });

    it('an unknown flag throws a parseArgs error', (t: it.TestContext) => {
        t.assert.throws(
            () => argvParser(settings, [ 'start', 'a.ts', '--lol' ]),
            { code: 'ERR_PARSE_ARGS_UNKNOWN_OPTION' }
        );
    });

    it('negative flags with allowNegative', (t: it.TestContext) => {
        const out = argvParser({ ...settings, allowNegative: true }, [ 'start', 'a.ts', '--no-watch' ]);
        t.assert.deepStrictEqual(out.flags, { watch: false });
    });
});

describe('argvParser(settings, argv); → args after "--"', () => {
    const settings = {
        positionals: [ 'start', ':target' ],
        options: { watch: { type: 'boolean', default: false } }
    } as const;

    it('are given untouched, apart from the positionals and flags', (t: it.TestContext) => {
        const out = argvParser(settings, [ 'start', '--watch', './src/index.ts', '--', 'hello', '-w', '--lol' ]);
        t.assert.deepStrictEqual(out, {
            positionals: { target: './src/index.ts' },
            flags: { watch: true },
            args: [ 'hello', '-w', '--lol' ]
        });
    });

    it('a second "--" is an arg', (t: it.TestContext) => {
        const out = argvParser(settings, [ 'start', 'a.ts', '--', 'x', '--', 'y' ]);
        t.assert.deepStrictEqual(out.args, [ 'x', '--', 'y' ]);
    });

    it('with no positionals expected', (t: it.TestContext) => {
        const out = argvParser({ positionals: [] }, [ '--', 'x' ]);
        t.assert.deepStrictEqual(out, { positionals: {}, flags: {}, args: [ 'x' ] });
    });

    it('do not fill the positionals', (t: it.TestContext) => {
        t.assert.throws(
            () => argvParser(settings, [ 'start', '--', 'a.ts' ]),
            ArgvParserError
        );
    });
});
