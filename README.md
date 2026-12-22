# @bleed-believer/cli

Run TypeScript directly with Node.js, using your `tsconfig.json`: path aliases,
decorators, enums and the module format all work like they do after compiling
with `tsc`. The code is transformed with [swc](https://swc.rs), so there is no
type checking and no build step.

> **Scope of v2.** For now, this version only *runs* TypeScript through
> `node --import`. The `bleed` executable from v1 (`bleed start`, `bleed build`,
> `--config`) isn't available yet. A command to transpile the project is planned.

## Requirements

-   Node.js 26. It uses `module.registerHooks`, and it's tested with Node.js 26.15.

## Installation

```shell
npm i --save-dev @bleed-believer/cli
```

`typescript` isn't needed to run your code, only to type-check it (`tsc --noEmit`).

## Usage

Load the package with `--import`, then pass your entry file and its arguments as usual:

```shell
node --import @bleed-believer/cli ./src/index.ts

# Arguments after the file go to your program
node --import @bleed-believer/cli ./src/index.ts server --dev

# Restart on changes with Node's own watch mode
node --watch --import @bleed-believer/cli ./src/index.ts
```

In `package.json`:

```json
{
    "scripts": {
        "start": "node --import @bleed-believer/cli ./src/index.ts",
        "dev": "node --watch --import @bleed-believer/cli ./src/index.ts"
    }
}
```

## What it does

-   **Reads your tsconfig like tsc 7**: `extends` (relative paths and packages,
    with their `exports`), `${configDir}`, and every path option relative to the
    file that declares it.
-   **Path aliases**: imports that match `compilerOptions.paths` are resolved at
    runtime.
-   **Full TypeScript syntax**, not only type stripping: enums, namespaces,
    parameter properties, decorators (legacy ones with `experimentalDecorators`,
    including `emitDecoratorMetadata`, and standard ones otherwise) and JSX in
    `.tsx` files.
-   **`.js` imports find their `.ts` files**: `./user.js` loads `./user.ts` when
    it exists (also `.mjs` → `.mts`, `.cjs` → `.cts` and `.jsx` → `.tsx`), so the
    imports you write for the compiled output work too.
-   **Source maps**: when the tsconfig enables `sourceMap` or `inlineSourceMap`,
    stack traces point to the lines of your `.ts` files.
-   **Monorepos**: every file uses the tsconfig of its own package (see below).

## Which tsconfig is used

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

## Known limitations

-   **No type checking**: run `tsc --noEmit` for that.
-   **A file that no tsconfig includes**, and that is only reached through an
    import, uses the nearest tsconfig. `tsc -p` would compile it with the
    options of the project that imports it.
-   **`import x = require("…")`** isn't supported with `"module": "preserve"`.
-   **Some `paths` patterns are rejected** with an `UnsupportedPathsError`,
    because swc can't handle them.
-   **TypeScript files inside `node_modules`** are transformed too, while Node
    refuses to run them.
