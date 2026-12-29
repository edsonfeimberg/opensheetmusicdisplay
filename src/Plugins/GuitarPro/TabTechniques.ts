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
