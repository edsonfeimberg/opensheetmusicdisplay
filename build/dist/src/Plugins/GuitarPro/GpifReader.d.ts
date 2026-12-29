import { GpScore } from "./GpScore";
/**
 * Reads the XML of Guitar Pro 6, 7 and 8 ("GPIF"). Its bars, voices, beats, notes and rhythms are lists of their own, which
 * refer to each other by number: a rhythm used twice is written once.
 *
 * Based on the Rust crate guitarpro (https://github.com/slundi/guitarpro), MIT licensed, see LICENSE-guitarpro.
 */
export declare class GpifReader {
    constructor(xml: string);
    private readonly root;
    private readonly bars;
    private readonly voices;
    private readonly beats;
    private readonly notes;
    private readonly rhythms;
    read(): GpScore;
    private byId;
    private readMasterBar;
    private readTempos;
    private readTrack;
}
