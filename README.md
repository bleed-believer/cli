# @bleed-believer/cli

Run and build TypeScript with Node.js, using your `tsconfig.json`: path aliases,
decorators, enums and the module format all work like they do after compiling
with `tsc`. The code is transformed with [swc](https://swc.rs), so there is no
type checking (use `tsc --noEmit` for that).

It has two parts:

-   **A loader** for `node --import`, that runs your `.ts` files directly.
-   **The `bleed` executable**, to run your entry file (`bleed start`), run your
    tests (`bleed test`) and transpile the whole project (`bleed build`).

## Requirements

-   Node.js 26. It uses `module.registerHooks`, and it's tested with Node.js 26.15.

## Installation

```shell
npm i --save-dev @bleed-believer/cli
```

`typescript` isn't needed to run or build your code, only to type-check it.

## Quick start

```json
{
    "scripts": {
        "start": "bleed start ./src/index.ts",
        "dev": "bleed start -w ./src/index.ts",
        "test": "bleed test \"src/**/*.test.ts\"",
        "check": "tsc --noEmit",
        "build": "bleed build"
    }
}
```

`npx bleed help` lists the commands with their options. An unknown command
shows a reminder of `help` and ends with exit code 1.

## Running TypeScript

Load the package with `--import`, then pass your entry file and its arguments as usual:

```shell
node --import @bleed-believer/cli ./src/index.ts

# Arguments after the file go to your program
node --import @bleed-believer/cli ./src/index.ts server --dev

# Restart on changes with Node's own watch mode
node --watch --import @bleed-believer/cli ./src/index.ts
```

### `bleed start <target> [-w] [--no-cache] [-- args]`

Does the same in a child Node process: the arguments after `--` go to your
program, and `-w` (`--watch`) restarts it when its files change (Node's own
watch mode). `--no-cache` disables the [cache](#cache). The signals sent to
`bleed` reach your program, and `bleed` ends with your program's exit code.

```shell
npx bleed start ./src/index.ts -- server --dev
```

## Running tests

### `bleed test [...patterns] [-w] [--no-cache] [-- node-options]`

Runs your tests with Node's test runner through this package, like
`node --import @bleed-believer/cli --test`. Every test file runs in its own
process with the loader. The patterns are globs of test files, expanded by Node
(quote them so your shell doesn't); without them, Node's default patterns are
used. The arguments after `--` are options for Node, and `-w` (`--watch`) runs
the tests again when their files change. `--no-cache` disables the
[cache](#cache). `bleed` ends with the test runner's exit code (1 when a test
fails).

```shell
npx bleed test "src/**/*.test.ts"
npx bleed test "src/**/*.dbtest.ts" -- --test-concurrency=1
npx bleed test -w "src/**/*.test.ts" -- --test-name-pattern="parser"
```

## Building

### `bleed build [project] [--no-cache]`

Transpiles a project with swc and writes the files where `tsc` would write
them. `project` is a tsconfig file, or a folder with a `tsconfig.json`, like
`tsc -p`. Without it, a `tsconfig.json` is searched upwards from the current
folder. `--no-cache` disables the [cache](#cache).

```shell
npx bleed build
npx bleed build ./tsconfig.build.json
```

-   **The files**: the `.ts`, `.tsx`, `.mts` and `.cts` files of the tsconfig
    (`files`, `include` and `exclude`, with the same rules as `tsc`), without the
    `.d.ts` files. Other files (`.json`, assets…) aren't copied.
-   **Where they go**: with `outDir`, at the same path relative to `rootDir`.
    Without `outDir`, beside each source. With `outDir`, a file outside
    `rootDir` fails.
-   **Without `rootDir`**, it's the deepest folder that contains every source,
    like `tsc` did until 5.x: with `"include": ["./src"]` you get `dist/…`.
    `tsc` 7 uses the tsconfig's folder instead (`dist/src/…`), but it fails
    with TS5011 whenever that gives a different result, so the output only
    differs from `tsc` 7's where `tsc` 7 refuses to build.
-   **Extensions**: `.ts` → `.js`, `.mts` → `.mjs`, `.cts` → `.cjs`, `.tsx` →
    `.js` (`.jsx` with `"jsx": "preserve"`).
-   **The format of each file** follows the same rules as running it (see
    [Module format](#module-format)), so with `node16`…`nodenext` each file is
    emitted in the format of its package.json `"type"` and its extension.
-   **Imports**: path aliases are replaced by relative paths, and relative
    imports ending in `.ts`, `.mts` or `.cts` are rewritten to `.js`, `.mjs` and
    `.cjs` (always, as with `rewriteRelativeImportExtensions`).
-   **`noEmit` and `emitDeclarationOnly` are ignored**: the JavaScript is always
    written (see [One tsconfig for everything](#one-tsconfig-for-everything)).
-   **Source maps**: `sourceMap` writes a `.map` beside each file, and
    `inlineSourceMap` puts it inside the file.
-   **Declarations** (`declaration` or `composite`) are written only with
    `"isolatedDeclarations": true`, which swc needs to emit them without a type
    checker (`tsc --noEmit` tells you which exports need explicit types).
    Without it, a `DeclarationsSkippedWarning` is shown and no `.d.ts` is written.
-   **Errors**: a file that fails doesn't stop the others. They're all reported,
    and the command ends with exit code 1. When only the declarations of a file
    fail, its JavaScript is written anyway, like `tsc` does.
-   **`references`** aren't built: run `bleed build` on each project.

The output folder isn't cleaned first: remove it before building if files were
renamed or deleted.

### One tsconfig for everything

Since `bleed build` ignores `noEmit`, the same tsconfig can run your code with
Node, type-check it and build it, even when your imports end in `.ts`
(`allowImportingTsExtensions` requires `noEmit`):

```json
{
    "compilerOptions": {
        "module": "nodenext",
        "strict": true,
        "noEmit": true,
        "allowImportingTsExtensions": true,
        "outDir": "./dist",
        "rootDir": "./src"
    },
    "include": [ "./src" ]
}
```

For settings that only the build needs, extend it in a `tsconfig.build.json`:

```json
{
    "extends": "./tsconfig.json",
    "exclude": [ "./src/**/*.test.ts" ],
    "compilerOptions": {
        "declaration": true,
        "isolatedDeclarations": true
    }
}
```

```shell
npx bleed build ./tsconfig.build.json
```

## How your tsconfig is read

-   **Like tsc 7**: `extends` (relative paths and packages, with their
    `exports`), `${configDir}`, and every path option relative to the file that
    declares it. Comments and trailing commas are allowed, but not the rest of
    JSON5 (single quotes, unquoted keys), as in `tsc`.
-   **Path aliases**: imports that match `compilerOptions.paths` are resolved.
-   **Full TypeScript syntax**, not only type stripping: enums, namespaces,
    parameter properties, decorators (legacy ones with `experimentalDecorators`,
    including `emitDecoratorMetadata`, and standard ones otherwise) and JSX in
    `.tsx` files.
-   **`.js` imports find their `.ts` files** when running: `./user.js` loads
    `./user.ts` when it exists (also `.mjs` → `.mts`, `.cjs` → `.cts` and
    `.jsx` → `.tsx`), so the imports you write for the compiled output work too.
-   **Source maps**: when the tsconfig enables `sourceMap` or `inlineSourceMap`,
    stack traces point to the lines of your `.ts` files.

### Which tsconfig is used when running

At startup, a `tsconfig.json` is searched upwards from the current working
directory, like `tsc` does without `-p`. It must exist.

Then each file uses the tsconfig that governs it, like your editor picks it:

1.  The nearest `tsconfig.json` going up from the file's folder, when it includes
    the file (`files`, `include` and `exclude`, with the same rules as `tsc`).
2.  Otherwise, a project of its `references` that includes it, so a package
    with only a `tsconfig.build.json` is found from a root
    `"files": [], "references": [...]` tsconfig.
3.  Otherwise, the same with the next `tsconfig.json` going up.
4.  Otherwise, the tsconfig found at startup, when it includes the file.
5.  When no tsconfig includes it: the nearest one, or the one found at startup.

So, in a monorepo, each package keeps its own `module`, `paths`, decorators and
target, whether you run the program from the root or from a package folder.

## Module format

Running a file behaves like running what `tsc` emits for it:

-   **The tsconfig decides how the code is emitted**, with tsc 7's rules:
    `"module": "commonjs"` emits CommonJS; `es2015`…`esnext` and `preserve` emit
    ES modules; `node16`…`nodenext` follow the package.json `"type"`. `.mts`
    files are always ES modules, and `.cts` files always CommonJS.
-   **The extension and the package.json `"type"` decide how Node runs it**, like
    the compiled `.js`, `.mjs` or `.cjs` file.

When both disagree (for example `"module": "commonjs"` with `"type": "module"`),
loading the file throws a `ModuleFormatMismatchError` that names both settings.
The compiled file would fail too if it has `import` or `export`.

When the nearest package.json has no `"type"` (or there is no package.json), the
file runs in the format the tsconfig emits. Node would instead detect the format
of each compiled file. So when that format is an ES module, you get one
`TypelessPackageWarning` per package.json. Add `"type": "module"` to the
package.json to make both behave the same, or silence the warning:

```shell
node --disable-warning=TypelessPackageWarning --import @bleed-believer/cli ./src/index.ts
```

## Cache

Running (the loader, `bleed start`, `bleed test`) and `bleed build` keep what
swc emits for each file, and transform it again only when its source, its
options or the swc version change. When running, Node's compile cache is also
enabled, so Node keeps the compiled code of every module it loads (the
JavaScript emitted by swc included). In synthetic projects of 3000 files, a run
with the caches ready took between 40% and 60% of the time of a run without
them, and the first run between 15% and 30% longer, because it fills them (see
[Benchmarks](#benchmarks)).

-   **Where**: `node_modules/.cache/@bleed-believer/cli/` of the nearest
    folder, from the current one upwards, with a package.json and a
    `node_modules` folder (in a monorepo, the package's own or the
    workspace's). Without one, a folder in the system's temporary folder.
    `run/` and `build/` keep the swc results, and `v8/` Node's compile cache.
-   **One entry per file**, like Node's compile cache: editing a file replaces
    its entry, so the cache doesn't grow with every change. The entries of
    deleted or moved files stay until you remove the folder.
-   **Several processes** (like the ones of `bleed test`) can share it.
-   **Disable it** with the `--no-cache` flag of `bleed start`, `bleed test`
    and `bleed build`, or with `BLEED_DISABLE_CACHE=1` (also for the loader
    used with `node --import`). It's worth it where every run starts without
    the cache, like CI jobs that install `node_modules` from scratch: there
    the cache would only add the cost of filling it. Node's compile cache
    still follows its own variables: `NODE_COMPILE_CACHE` replaces its folder
    and `NODE_DISABLE_COMPILE_CACHE=1` disables it.
-   **Clear it** by removing the folder.
-   **A tsconfig whose `paths` has a pattern with several substitutions**
    (`"@lib/*": ["./src/*", "./vendor/*"]`) isn't cached: swc uses the first
    substitution whose file exists, so its output depends on other files.

```shell
npx bleed build --no-cache
BLEED_DISABLE_CACHE=1 node --import @bleed-believer/cli ./src/index.ts
rm -rf node_modules/.cache/@bleed-believer/cli
```

## Benchmarks

The time from launch to exit of two synthetic projects, with 300 and 3000
modules imported by one entry file, in milliseconds. Each value is the median
of 7 runs (300 modules) or 5 runs (3000 modules), after a warm-up round, with
the tools run in turns. The output of every tool was checked: it must print
the same result.

-   **a**: TypeScript that only needs its types removed (interfaces, types,
    classes and functions), with `.ts` imports.
-   **b**: path aliases (`@app/*`), enums, parameter properties and legacy
    decorators (`experimentalDecorators`).

**Warm** means the cache was filled by a previous run, **cold** that it was
empty, so the run fills it, and **no cache** that it's disabled
(`--no-cache`, or `TSX_DISABLE_CACHE=1` for tsx).

Run on an Intel Xeon Silver 4114 (6 CPUs) with Linux and Node.js 26.15.0;
@swc/core 1.16.32, tsx 4.23.16, @swc-node/register 1.12.1, ts-node 10.9.2,
jiti 2.7.0, Deno 2.5.3, TypeScript 7.1.2 and 5.9.3, @swc/cli 0.8.2 and
esbuild 0.28.2.

To run them, from a clone of the repository (Deno is skipped when it isn't
installed):

```shell
npm install && npm run build
npm install --prefix ./bench
node ./bench/run.ts start
node ./bench/run.ts build --project a-3000 --runs 3
```

-   **bleed is measured from `dist/`**: run `npm run build` again after
    changing its code.
-   **`--project`** takes `a` or `b` and a number of modules, like `b-1000`,
    and can be repeated. The projects are generated in `bench/projects/` the
    first time, always the same for the same name.
-   **`--runs`** sets the measured runs of each tool (by default 7 up to 1000
    modules and 5 above), and **`--only`** and **`--skip`** take a regular
    expression to choose the tools by their name. `--help` lists the options.
-   **It takes a while**: about 20 minutes for `start` with the four projects,
    mostly ts-node (about 20 s per run with 3000 modules; `--skip ts-node`
    leaves about 8), and about 5 for `build`. Other programs running at the
    same time change the results.
-   **The output**: each project prints the median, the fastest and slowest
    runs of each tool, and whether its output was right. At the end, a table
    like the ones below.

### Running

|                                  |    a-300 |    b-300 |   a-3000 |   b-3000 |
| -------------------------------- | -------: | -------: | -------: | -------: |
| `bleed start`, warm              |      497 |  **540** |    1,840 |**2,382** |
| `bleed start`, cold              |      723 |      919 |    3,900 |    6,185 |
| `bleed start --no-cache`         |      642 |      813 |    3,101 |    5,346 |
| `tsx`, warm                      |      507 |      603 |    2,514 |    3,382 |
| `tsx`, cold                      |    1,615 |    1,798 |   12,194 |   14,365 |
| `tsx`, no cache                  |    1,533 |    1,730 |   11,191 |   13,315 |
| `@swc-node/register`             |    1,081 |    1,202 |    5,830 |    7,430 |
| `node` (type stripping)          |      425 |        — |    2,531 |        — |
| `jiti`, warm                     |      387 |        — |    2,799 |        — |
| `ts-node`, `transpileOnly`       |    2,481 |        — |   17,298 |        — |
| `ts-node`, type checking         |    3,824 |        — |   23,373 |        — |
| `ts-node`, with swc              |    3,824 |        — |   23,387 |        — |
| `deno`, warm                     |  **143** |        — |  **928** |        — |

In bold, the fastest of each column. —: it can't run the project. Node.js
only removes types (no enums, parameter properties nor decorators), and none
of them reads the `paths` of the tsconfig. `bleed start` and `tsx` run the
program in a child process. Deno is another runtime.

### Building

|                                  |    a-300 |    b-300 |   a-3000 |   b-3000 |
| -------------------------------- | -------: | -------: | -------: | -------: |
| `bleed build`, warm              |      235 |      246 |      807 |      879 |
| `bleed build`, cold              |      286 |      318 |    1,266 |    1,621 |
| `bleed build --no-cache`         |      246 |      281 |      932 |    1,340 |
| `@swc/cli`                       |      377 |      430 |    1,700 |    2,165 |
| `tsc` 7                          |      276 |    312 ✗ |    1,615 |  2,001 ✗ |
| `tsc` 7 `--noCheck`              |      200 |    219 ✗ |      808 |  1,056 ✗ |
| `tsc` 5.9                        |    2,350 |  2,720 ✗ |   12,647 | 17,004 ✗ |
| `tsc` 5.9 `--noCheck`            |    1,367 |  1,656 ✗ |    6,282 |  8,895 ✗ |
| `esbuild`, one output per file   |     77 ✗ |     89 ✗ |    784 ✗ |    924 ✗ |
| `esbuild --bundle`               |   **52** |   **69** |  **429** |  **820** |

In bold, the fastest of each column. ✗: the output doesn't run. `tsc` doesn't
replace path aliases, and `esbuild` without `--bundle` neither replaces them
nor rewrites the `.ts` imports (`tsc` ran with
`--rewriteRelativeImportExtensions`). `tsc` without `--noCheck` also
type-checks the project, and `esbuild --bundle` writes a single file instead
of one per module. `@swc/cli` ran with the same swc options as `bleed build`.

## Upgrading from v1

-   **Node.js 26** is required.
-   **`--config` is gone**. `bleed start` (and the loader) pick the tsconfig of
    each file (see [Which tsconfig is used when running](#which-tsconfig-is-used-when-running)),
    and `bleed build` takes the tsconfig as an optional argument:
    `bleed build -c tsconfig.build.json` is now `bleed build tsconfig.build.json`.
-   **`bleed test` is new**: `node --import @bleed-believer/cli --test "…"`
    still works, and `bleed test "…"` does the same.
-   **`bleed build` follows `tsc` 7**: the output layout, the extensions and the
    module format of each file are the ones `tsc` would emit (except `rootDir`,
    see [Building](#building)).

## Known limitations

-   **No type checking**: run `tsc --noEmit` for that.
-   **`bleed build`** writes no `declarationMap` files, doesn't use `mapRoot`,
    and doesn't follow symlinked folders when it lists the files.
-   **A file that no tsconfig includes**, and that is only reached through an
    import, uses the nearest tsconfig when running. `tsc -p` would compile it
    with the options of the project that imports it.
-   **`import x = require("…")`** isn't supported with `"module": "preserve"`.
-   **Some `paths` patterns are rejected** with an `UnsupportedPathsError`,
    because swc can't handle them.
-   **With `"module": "commonjs"`**, path aliases that end in `.ts` keep that
    extension in the output (relative imports are rewritten).
-   **TypeScript files inside `node_modules`** are transformed too, while Node
    refuses to run them.

## License

[MIT](./LICENSE)
