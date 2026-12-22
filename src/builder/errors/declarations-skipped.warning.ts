/**
 * Emitted by `Builder.build` when the tsconfig asks for declarations (`declaration`
 * or `composite`) without `isolatedDeclarations`: swc can only emit them from
 * code whose exports have explicit types.
 */
export class DeclarationsSkippedWarning extends Error {
    /** The path of the tsconfig. */
    readonly tsconfigPath: string;

    /**
     * @param tsconfigPath The path of the tsconfig.
     */
    constructor(tsconfigPath: string) {
        super(
            `"${tsconfigPath}" asks for declaration files, but they are not emitted: ` +
            `swc can only emit them with "isolatedDeclarations": true. ` +
            `Enable it (tsc --noEmit reports the exports that need explicit types), ` +
            `or emit them with tsc --emitDeclarationOnly.`
        );

        this.name = 'DeclarationsSkippedWarning';
        this.tsconfigPath = tsconfigPath;
    }
}
