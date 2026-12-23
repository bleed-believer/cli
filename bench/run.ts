import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import type { ProjectKind } from './generate.ts';
import { generateProject, writeSwcrc } from './generate.ts';

type Mode = 'start' | 'build';

interface Tool {
    label: string;
    cmd: string;
    args: string[];
    env?: Record<string, string>;
    /** Runs before each run, outside of the measured time. */
    before?: () => void;
    /** The only kind of project the tool can run. */
    only?: ProjectKind;
}

interface Result {
    label: string;
    median: number;
    min: number;
    max: number;
    /** Whether the program (or the built program) printed the expected checksum. */
    ok: boolean;
    note: string;
}

const USAGE = `Usage: node bench/run.ts <start|build> [options]

Options:
  --project <name>  A project: "a" or "b" and its number of modules, like a-300
                    (repeatable; default a-300, b-300, a-3000 and b-3000).
  --runs <n>        Measured runs of each tool (default 7 up to 1000 modules, 5 above).
  --only <regex>    Only the tools whose label matches.
  --skip <regex>    Skip the tools whose label matches.`;

const BENCH = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(BENCH);
const BIN = join(BENCH, 'node_modules', '.bin');
const BLEED = join(REPO, 'dist', 'bin.js');
const TSC_7 = join(REPO, 'node_modules', '.bin', 'tsc');
const TSC_5 = join(BENCH, 'node_modules', 'typescript', 'bin', 'tsc');
const NODE = process.execPath;

function tools(mode: Mode, project: string, dir: string): Tool[] {
    const kind = project[0] as ProjectKind;
    const dropCache = () => rmSync(join(dir, 'node_modules', '.cache', '@bleed-believer'), { recursive: true, force: true });

    if (mode === 'start') {
        // tsx keeps its cache in os.tmpdir()/tsx-cache-<uid>, shared by every
        // project, and doesn't use it under a folder that others can write.
        const tsxTmp = join(BENCH, '.tmp', project);
        mkdirSync(tsxTmp, { recursive: true });
        chmodSync(tsxTmp, 0o700);
        const dropTsxCache = () => rmSync(join(tsxTmp, `tsx-cache-${process.geteuid?.()}`), { recursive: true, force: true });
        const tsx = join(BIN, 'tsx');
        const tsNode = [ '--no-warnings', '--loader', 'ts-node/esm', 'src/index.ts' ];

        return [
            { label: '`bleed start`, warm',        cmd: NODE, args: [ BLEED, 'start', 'src/index.ts' ] },
            { label: '`bleed start`, cold',        cmd: NODE, args: [ BLEED, 'start', 'src/index.ts' ], before: dropCache },
            { label: '`bleed start --no-cache`',   cmd: NODE, args: [ BLEED, 'start', '--no-cache', 'src/index.ts' ] },
            { label: '`tsx`, warm',                cmd: tsx, args: [ 'src/index.ts' ], env: { TMPDIR: tsxTmp } },
            { label: '`tsx`, cold',                cmd: tsx, args: [ 'src/index.ts' ], env: { TMPDIR: tsxTmp }, before: dropTsxCache },
            { label: '`tsx`, no cache',            cmd: tsx, args: [ 'src/index.ts' ], env: { TMPDIR: tsxTmp, TSX_DISABLE_CACHE: '1' } },
            { label: '`@swc-node/register`',       cmd: NODE, args: [ '--import', '@swc-node/register/esm-register', 'src/index.ts' ] },
            { label: '`node` (type stripping)',    cmd: NODE, args: [ 'src/index.ts' ], only: 'a' },
            { label: '`jiti`, warm',               cmd: join(BIN, 'jiti'), args: [ 'src/index.ts' ], only: 'a' },
            { label: '`ts-node`, `transpileOnly`', cmd: NODE, args: tsNode, env: { TS_NODE_TRANSPILE_ONLY: '1' }, only: 'a' },
            { label: '`ts-node`, type checking',   cmd: NODE, args: tsNode, only: 'a' },
            { label: '`ts-node`, with swc',        cmd: NODE, args: tsNode, env: { TS_NODE_SWC: '1' }, only: 'a' },
            { label: '`deno`, warm',               cmd: 'deno', args: [ 'run', '-A', '--quiet', 'src/index.ts' ], only: 'a' },
        ];
    }

    // Project `a` has `noEmit` and imports ending in `.ts`.
    const tscA = kind === 'a' ? [ '--noEmit', 'false', '--rewriteRelativeImportExtensions' ] : [];
    const swcrc = join(BENCH, 'projects', `${project}.swcrc`);
    writeSwcrc(dir, swcrc);

    const esbuild = join(BIN, 'esbuild');
    const esbuildArgs = [ '--format=esm', '--platform=node', '--target=es2022', '--log-level=error' ];
    return [
        { label: '`bleed build`, warm',            cmd: NODE, args: [ BLEED, 'build' ] },
        { label: '`bleed build`, cold',            cmd: NODE, args: [ BLEED, 'build' ], before: dropCache },
        { label: '`bleed build --no-cache`',       cmd: NODE, args: [ BLEED, 'build', '--no-cache' ] },
        { label: '`@swc/cli`',                     cmd: join(BIN, 'swc'), args: [ 'src', '-d', 'dist', '--strip-leading-paths', '--config-file', swcrc ] },
        { label: '`tsc` 7',                        cmd: TSC_7, args: [ '-p', '.', ...tscA ] },
        { label: '`tsc` 7 `--noCheck`',            cmd: TSC_7, args: [ '-p', '.', '--noCheck', ...tscA ] },
        { label: '`tsc` 5.9',                      cmd: NODE, args: [ TSC_5, '-p', '.', ...tscA ] },
        { label: '`tsc` 5.9 `--noCheck`',          cmd: NODE, args: [ TSC_5, '-p', '.', '--noCheck', ...tscA ] },
        { label: '`esbuild`, one output per file', cmd: esbuild, args: [ 'src/**/*.ts', '--outdir=dist', ...esbuildArgs ] },
        { label: '`esbuild --bundle`',             cmd: esbuild, args: [ 'src/index.ts', '--bundle', '--outfile=dist/index.js', ...esbuildArgs ] },
    ];
}

const median = (xs: number[]) => {
    const s = [ ...xs ].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function bench(mode: Mode, project: string, runs: number, only?: RegExp, skip?: RegExp): Result[] {
    const match = /^([ab])-(\d+)$/.exec(project);
    if (!match) {
        throw new Error(`Invalid project "${project}": use "a" or "b" and its number of modules, like a-300.`);
    }

    const dir = join(BENCH, 'projects', project);
    if (!existsSync(join(dir, 'src', 'index.ts'))) {
        console.error(`Generating ${project}...`);
        generateProject(dir, match[1] as ProjectKind, Number(match[2]));
    }

    const selected = tools(mode, project, dir).filter(x =>
        (!x.only || x.only === match[1]) &&
        (!only || only.test(x.label)) &&
        !skip?.test(x.label)
    );

    const expected = spawnSync(NODE, [ BLEED, 'start', '--no-cache', 'src/index.ts' ], { cwd: dir, encoding: 'utf-8' }).stdout.trim();
    if (!expected.startsWith('checksum')) {
        throw new Error(`${project} didn't run with bleed: is the package built (npm run build)?`);
    }

    const dist = join(dir, 'dist');
    const times = new Map<string, number[]>(selected.map(x => [ x.label, [] ]));
    const checks = new Map<string, { ok: boolean; note: string }>();

    // A warm-up round, then the runs. The tools take turns, starting from a
    // different one in every round.
    for (let round = 0; round <= runs; round++) {
        const shift = round % selected.length;
        for (const tool of [ ...selected.slice(shift), ...selected.slice(0, shift) ]) {
            if (mode === 'build') {
                rmSync(dist, { recursive: true, force: true });
            }

            tool.before?.();
            const start = performance.now();
            const result = spawnSync(tool.cmd, tool.args, {
                cwd: dir,
                env: { ...process.env, ...tool.env },
                encoding: 'utf-8',
                maxBuffer: 64 * 1024 * 1024
            });

            const ms = performance.now() - start;
            if (round > 0) {
                times.get(tool.label)!.push(ms);
            }

            if (!checks.has(tool.label)) {
                let { stdout, stderr, status } = result;
                let files = '';
                if (mode === 'build') {
                    const js = existsSync(dist)
                    ?   readdirSync(dist, { recursive: true }).filter(x => String(x).endsWith('.js')).length
                    :   0;

                    files = `${js} .js; `;
                    ({ stdout, stderr, status } = spawnSync(NODE, [ 'dist/index.js' ], { cwd: dir, encoding: 'utf-8' }));
                }

                const ok = stdout.trim() === expected;
                const error = stderr.split('\n').find(x => /Error/.test(x)) ?? `exit code ${status}`;
                checks.set(tool.label, { ok, note: ok ? `${files}OK` : `${files}FAILED (${error.slice(0, 80)})` });
            }
        }
    }

    if (mode === 'build') {
        rmSync(dist, { recursive: true, force: true });
    }

    console.log(`\n## ${mode} ${project} (${expected}), ${runs} runs`);
    const results = selected.map(({ label }) => {
        const xs = times.get(label)!;
        const result = { label, median: median(xs), min: Math.min(...xs), max: Math.max(...xs), ...checks.get(label)! };
        console.log(`${label.padEnd(34)} ${result.median.toFixed(0).padStart(6)} ms  [${result.min.toFixed(0)}–${result.max.toFixed(0)}]  ${result.note}`);
        return result;
    });

    return results;
}

/** A table like the README's: the fastest of each column in bold, ✗ when the output failed, — when not run. */
function markdown(projects: string[], results: Map<string, Result[]>): string {
    const labels = [ ...new Set([ ...results.values() ].flatMap(x => x.map(y => y.label))) ];
    const cell = (project: string, label: string) => {
        const result = results.get(project)!.find(x => x.label === label);
        if (!result) {
            return '—';
        }

        const fastest = Math.min(...results.get(project)!.filter(x => x.ok).map(x => x.median));
        const ms = Math.round(result.median).toLocaleString('en-US');
        return !result.ok
        ?   `${ms} ✗`
        :   result.median === fastest
        ?   `**${ms}**`
        :   ms;
    };

    const width = Math.max(32, ...labels.map(x => x.length));
    const row = (cells: string[]) => `| ${cells[0].padEnd(width)} | ${cells.slice(1).map(x => x.padStart(8)).join(' | ')} |`;
    return [
        row([ '', ...projects ]),
        `| ${'-'.repeat(width)} | ${projects.map(() => '-------:').join(' | ')} |`,
        ...labels.map(label => row([ label, ...projects.map(x => cell(x, label)) ]))
    ].join('\n');
}

const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
        project: { type: 'string', multiple: true },
        runs: { type: 'string' },
        only: { type: 'string' },
        skip: { type: 'string' },
        help: { type: 'boolean', short: 'h' }
    }
});

const mode = positionals[0];
if (values.help || positionals.length !== 1 || (mode !== 'start' && mode !== 'build')) {
    console.log(USAGE);
    process.exit(values.help ? 0 : 1);
}

for (const [ path, hint ] of [
    [ BLEED, 'run "npm run build" in the repository' ],
    [ TSC_7, 'run "npm install" in the repository' ],
    [ TSC_5, 'run "npm install" in the bench folder' ]
] as const) {
    if (!existsSync(path)) {
        console.error(`${path} is missing: ${hint}.`);
        process.exit(1);
    }
}

const projects = values.project ?? [ 'a-300', 'b-300', 'a-3000', 'b-3000' ];
const hasDeno = spawnSync('deno', [ '--version' ]).status === 0;
const skip = [ values.skip, !hasDeno && 'deno' ].filter(Boolean).join('|');
const results = new Map<string, Result[]>();
for (const project of projects) {
    const files = Number(project.split('-')[1]);
    const runs = values.runs !== undefined
    ?   Number(values.runs)
    :   files <= 1000 ? 7 : 5;

    results.set(project, bench(
        mode,
        project,
        runs,
        values.only !== undefined ? new RegExp(values.only) : undefined,
        skip ? new RegExp(skip) : undefined
    ));
}

console.log(`\n${markdown(projects, results)}`);
