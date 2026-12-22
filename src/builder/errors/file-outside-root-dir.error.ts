/**
 * Thrown when a file to build isn't inside the `rootDir`, so it has no place in
 * the `outDir`. tsc reports it as TS6059 and writes the file beside its source.
 */
export class FileOutsideRootDirError extends Error {
    /** The path of the file. */
    readonly path: string;
    /** The absolute `rootDir`. */
    readonly rootDir: string;

    /**
     * @param path The path of the file.
     * @param rootDir The absolute `rootDir`.
     */
    constructor(path: string, rootDir: string) {
        super(
            `"${path}" is not inside the rootDir "${rootDir}", so it has no place in the outDir. ` +
            `Set "rootDir" to a folder that contains every source file.`
        );

        this.name = 'FileOutsideRootDirError';
        this.path = path;
        this.rootDir = rootDir;
    }
}
