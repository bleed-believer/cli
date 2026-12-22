import type { CompilerOptions } from '../srcrc/interfaces/index.ts';
import type { EmitFormat, PackageType } from './emit-format.ts';

import { describe, it } from 'node:test';

import { getEmitFormat } from './emit-format.ts';

// Every expected value was checked compiling with tsc 7.0.2.

type Case = [ CompilerOptions['module'], string, PackageType, EmitFormat ];

function run(cases: Case[]): void {
    for (const [ module, extension, packageType, expected ] of cases) {
        it(`${module} + "${extension}" + type ${packageType} → ${expected}`, (t: it.TestContext) => {
            t.assert.strictEqual(getEmitFormat(module, extension, packageType), expected);
        });
    }
}

describe('getEmitFormat(module, extension, packageType); → commonjs', () => {
    run([
        [ 'commonjs', '.ts',  'none',     'commonjs' ],
        [ 'commonjs', '.ts',  'module',   'commonjs' ],
        [ 'commonjs', '.tsx', 'module',   'commonjs' ],
        [ 'commonjs', '.mts', 'none',     'module'   ],
        [ 'commonjs', '.cts', 'module',   'commonjs' ],
    ]);
});

describe('getEmitFormat(module, extension, packageType); → ES modules', () => {
    run([
        [ undefined,  '.ts',  'none',     'module'   ],
        [ 'es6',      '.ts',  'commonjs', 'module'   ],
        [ 'es2015',   '.tsx', 'none',     'module'   ],
        [ 'es2020',   '.ts',  'none',     'module'   ],
        [ 'es2022',   '.ts',  'none',     'module'   ],
        [ 'esnext',   '.ts',  'commonjs', 'module'   ],
        [ 'esnext',   '.mts', 'commonjs', 'module'   ],
        [ 'esnext',   '.cts', 'module',   'commonjs' ],
        [ undefined,  '.cts', 'none',     'commonjs' ],
    ]);
});

describe('getEmitFormat(module, extension, packageType); → node16…nodenext', () => {
    const cases: Case[] = [];
    for (const module of [ 'node16', 'node18', 'node20', 'nodenext' ] as const) {
        cases.push(
            [ module, '.ts',  'none',     'commonjs' ],
            [ module, '.ts',  'commonjs', 'commonjs' ],
            [ module, '.ts',  'module',   'module'   ],
            [ module, '.tsx', 'module',   'module'   ],
            [ module, '.mts', 'commonjs', 'module'   ],
            [ module, '.cts', 'module',   'commonjs' ],
        );
    }

    run(cases);
});

describe('getEmitFormat(module, extension, packageType); → preserve', () => {
    run([
        [ 'preserve', '.ts',  'none',     'preserve' ],
        [ 'preserve', '.mts', 'commonjs', 'preserve' ],
        [ 'preserve', '.cts', 'module',   'preserve' ],
    ]);
});

describe('getEmitFormat(module, extension, packageType); → extension case', () => {
    run([
        [ 'esnext',   '.CTS', 'none',     'commonjs' ],
        [ 'commonjs', '.MTS', 'none',     'module'   ],
    ]);
});
