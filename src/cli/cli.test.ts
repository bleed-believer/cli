import type { ArgvOutput, ArgvSettings, Command } from './interfaces/index.ts';

import { describe, it } from 'node:test';

import { CommandNotFoundError } from './errors/index.ts';
import { CLI } from './cli.ts';

type Call = [ string, ArgvOutput<ArgvSettings>, Command<ArgvSettings>[] ];

/** A CLI with a `build [project]` and a `start <target> [-w]` command, that records their calls. */
function createCli(...argv: string[]) {
    const calls: Call[] = [];
    const build = CLI.createCommand(
        { positionals: [ 'build', ':project?' ] as const },
        (o, c) => { calls.push([ 'build', o, c ]); }
    );

    const start = CLI.createCommand(
        {
            positionals: [ 'start', ':target' ] as const,
            options: { watch: { type: 'boolean', short: 'w' } }
        },
        (o, c) => { calls.push([ 'start', o, c ]); }
    );

    const cli = new CLI({ process: { argv: [ '/bin/node', '/bin/bleed', ...argv ] } })
        .addCommand(build)
        .addCommand(start);

    return { cli, calls, build, start };
}

describe('CLI.execute(); → command', () => {
    it('runs the matching command', async (t: it.TestContext) => {
        const { cli, calls, build, start } = createCli('start', '-w', 'a.ts', '--', 'x');
        await cli.execute();

        t.assert.strictEqual(calls.length, 1);
        const [ name, output, context ] = calls[0];
        t.assert.strictEqual(name, 'start');
        t.assert.deepStrictEqual(output, { positionals: { target: 'a.ts' }, flags: { watch: true }, args: [ 'x' ] });
        t.assert.deepStrictEqual(context, [ build, start ]);
    });

    it('skips the commands with other positionals', async (t: it.TestContext) => {
        const { cli, calls } = createCli('build');
        await cli.execute();
        t.assert.deepStrictEqual(calls.map(x => x[0]), [ 'build' ]);
    });

    it('a command with an unknown flag does not match', async (t: it.TestContext) => {
        const { cli, calls } = createCli('build', '--lol');
        await t.assert.rejects(cli.execute(), CommandNotFoundError);
        t.assert.deepStrictEqual(calls, []);
    });

    it('no matching command throws', async (t: it.TestContext) => {
        const { cli } = createCli('deploy');
        await t.assert.rejects(cli.execute(), CommandNotFoundError);
    });

    it('the errors of the command are not swallowed, even parseArgs ones', async (t: it.TestContext) => {
        const error = Object.assign(new Error('inner'), { code: 'ERR_PARSE_ARGS_UNKNOWN_OPTION' });
        const failing = CLI.createCommand({ positionals: [ 'fail' ] }, () => { throw error; });
        const cli = new CLI({ process: { argv: [ 'node', 'bleed', 'fail' ] } }).addCommand(failing);
        await t.assert.rejects(cli.execute(), x => x === error);
    });
});

describe('CLI.commands; → list', () => {
    it('in the order they were added, without duplicates', (t: it.TestContext) => {
        const { cli, build, start } = createCli();
        cli.addCommand(build);
        t.assert.deepStrictEqual(cli.commands, [ build, start ]);
    });
});
