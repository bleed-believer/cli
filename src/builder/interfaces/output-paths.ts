/** Where the outputs of a source file are written. */
export interface OutputPaths {
    /** The JavaScript file. Its source map is this path plus `.map`. */
    js: string;
    /** The declaration file. */
    dts: string;
}
