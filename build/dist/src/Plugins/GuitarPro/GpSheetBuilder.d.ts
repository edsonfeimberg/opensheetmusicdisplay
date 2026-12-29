import { EngravingRules } from "../../MusicalScore/Graphical/EngravingRules";
import { IAfterSheetReadingModule } from "../../MusicalScore/Interfaces/IAfterSheetReadingModule";
import { MusicSheet } from "../../MusicalScore/MusicSheet";
import { GpScore } from "./GpScore";
/** Makes the MusicSheet from what was read from a Guitar Pro file, without MusicXML in between. */
export declare class GpSheetBuilder {
    constructor(score: GpScore, rules: EngravingRules, afterSheetReadingModules?: IAfterSheetReadingModule[]);
    private readonly score;
    private readonly rules;
    private readonly modules;
    private sheet;
    private parts;
    private measure;
    private masterBar;
    build(path: string): MusicSheet;
    private setTexts;
    private addInstrument;
    /** Each drum is a sound of its own, which the notes refer to. */
    private addDrums;
    private addMeasure;
    /** The key signature of a staff: a transposing instrument, e.g. a clarinet, has one of its own. */
    private writtenKey;
    private isPercussion;
    private setClef;
    private createClef;
    private addVoices;
    private getVoice;
    private addBarRest;
    private addVoiceEntry;
    private addBeats;
    private placeBeats;
    private setCommonValues;
    private addRest;
    private addNotes;
    private createNote;
    private createTabNote;
    private createDrumNote;
    /** Writes a note as the file does, if it says, otherwise as the key signature suggests. */
    private createPitch;
    /**
     * Connects a note with the one before it on its string: with a tie, or, if it is in the very next beat, with the hammer-on,
     * pull-off or slide that one starts.
     */
    private connect;
    private addSlur;
    private addArticulations;
    /** Beams join the short notes of a beat, or of a group the file gives. */
    private addBeams;
    private beamGroupEnds;
    private addTuplets;
    private addTexts;
    private createText;
    /** A dashed line after a text, over the beats it applies to. */
    private updateLine;
    private addLyrics;
    private expressionsAt;
    private addTempos;
    private addRepetitions;
}
