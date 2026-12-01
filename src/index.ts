import { Tsconfig } from './tsconfig/index.ts';

const tsconfig = new Tsconfig();
const tsconfigData = await tsconfig.load('./tsconfig.json');
console.log(tsconfigData);