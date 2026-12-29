import { Note } from "./Note";
import { Fraction } from "../../Common/DataObjects/Fraction";
import { VoiceEntry } from "./VoiceEntry";
import { SourceStaffEntry } from "./SourceStaffEntry";
import { Pitch } from "../../Common/DataObjects/Pitch";
import { SourceMeasure } from "./SourceMeasure";
import { TabTechniques } from "../../Plugins/GuitarPro/TabTechniques";
/** One bend movement, measured in semitones rather than fret numbers. */
export interface TabBendSegment {
    bendalter: number;
    direction: string;
}
export declare class TabNote extends Note {
    constructor(voiceEntry: VoiceEntry, parentStaffEntry: SourceStaffEntry, length: Fraction, pitch: Pitch, sourceMeasure: SourceMeasure, stringNumber: number, fretNumber: number, bendArray: TabBendSegment[]);
    /** Whether the fret number is drawn: false when the `<notations>` with string and fret have print-object="no",
     *  e.g. for the end note of a bend from MuseScore (see VoiceGenerator). */
    FretVisible: boolean;
    /** Whether the fret number is drawn in parentheses, from `<notehead parentheses="yes">`. */
    FretParentheses: boolean;
    /** Techniques read from a Guitar Pro file, undefined for a note of a MusicXML. */
    Techniques: TabTechniques;
    private stringNumberTab;
    private fretNumber;
    private bendArray;
    /** Returns the string number the note should be played on. Note there can also be violin string numbers in treble clef. */
    get StringNumberTab(): number;
    /** The fret number given in the XML. A transposed sheet draws {@link DisplayedFretNumber}. */
    get FretNumber(): number;
    /** The fret of the transposed note, undefined if the sheet isn't transposed (like Note.TransposedPitch), see TabFretTransposer. */
    TransposedFretNumber: number;
    /** The string of the transposed note, undefined if the sheet isn't transposed. It's the XML's string (StringNumberTab)
     *  unless the transposed note doesn't fit on that string, see TabFretTransposer. */
    TransposedStringNumberTab: number;
    /** The fret number that is drawn: the transposed one if the sheet is transposed, otherwise the XML's. */
    get DisplayedFretNumber(): number;
    /** The string the fret number is drawn on: the transposed note's if the sheet is transposed, otherwise the XML's. */
    get DisplayedStringNumberTab(): number;
    get BendArray(): TabBendSegment[];
    hasTabEffects(): boolean;
}
