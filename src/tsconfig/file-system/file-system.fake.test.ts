import { describe, it } from 'node:test';

import { FileSystemFake } from './file-system.fake.ts';

describe('new FileSystemFake(files); → in-memory file system', () => {
    const target = new FileSystemFake({
        '/p/a.json': '{ "a": 1 }',
        '/p/array.json': '[]',
        '/p/bad.json': '{ bad',
        '/p/sub/b.json': '{}'
    })
        .link('/p/link', '/real')
        .fail('/p/locked', 'EACCES');

    it(`isFile → only declared files`, (t: it.TestContext) => {
        t.assert.strictEqual(target.isFile('/p/a.json'), true);
        t.assert.strictEqual(target.isFile('/p/sub'), false);
        t.assert.strictEqual(target.isFile('/p/missing'), false);
    });

    it(`isDirectory → inferred from file paths`, (t: it.TestContext) => {
        t.assert.strictEqual(target.isDirectory('/p'), true);
        t.assert.strictEqual(target.isDirectory('/p/sub'), true);
        t.assert.strictEqual(target.isDirectory('/p/a.json'), false);
        t.assert.strictEqual(target.isDirectory('/p/su'), false);
    });

    it(`readJsonObject → only valid JSON objects`, (t: it.TestContext) => {
        t.assert.deepStrictEqual(target.readJsonObject('/p/a.json'), { a: 1 });
        t.assert.strictEqual(target.readJsonObject('/p/array.json'), undefined);
        t.assert.strictEqual(target.readJsonObject('/p/bad.json'), undefined);
        t.assert.strictEqual(target.readJsonObject('/p/missing'), undefined);
    });

    it(`realpath → replaces linked prefixes`, (t: it.TestContext) => {
        t.assert.strictEqual(target.realpath('/p/link/x.json'), '/real/x.json');
        t.assert.strictEqual(target.realpath('/p/linked/x.json'), '/p/linked/x.json');
    });

    it(`fail → every access throws the code`, (t: it.TestContext) => {
        t.assert.throws(() => target.isFile('/p/locked'), { code: 'EACCES' });
        t.assert.throws(() => target.isDirectory('/p/locked'), { code: 'EACCES' });
        t.assert.throws(() => target.readJsonObject('/p/locked'), { code: 'EACCES' });
    });
});
