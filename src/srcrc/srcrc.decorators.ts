import type { TransformConfig } from '@swc/core';
import type { CompilerOptions } from './interfaces/index.ts';

type DecoratorsTransform = Pick<TransformConfig, 'legacyDecorator' | 'decoratorMetadata' | 'decoratorVersion'>;

/**
 * Gets the swc decorators transform equivalent to tsc. Without `experimentalDecorators`,
 * tsc emits the standard decorators, which behave like the swc "2023-11" version.
 * @param options The tsc options.
 */
export function transformDecorators(options: CompilerOptions): DecoratorsTransform {
    return options.experimentalDecorators
    ?   { legacyDecorator: true, decoratorMetadata: !!options.emitDecoratorMetadata }
    :   { decoratorVersion: '2023-11' };
}
