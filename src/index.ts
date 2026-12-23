import { enableCompileCache, registerHooks, setSourceMapsSupport } from 'node:module';
import { join } from 'node:path';

import { getCacheDir, TransformCache } from './transform-cache/index.ts';
import { CustomHook } from './custom-hooks/index.ts';
import { Tsconfig } from './tsconfig/index.ts';

// Node keeps the V8 code cache of every module it compiles (the JavaScript given by
// swc included), and this package keeps the swc results. `NODE_COMPILE_CACHE` and
// `NODE_DISABLE_COMPILE_CACHE` still control Node's: they take precedence.
const cacheDir = getCacheDir();
if (cacheDir !== null) {
    enableCompileCache({ directory: join(cacheDir, 'v8') });
}

const tsconfigData = new Tsconfig().load();
const customHooks = new CustomHook(tsconfigData, {
    cache: cacheDir !== null
    ?   new TransformCache(join(cacheDir, 'run'))
    :   null
});

setSourceMapsSupport(true);
registerHooks({
    load:       (...args) => customHooks.load(...args),
    resolve:    (...args) => customHooks.resolve(...args)
});
