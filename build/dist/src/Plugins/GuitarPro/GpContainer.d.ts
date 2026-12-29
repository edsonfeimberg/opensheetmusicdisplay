export type GpFileKind = "binary" | "gpx" | "zip";
/**
 * Tells the kinds of Guitar Pro files apart by how they start. Undefined: not a Guitar Pro file.
 * A zip archive can be something else, e.g. a compressed MusicXML: see readScoreFromZip().
 */
export declare function guitarProFileKind(data: Uint8Array): GpFileKind;
/** The XML of a Guitar Pro 7 or 8 file. Undefined if the archive is something else. */
export declare function readScoreFromZip(data: Uint8Array): Promise<string>;
/** The XML of a Guitar Pro 6 file. */
export declare function readScoreFromGpx(data: Uint8Array): string;
