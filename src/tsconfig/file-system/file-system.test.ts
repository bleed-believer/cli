import type { FileSystemInject } from './interfaces/index.ts';

import { describe, it } from 'node:test';

import { FileSystem } from './file-system.ts';

function failWith(code: string): never {
    const err = new Error(code) as Error & { code: string; };
    err.code = code;
    throw err;
}

const inject: FileSystemInject = {
    statSync: path => {
        switch (path) {
            case '/dir':
                return { isFile: () => false, isDirectory: () => true };

            case '/file.json':
            case '/array.json':
            case '/bad.json':
                return { isFile: () => true, isDirectory: () => false };

            case '/locked':
                return failWith('EACCES');

            case '/file.json/inner':
                return failWith('ENOTDIR');

            default:
                return failWith('ENOENT');
        }
    },
    readFileSync: path => {
        switch (path) {
            case '/file.json':  return '{ "a": 1 }';
            case '/array.json': return '[ 1, 2 ]';
            case '/bad.json':   return '{ bad json';
            default:            return failWith('ENOENT');
        }
    },
    realpathSync: path => `/real${path}`
};

describe('FileSystem.isFile(path); → boolean', () => {
    const target = new FileSystem(inject);

    it(`file → true`, (t: it.TestContext) => {
        t.assert.strictEqual(target.isFile('/file.json'), true);
    });

    it(`directory → false`, (t: it.TestContext) => {
        t.assert.strictEqual(target.isFile('/dir'), false);
    });

    it(`ENOENT → false`, (t: it.TestContext) => {
        t.assert.strictEqual(target.isFile('/missing'), false);
    });

    it(`ENOTDIR → false`, (t: it.TestContext) => {
        t.assert.strictEqual(target.isFile('/file.json/inner'), false);
    });

    it(`EACCES → rethrown`, (t: it.TestContext) => {
        t.assert.throws(() => target.isFile('/locked'), { code: 'EACCES' });
    });
});

describe('FileSystem.isDirectory(path); → boolean', () => {
    const target = new FileSystem(inject);

    it(`directory → true`, (t: it.TestContext) => {
        t.assert.strictEqual(target.isDirectory('/dir'), true);
    });

    it(`file → false`, (t: it.TestContext) => {
        t.assert.strictEqual(target.isDirectory('/file.json'), false);
    });

    it(`ENOENT → false`, (t: it.TestContext) => {
        t.assert.strictEqual(target.isDirectory('/missing'), false);
    });

    it(`EACCES → rethrown`, (t: it.TestContext) => {
        t.assert.throws(() => target.isDirectory('/locked'), { code: 'EACCES' });
    });
});

describe('FileSystem.readJsonObject(path); → object', () => {
    const target = new FileSystem(inject);

    it(`valid JSON object → parsed`, (t: it.TestContext) => {
        t.assert.deepStrictEqual(target.readJsonObject('/file.json'), { a: 1 });
    });

    it(`JSON array → undefined`, (t: it.TestContext) => {
        t.assert.strictEqual(target.readJsonObject('/array.json'), undefined);
    });

    it(`invalid JSON → undefined`, (t: it.TestContext) => {
        t.assert.strictEqual(target.readJsonObject('/bad.json'), undefined);
    });

    it(`missing file → undefined`, (t: it.TestContext) => {
        t.assert.strictEqual(target.readJsonObject('/missing'), undefined);
    });

    it(`EACCES → rethrown`, (t: it.TestContext) => {
        t.assert.throws(() => target.readJsonObject('/locked'), { code: 'EACCES' });
    });
});

describe('FileSystem.realpath(path); → string', () => {
    it(`delegates to the injected realpath`, (t: it.TestContext) => {
        const target = new FileSystem(inject);
        t.assert.strictEqual(target.realpath('/link'), '/real/link');
    });
});
