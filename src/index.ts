import { registerHooks, setSourceMapsSupport } from 'node:module';

import { CustomHook } from './custom-hooks/index.ts';
import { Tsconfig } from './tsconfig/index.ts';

const tsconfigData = await new Tsconfig().load();
const customHooks = new CustomHook(tsconfigData);
setSourceMapsSupport(true);
registerHooks({
    load:       (...args) => customHooks.load(...args),
    resolve:    (...args) => customHooks.resolve(...args)
});