import { Fraction } from "../../Common/DataObjects/Fraction";
import { Instrument } from "../../MusicalScore/Instrument";
import { MusicSheet } from "../../MusicalScore/MusicSheet";
/**
 * How loud an instrument plays at each place of the sheet, from its dynamics and hairpins. Those of one staff are for all staves
 * of the instrument: a piano's are written once, between its two.
 */
export declare class Dynamics {
    constructor(sheet: MusicSheet, instrument: Instrument);
    private readonly marks;
    private readonly hairpins;
    /** From 0 to 1. A hairpin leads from one loudness to another, which stays until the next dynamic or hairpin. */
    loudnessAt(timestamp: Fraction): number;
    private add;
    /** The dynamic right after a hairpin, if it goes the hairpin's way. */
    private goalOf;
}
