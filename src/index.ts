import { Tsconfig } from './tsconfig/index.ts';
import { Swcrc } from './srcrc/index.ts';

const tsconfig = await new Tsconfig().load('./tsconfig.json');
const swcrc = new Swcrc().transform(tsconfig);
console.log(swcrc);