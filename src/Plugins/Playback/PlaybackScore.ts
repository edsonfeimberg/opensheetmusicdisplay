/** The music of a sheet as a player needs it, in the order it sounds: repeats and jumps are followed. */
export interface PlaybackScore {
    instruments: PlaybackInstrument[];
    /** By their start. */
    notes: PlaybackNote[];
    /** By their start. The first one is at beat 0. */
    tempos: PlaybackTempo[];
    /** The measures as they are played, one after another: a repeated one is there each time. */
    measures: PlaybackMeasure[];
    /** In beats. A beat is a quarter note here, whatever the time signature. */
    length: number;
}

export interface PlaybackInstrument {
    name: string;
    /** The MIDI program, from 0. */
    program: number;
    isPercussion: boolean;
    /** From 0 to 1, as the file gives it. */
    volume: number;
}

export interface PlaybackNote {
    /** When it starts, in beats from the start of the music. */
    beat: number;
    /** In beats. */
    length: number;
    /** The MIDI key. For percussion, the one of the drum. */
    key: number;
    /** From 0 to 1. */
    loudness: number;
    /** The index in PlaybackScore.instruments. */
    instrument: number;
}

export interface PlaybackTempo {
    beat: number;
    /** Beats per minute. */
    bpm: number;
}

export interface PlaybackMeasure {
    /** The index in MusicSheet.SourceMeasures. */
    index: number;
    beat: number;
    length: number;
}
