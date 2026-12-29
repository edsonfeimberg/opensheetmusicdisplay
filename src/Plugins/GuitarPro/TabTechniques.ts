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
export function harmonicFret(fret: number, harmonic: GpHarmonic): string {
    // three decimals of a node are a detail of the file: 2.4 is how it is written
    const touched: (at: number) => string = (at: number) => `<${Math.round(at * 10) / 10}>`;
    return harmonic.type === "natural" ? touched(harmonic.fret) : `${fret} ${touched(fret + harmonic.fret)}`;
}
