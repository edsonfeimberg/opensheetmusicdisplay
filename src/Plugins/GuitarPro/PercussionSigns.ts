/** Where a drum is written on the staff, as in a treble clef, and with which head. */
export interface PercussionSign {
    step: string;
    octave: number;
    head: string;
}

const SIGNS: { [midiKey: number]: [string, number, string] } = {
    35: ["F", 4, "normal"], 36: ["F", 4, "normal"], // kick
    37: ["C", 5, "x"], 38: ["C", 5, "normal"], 39: ["C", 5, "x"], 40: ["C", 5, "normal"], // snare, side stick, clap
    41: ["G", 4, "normal"], 43: ["G", 4, "normal"], 45: ["A", 4, "normal"], 47: ["B", 4, "normal"], // toms, low to high
    48: ["D", 5, "normal"], 50: ["E", 5, "normal"],
    42: ["G", 5, "x"], 44: ["D", 4, "x"], 46: ["G", 5, "circle-x"], // hi-hat: closed, pedal, open
    49: ["A", 5, "x"], 57: ["B", 5, "x"], 52: ["C", 6, "x"], 55: ["B", 5, "x"], // crashes, china, splash
    51: ["F", 5, "x"], 53: ["F", 5, "diamond"], 59: ["F", 5, "x"], // ride and its bell
    54: ["B", 4, "x"], 56: ["E", 5, "triangle"] // tambourine, cowbell
};

/** The sign of a drum of General MIDI. One without a common sign is a cross on the line of the snare. */
export function percussionSign(midiKey: number): PercussionSign {
    const [step, octave, head]: [string, number, string] = SIGNS[midiKey] ?? ["C", 5, "x"];
    return { step, octave, head };
}
