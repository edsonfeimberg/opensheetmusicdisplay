import { Fraction } from "../../Common/DataObjects/Fraction";
import { TieTypes } from "../../Common/Enums/";
import { Instrument } from "../../MusicalScore/Instrument";
import { MusicPartManagerIterator } from "../../MusicalScore/MusicParts/MusicPartManagerIterator";
import { MusicSheet } from "../../MusicalScore/MusicSheet";
import { ArpeggioType } from "../../MusicalScore/VoiceData/Arpeggio";
import { Articulation } from "../../MusicalScore/VoiceData/Articulation";
import { MidiInstrument } from "../../MusicalScore/VoiceData/Instructions/ClefInstruction";
import { Note } from "../../MusicalScore/VoiceData/Note";
import { Staff } from "../../MusicalScore/VoiceData/Staff";
import { Tie } from "../../MusicalScore/VoiceData/Tie";
import { Voice } from "../../MusicalScore/VoiceData/Voice";
import { ArticulationEnum, VoiceEntry } from "../../MusicalScore/VoiceData/VoiceEntry";
import { Dynamics } from "./Dynamics";
import { PlaybackInstrument, PlaybackNote, PlaybackScore } from "./PlaybackScore";

const BEATS_PER_WHOLE_NOTE: number = 4;
const ACCENT: number = 1.2;
const ACCENTS: ArticulationEnum[] = [
    ArticulationEnum.accent, ArticulationEnum.strongaccent, ArticulationEnum.marcatoup, ArticulationEnum.marcatodown
];
const STACCATO_LENGTH: number = 0.5;
/** Of one grace note. Together, they take at most half of the note they come before. */
const GRACE_NOTE_BEATS: number = 0.125;
/** Between the notes of a rolled chord. */
const ROLL_BEATS: number = 0.06;
/** The snare, for a drum that doesn't say which one it is. */
const DEFAULT_DRUM: number = 38;

/** Reads what a player needs from a sheet: the notes as they sound, with repeats and jumps, dynamics, and the tempos. */
export function createPlaybackScore(sheet: MusicSheet): PlaybackScore {
    const instruments: PlaybackInstrument[] = sheet.Instruments.map((instrument: Instrument): PlaybackInstrument => {
        const isPercussion: boolean = instrument.MidiInstrumentId === MidiInstrument.Percussion;
        return {
            name: instrument.Name,
            program: isPercussion ? 0 : Math.max(0, instrument.MidiInstrumentId ?? 0),
            isPercussion,
            volume: instrument.Volume ?? 1
        };
    });
    const score: PlaybackScore = { instruments, notes: [], tempos: [], measures: [], length: 0 };

    const iterator: MusicPartManagerIterator = sheet.MusicPartManager.getIterator();
    iterator.SkipInvisibleNotes = false; // a hidden instrument can be heard
    const dynamics: Dynamics[] = sheet.Instruments.map((instrument: Instrument) => new Dynamics(sheet, instrument));
    /** The grace notes of each voice, waiting for their main note. */
    const graceNotes: Map<Voice, VoiceEntry[]> = new Map();
    let measureBeat: number = undefined;
    while (!iterator.EndReached) {
        const beat: number = beats(iterator.CurrentEnrolledTimestamp);
        const startOfMeasure: number = beat - beats(iterator.CurrentRelativeInMeasureTimestamp);
        if (measureBeat === undefined || Math.abs(startOfMeasure - measureBeat) > 0.0001) {
            measureBeat = startOfMeasure;
            const length: number = beats(iterator.CurrentMeasure.Duration);
            score.measures.push({ index: iterator.CurrentMeasureIndex, beat: startOfMeasure, length });
            score.length = startOfMeasure + length;
        }
        const bpm: number = iterator.CurrentBpm;
        if (bpm > 0 && bpm !== score.tempos[score.tempos.length - 1]?.bpm) {
            score.tempos.push({ beat: score.tempos.length === 0 ? 0 : beat, bpm });
        }
        for (const entry of iterator.CurrentVoiceEntries ?? []) {
            if (entry.IsGrace) {
                graceNotes.set(entry.ParentVoice, [...graceNotes.get(entry.ParentVoice) ?? [], entry]);
                continue;
            }
            if (repeatsAnotherStaff(entry.ParentSourceStaffEntry.ParentStaff)) {
                continue;
            }
            const instrument: number = sheet.Instruments.indexOf(entry.ParentVoice.Parent);
            const loudness: number = dynamics[instrument].loudnessAt(iterator.CurrentSourceTimestamp);
            addEntry(score.notes, entry, graceNotes.get(entry.ParentVoice) ?? [], beat, instrument, loudness);
            graceNotes.delete(entry.ParentVoice);
        }
        iterator.moveToNext();
    }
    if (score.tempos.length === 0) {
        score.tempos.push({ beat: 0, bpm: sheet.DefaultStartTempoInBpm || 120 });
    }
    score.notes.sort((a: PlaybackNote, b: PlaybackNote) => a.beat - b.beat);
    return score;
}

function beats(timestamp: Fraction): number {
    return timestamp.RealValue * BEATS_PER_WHOLE_NOTE;
}

/** A tablature under a staff with the same notes: they sound once. */
function repeatsAnotherStaff(staff: Staff): boolean {
    return staff.isTab && staff.ParentInstrument.Staves.some((other: Staff) => !other.isTab);
}

function hasArticulation(entry: VoiceEntry, types: ArticulationEnum[]): boolean {
    return entry.Articulations.some((articulation: Articulation) => types.includes(articulation.articulationEnum));
}

function addEntry(notes: PlaybackNote[], entry: VoiceEntry, graceNotes: VoiceEntry[], beat: number, instrument: number,
                  writtenLoudness: number): void {
    const sounding: Note[] = entry.Notes.filter(startsSounding);
    if (sounding.length === 0) {
        return;
    }
    const isAccented: boolean = hasArticulation(entry, ACCENTS);
    const loudness: number = Math.min(1, isAccented ? writtenLoudness * ACCENT : writtenLoudness);
    const shortest: number = Math.min(...sounding.map((note: Note) => beats(soundingLength(note))));
    const graceLength: number = Math.min(GRACE_NOTE_BEATS, shortest / 2 / Math.max(1, graceNotes.length));
    let start: number = beat;
    for (const grace of graceNotes) {
        for (const note of grace.Notes.filter(startsSounding)) {
            notes.push({ beat: start, length: graceLength, key: midiKey(note), loudness, instrument });
        }
        start += graceLength;
    }

    const rolled: Note[] = rollOrder(entry, sounding);
    const isStaccato: boolean = hasArticulation(entry, [ArticulationEnum.staccato, ArticulationEnum.staccatissimo]);
    rolled.forEach((note: Note, index: number) => {
        const delay: number = entry.Arpeggio ? Math.min(ROLL_BEATS * index, shortest / 2) : 0;
        const end: number = beat + beats(soundingLength(note));
        const noteStart: number = start + delay;
        const length: number = (end - noteStart) * (isStaccato ? STACCATO_LENGTH : 1);
        notes.push({ beat: noteStart, length, key: midiKey(note), loudness, instrument });
    });
}

/** From the lowest note, or from the highest one if the chord is rolled down. */
function rollOrder(entry: VoiceEntry, notes: Note[]): Note[] {
    if (!entry.Arpeggio) {
        return notes;
    }
    const isDown: boolean = [ArpeggioType.ROLL_DOWN, ArpeggioType.BRUSH_DOWN, ArpeggioType.RASQUEDO_DOWN].includes(entry.Arpeggio.type);
    return notes.slice().sort((a: Note, b: Note) => isDown ? b.halfTone - a.halfTone : a.halfTone - b.halfTone);
}

/** Not a rest, a cue note, or a note tied to the one before it. */
function startsSounding(note: Note): boolean {
    const tie: Tie = tieOf(note);
    return !note.isRest() && note.Pitch !== undefined && !note.IsCueNote && (!tie || tie.StartNote === note);
}

function soundingLength(note: Note): Fraction {
    return tieOf(note)?.Duration ?? note.Length;
}

/** A note can also have the "ties" hammer-ons and pull-offs are. */
function tieOf(note: Note): Tie {
    return note.NoteTies.find((tie: Tie) => tie.Type === TieTypes.SIMPLE);
}

function midiKey(note: Note): number {
    const instrument: Instrument = note.ParentStaffEntry.ParentStaff.ParentInstrument;
    if (instrument.MidiInstrumentId === MidiInstrument.Percussion) {
        const fixedKey: number = instrument.getSubInstrument(note.PlaybackInstrumentId)?.fixedKey;
        return fixedKey > 0 ? fixedKey - 1 : DEFAULT_DRUM; // counted from 1, as in MusicXML
    }
    return note.halfTone + 12 + (instrument.PlaybackTranspose ?? 0);
}
