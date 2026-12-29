import { GpBeat, GpNote, GpScore } from "./GpScore";
/**
 * Reads Guitar Pro 3, 4 and 5 files: one after another, the values of a fixed sequence, where flags say which ones follow.
 *
 * Based on the Rust crate guitarpro (https://github.com/slundi/guitarpro), MIT licensed, see LICENSE-guitarpro.
 */
export declare class Gp3To5Reader {
    constructor(data: Uint8Array);
    private readonly reader;
    /** E.g. 406 for 4.06, 500 or 510. */
    private version;
    private channels;
    private masterBars;
    private tracks;
    read(): GpScore;
    private readInfo;
    private readLyrics;
    private skipPageSetup;
    private readChannels;
    private readDirections;
    private readMasterBars;
    private readMarkerAndKey;
    /** Up to version 4, an ending has the number of the last pass it is for: the first ones are those no ending before it has. */
    private endingPasses;
    private readTrack;
    private readBars;
    private readVoice;
    private readBeat;
    private setFret;
    /**
     * A tied note may be written without its fret: it is the one of the note before it on its string.
     * Without a note nearby that it could go on from, it is a note of its own.
     */
    private completeTiedNotes;
    private readChordName;
    private readBeatEffects3;
    private readBeatEffects4;
    private readBrush;
    private readMixChange;
    /** Returns the grace note before the note, if it has one. */
    private readNote;
    private readNoteEffects3;
    private readNoteEffects4;
    private readBend;
    private readGrace;
    private readSlide;
    private readHarmonic;
    /**
     * Version 5 has the pitch an artificial harmonic is written at, instead of where the string is touched for it: as many frets
     * over the note as the pitch is semitones over it.
     */
    private touchedFret;
}
/** The slides of a note as Guitar Pro 5 and later keep them, a bit for each. */
export declare function setSlides(note: GpNote, flags: number): void;
/** How long a beat takes, as a fraction of a whole note. */
export declare function beatLength(beat: GpBeat): number;
