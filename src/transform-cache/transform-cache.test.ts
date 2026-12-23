import type { Options } from '@swc/core';

import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { after, before, describe, it } from 'node:test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { TransformCache } from './transform-cache.ts';

const options: Options = { filename: '/p/src/a.ts', jsc: { target: 'esnext' } };

describe('TransformCache.get(path, source, options); → entries', () => {
    let dir: string;
    before(async () => { dir = await mkdtemp(join(tmpdir(), 'transform-cache-')); });
    after(() => rm(dir, { recursive: true, force: true }));

    it('nothing kept → undefined', (t: it.TestContext) => {
        t.assert.strictEqual(new TransformCache(join(dir, 'empty')).get('/p/src/a.ts', 'src', options), undefined);
    });

    it('kept → the result, also for another instance over the same folder', (t: it.TestContext) => {
        const folder = join(dir, 'kept');
        new TransformCache(folder).set('/p/src/a.ts', 'src', options, 'result\nwith lines');
        t.assert.strictEqual(new TransformCache(folder).get('/p/src/a.ts', 'src', options), 'result\nwith lines');
    });

    it('another source, options or swc version → undefined', (t: it.TestContext) => {
        const folder = join(dir, 'changed');
        new TransformCache(folder, { swcVersion: '1.0.0' }).set('/p/src/a.ts', 'src', options, 'result');

        const cache = new TransformCache(folder, { swcVersion: '1.0.0' });
        t.assert.strictEqual(cache.get('/p/src/a.ts', 'src', options), 'result');
        t.assert.strictEqual(cache.get('/p/src/a.ts', 'src2', options), undefined);
        t.assert.strictEqual(cache.get('/p/src/a.ts', 'src', { ...options, jsc: { target: 'es2022' } }), undefined);
        t.assert.strictEqual(new TransformCache(folder, { swcVersion: '1.0.1' }).get('/p/src/a.ts', 'src', options), undefined);
    });

    it('one entry per path: setting it again replaces it, other paths are apart', async (t: it.TestContext) => {
        const folder = join(dir, 'replaced');
        const cache = new TransformCache(folder);
        cache.set('/p/src/a.ts', 'v1', options, 'r1');
        cache.set('/p/src/a.ts', 'v2', options, 'r2');
        cache.set('/p/src/b.ts', 'v1', options, 'rb');

        t.assert.strictEqual(cache.get('/p/src/a.ts', 'v1', options), undefined);
        t.assert.strictEqual(cache.get('/p/src/a.ts', 'v2', options), 'r2');
        t.assert.strictEqual(cache.get('/p/src/b.ts', 'v1', options), 'rb');
        // No temporary file is left behind.
        t.assert.strictEqual((await readdir(folder)).length, 2);
    });

    it(`"paths" with several substitutions → nothing kept`, (t: it.TestContext) => {
        const folder = join(dir, 'paths');
        const cache = new TransformCache(folder);
        const single: Options = { ...options, jsc: { baseUrl: '/p', paths: { '@a/*': [ './src/*' ] } } };
        const several: Options = { ...options, jsc: { baseUrl: '/p', paths: { '@a/*': [ './src/*', './lib/*' ] } } };

        cache.set('/p/src/a.ts', 'src', single, 'single');
        cache.set('/p/src/b.ts', 'src', several, 'several');
        t.assert.strictEqual(cache.get('/p/src/a.ts', 'src', single), 'single');
        t.assert.strictEqual(cache.get('/p/src/b.ts', 'src', several), undefined);
    });
});

describe('TransformCache.set(path, source, options, result); → failures', () => {
    it(`the folder can't be created → doesn't throw, nothing kept`, (t: it.TestContext) => {
        const cache = new TransformCache('/c', {
            mkdirSync: () => { throw new Error('EACCES'); },
            writeFileSync: () => t.assert.fail('written'),
            readFileSync: () => { throw new Error('ENOENT'); }
        });

        cache.set('/p/src/a.ts', 'src', options, 'result');
        t.assert.strictEqual(cache.get('/p/src/a.ts', 'src', options), undefined);
    });

    it(`the rename fails → doesn't throw, the temporary file is removed`, (t: it.TestContext) => {
        const written: string[] = [];
        const removed: string[] = [];
        const cache = new TransformCache('/c', {
            mkdirSync: () => undefined,
            writeFileSync: path => { written.push(path); },
            renameSync: () => { throw new Error('EXDEV'); },
            rmSync: path => { removed.push(path); }
        });

        cache.set('/p/src/a.ts', 'src', options, 'result');
        t.assert.strictEqual(written.length, 1);
        t.assert.match(written[0], /^\/c\/[0-9a-f]{40}\.[0-9a-f-]{36}\.tmp$/);
        t.assert.deepStrictEqual(removed, written);
    });

    it('the folder is created once', (t: it.TestContext) => {
        let created = 0;
        const cache = new TransformCache('/c', {
            mkdirSync: () => { created++; },
            writeFileSync: () => undefined,
            renameSync: () => undefined
        });

        cache.set('/p/src/a.ts', 'src', options, 'result');
        cache.set('/p/src/b.ts', 'src', options, 'result');
        t.assert.strictEqual(created, 1);
    });
});
