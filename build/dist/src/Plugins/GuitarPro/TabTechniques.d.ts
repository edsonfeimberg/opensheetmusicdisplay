import { GpBendPoint, GpHarmonic } from "./GpScore";
/** What a note of a tablature can have that MusicXML has no place for, or OSMD doesn't read from it. */
export interface TabTechniques {
    harmonic?: GpHarmonic;
    slideIn?: "below" | "above";
    slideOut?: "down" | "up";
    hasVibrato: boolean;
    isPalmMuted: boolean;
    isLetRing: boolean;
    /** The whammy bar. */
    whammy: GpBendPoint[];
}
/** A harmonic in a tablature: where the string is touched is in angle brackets, after the fret that is held, if one is. */
export declare function harmonicFret(fret: number, harmonic: GpHarmonic): string;
