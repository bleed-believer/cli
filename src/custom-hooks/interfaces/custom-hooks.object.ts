import type { LoadHookFunction } from './load-hook.function.ts';
import type { ResolveHookFunction } from './resolve-hook.function.ts';
import type { LoadFnOutput, LoadHookContext, ResolveFnOutput, ResolveHookContext } from 'node:module';

export interface CustomHooksObject {
    load(
        url: string,
        context: LoadHookContext,
        nextLoad: LoadHookFunction
    ): LoadFnOutput;

    resolve(
        specifier: string,
        context: ResolveHookContext,
        nextResolve: ResolveHookFunction
    ): ResolveFnOutput;
}