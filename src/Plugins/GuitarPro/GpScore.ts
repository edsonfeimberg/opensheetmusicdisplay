/** What the Guitar Pro readers read, whatever the file's version: GpSheetBuilder makes the MusicSheet from it. */
export interface GpScore {
    title: string;
    subtitle: string;
    artist: string;
    album: string;
    words: string;
    music: string;
    copyright: string;
    masterBars: GpMasterBar[];
    tracks: GpTrack[];
}

/** What a bar has in common in all tracks. */
export interface GpMasterBar {
    numerator: number;
    denominator: number;
    /** Sharps, or flats as a negative number. */
    key: number;
    isMinor: boolean;
    isRepeatStart: boolean;
    /** How many times the repeated bars are played, for a bar that ends a repeat, otherwise 0. */
    repeatCount: number;
    /** The passes this bar is played on, e.g. [1, 2]. Empty: on all. */
    endings: number[];
    hasDoubleBar: boolean;
    marker?: string;
    tempos: GpTempo[];
    directions: GpDirection[];
    /** Where in the bar notes are held, as a fraction of a whole note. */
    fermatas: number[];
    /** How many eighths each beam group has, e.g. [2, 2, 2, 2]. */
    beamGroups?: number[];
}

export interface GpTempo {
    /** In the bar: 0 is its start, 1 its end. */
    position: number;
    /** Quarter notes per minute. */
    bpm: number;
    isHidden: boolean;
}

export type GpDirection = "Coda" | "DoubleCoda" | "Segno" | "SegnoSegno" | "Fine" |
    "DaCapo" | "DaCapoAlCoda" | "DaCapoAlDoubleCoda" | "DaCapoAlFine" |
    "DaSegno" | "DaSegnoAlCoda" | "DaSegnoAlDoubleCoda" | "DaSegnoAlFine" |
    "DaSegnoSegno" | "DaSegnoSegnoAlCoda" | "DaSegnoSegnoAlDoubleCoda" | "DaSegnoSegnoAlFine" |
    "DaCoda" | "DaDoubleCoda";

export interface GpTrack {
    name: string;
    shortName: string;
    isPercussion: boolean;
    /** MIDI program, from 0. */
    program: number;
    /** From 0 to 1. */
    volume: number;
    staves: GpStaff[];
    lyrics: GpLyricsLine[];
}

/** One line of a track's lyrics, not yet given to its beats. */
export interface GpLyricsLine {
    /** The index of the bar it starts at. */
    startBar: number;
    text: string;
}

export interface GpStaff {
    /** The MIDI keys of the open strings without the capo, from the highest string (string 1). Empty: no strings. */
    tuning: number[];
    capo: number;
    /** From the written to the sounding pitch in semitones, e.g. -12 for a guitar. */
    transposition: number;
    showsNotation: boolean;
    showsTablature: boolean;
    bars: GpBar[];
}

export interface GpBar {
    clef?: GpClef;
    voices: GpBeat[][];
}

export interface GpClef {
    sign: "G" | "F" | "C" | "percussion";
    line: number;
    octaves: number;
}

export interface GpBeat {
    /** 1 for a whole note, 4 for a quarter. */
    value: number;
    dots: number;
    tuplet?: { actual: number, normal: number };
    isGrace: boolean;
    /** Nothing was written here: neither notes nor a rest. */
    isEmpty: boolean;
    /** Without notes, a rest. */
    notes: GpNote[];
    text?: string;
    chord?: string;
    dynamic?: GpDynamic;
    /** One syllable per lyrics line. */
    lyrics?: string[];
    /** How the hand moves: down is from the lowest string to the highest. */
    brush?: "up" | "down";
    /** Spread more slowly than a brush. */
    isArpeggio: boolean;
    pickStroke?: "up" | "down";
    /** The value the note is repeated in, e.g. 32. */
    tremoloPicking?: number;
    hasVibratoBar: boolean;
    whammy: GpBendPoint[];
}

export type GpDynamic = "ppp" | "pp" | "p" | "mp" | "mf" | "f" | "ff" | "fff";

export interface GpNote {
    /** 1 is the highest string. 0: the note is on no string. */
    string: number;
    fret: number;
    /** The sounding MIDI key, without the harmonic; for percussion, the key of the instrument. */
    key: number;
    /** How the file writes the note, if it says. */
    spelling?: { step: string, alter: number };
    isTieEnd: boolean;
    isDead: boolean;
    isGhost: boolean;
    accent?: "normal" | "heavy" | "tenuto";
    isStaccato: boolean;
    isPalmMuted: boolean;
    isLetRing: boolean;
    hasVibrato: boolean;
    /** Starts a hammer-on or a pull-off to the next note on its string. */
    isHammerOrigin: boolean;
    slide?: "shift" | "legato";
    slideIn?: "below" | "above";
    slideOut?: "down" | "up";
    bend: GpBendPoint[];
    harmonic?: GpHarmonic;
    hasTrill: boolean;
}

export interface GpBendPoint {
    /** 0 is the start of the note, 1 its end. */
    position: number;
    semitones: number;
}

export interface GpHarmonic {
    type: "natural" | "artificial" | "pinch" | "tap" | "semi";
    /** Where the string is touched: from the nut for a natural harmonic, otherwise from the note's fret. */
    fret: number;
}

export function createBeat(): GpBeat {
    return { value: 4, dots: 0, isGrace: false, isEmpty: false, notes: [], isArpeggio: false, hasVibratoBar: false, whammy: [] };
}

export function createNote(): GpNote {
    return {
        string: 0, fret: 0, key: 0, isTieEnd: false, isDead: false, isGhost: false, isStaccato: false, isPalmMuted: false,
        isLetRing: false, hasVibrato: false, isHammerOrigin: false, bend: [], hasTrill: false
    };
}

/** The MIDI key a note sounds at. */
export function soundingKey(note: GpNote): number {
    if (!note.harmonic) {
        return note.key;
    }
    // a natural harmonic is one of the open string, the others are of the string as the note's fret shortens it
    const root: number = note.harmonic.type === "natural" ? note.key - note.fret : note.key;
    return root + harmonicSemitones(note.harmonic);
}

/**
 * How much higher than its string a harmonic sounds. The string is touched at a node, where a half, a third, ... of it ends:
 * the nearest one counts, as files give the place in whole frets or rounded, e.g. 2 or 2.4 for the node at 2.31.
 */
function harmonicSemitones(harmonic: GpHarmonic): number {
    let nearestDistance: number = 1;
    let nearestPart: number = 2; // an octave, if no node is near
    for (let parts: number = 2; parts <= 8; parts++) {
        for (let sounding: number = 1; sounding < parts; sounding++) {
            const nodeFret: number = 12 * Math.log2(parts / sounding);
            const distance: number = Math.abs(nodeFret - harmonic.fret);
            // a node of fewer parts comes first, e.g. the half before two quarters
            if (distance < nearestDistance - 0.0001) {
                nearestDistance = distance;
                nearestPart = parts;
            }
        }
    }
    return Math.round(12 * Math.log2(nearestPart));
}
