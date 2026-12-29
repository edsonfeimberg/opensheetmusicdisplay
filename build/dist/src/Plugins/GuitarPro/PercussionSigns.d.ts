/** Where a drum is written on the staff, as in a treble clef, and with which head. */
export interface PercussionSign {
    step: string;
    octave: number;
    head: string;
}
/** The sign of a drum of General MIDI. One without a common sign is a cross on the line of the snare. */
export declare function percussionSign(midiKey: number): PercussionSign;
