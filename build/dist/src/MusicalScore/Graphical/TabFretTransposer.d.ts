import { MusicSheet } from "../MusicSheet";
/** Gives the tablature notes of a transposed sheet the frets of their transposed pitches (TabNote.TransposedFretNumber).
 *  A note stays on its string, so the fingering the XML gives moves along the fretboard as a whole: transposed 3 halftones up,
 *  a D major chord on frets 2-3-2 is an F major chord on frets 5-6-5, and a slide from fret 3 to 5 goes from fret 6 to 8.
 *
 *  Only a note that leaves the fretboard on its string (below fret 0 or above EngravingRules.TabTransposeMaxFret) moves to
 *  the nearest string that it fits on and that no other note at its time is on, together with the notes it's connected
 *  to by a tie, hammer-on, pull-off or slide. A note that fits on no string (e.g. below the lowest open string) stays
 *  on its string an octave higher or lower. */
export declare class TabFretTransposer {
    /** Open strings in halftones from the lowest, if the XML gives no <staff-tuning>: guitar, and bass for 4 lines. */
    private static readonly standardTuning;
    private static readonly standardTuningBass;
    /** Sets the transposed fret and string of all tablature notes, or removes them if their instrument isn't transposed.
     *  @param transposing whether the sheet's notes are transposed at all: whether a transpose calculator is set
     *  @param maxFret the highest fret of the fretboard
     */
    static transposeFrets(sheet: MusicSheet, transposing: boolean, maxFret: number): void;
    /** The note and the tablature notes it has to share a string with: those of its ties, hammer-ons, pull-offs and slides. */
    private static connectedNotes;
    /** Places the notes, which are on one string in the XML, on the string nearest to it that they all fit on transposed,
     *  first of all their own. Returns false, leaving them unplaced, if there is none, or if they are on different strings. */
    private static placeOnOneString;
    /** Whether no other note at the note's time is on the string (transposed, if it's already placed). */
    private static isStringFree;
}
