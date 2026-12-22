/** What happened with a source file in a build. */
export interface BuildResult {
    /** The absolute path of the source file. */
    source: string;
    /** The paths of the files written, in the order they were written. */
    outputs: string[];
    /**
     * Why the file couldn't be built, when it failed. When only its declarations
     * failed, its JavaScript is in `outputs` anyway.
     */
    error?: unknown;
}
