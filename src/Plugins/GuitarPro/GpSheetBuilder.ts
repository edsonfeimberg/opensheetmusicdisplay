import { Fraction } from "../../Common/DataObjects/Fraction";
import { AccidentalEnum, NoteEnum, Pitch } from "../../Common/DataObjects/Pitch";
import { TieTypes } from "../../Common/Enums/";
import { FontStyles } from "../../Common/Enums/FontStyles";
import { EngravingRules } from "../../MusicalScore/Graphical/EngravingRules";
import { SystemLinesEnum } from "../../MusicalScore/Graphical/SystemLinesEnum";
import { Instrument } from "../../MusicalScore/Instrument";
import { IAfterSheetReadingModule } from "../../MusicalScore/Interfaces/IAfterSheetReadingModule";
import { MusicSheet } from "../../MusicalScore/MusicSheet";
import { MusicSymbolModuleFactory } from "../../MusicalScore/ScoreIO/MusicSymbolModuleFactory";
import { RepetitionInstructionReader } from "../../MusicalScore/ScoreIO/MusicSymbolModules/RepetitionInstructionReader";
import { SubInstrument } from "../../MusicalScore/SubInstrument";
import { Arpeggio, ArpeggioType } from "../../MusicalScore/VoiceData/Arpeggio";
import { Articulation } from "../../MusicalScore/VoiceData/Articulation";
import { Beam } from "../../MusicalScore/VoiceData/Beam";
import { ChordSymbolContainer } from "../../MusicalScore/VoiceData/ChordSymbolContainer";
import { PlacementEnum } from "../../MusicalScore/VoiceData/Expressions/AbstractExpression";
import { Dashes } from "../../MusicalScore/VoiceData/Expressions/ContinuousExpressions/Dashes";
import { Slur } from "../../MusicalScore/VoiceData/Expressions/ContinuousExpressions/Slur";
import { InstantaneousDynamicExpression } from "../../MusicalScore/VoiceData/Expressions/InstantaneousDynamicExpression";
import { InstantaneousTempoExpression } from "../../MusicalScore/VoiceData/Expressions/InstantaneousTempoExpression";
import { MultiExpression } from "../../MusicalScore/VoiceData/Expressions/MultiExpression";
import { MultiTempoExpression } from "../../MusicalScore/VoiceData/Expressions/MultiTempoExpression";
import { RehearsalExpression } from "../../MusicalScore/VoiceData/Expressions/RehearsalExpression";
import { UnknownExpression } from "../../MusicalScore/VoiceData/Expressions/UnknownExpression";
import { Glissando } from "../../MusicalScore/VoiceData/Glissando";
import { ClefEnum, ClefInstruction, MidiInstrument } from "../../MusicalScore/VoiceData/Instructions/ClefInstruction";
import { KeyEnum, KeyInstruction } from "../../MusicalScore/VoiceData/Instructions/KeyInstruction";
import { AlignmentType, RepetitionInstruction, RepetitionInstructionEnum } from "../../MusicalScore/VoiceData/Instructions/RepetitionInstruction";
import { RhythmInstruction, RhythmSymbolEnum } from "../../MusicalScore/VoiceData/Instructions/RhythmInstruction";
import { LinkedVoice } from "../../MusicalScore/VoiceData/LinkedVoice";
import { LyricsEntry } from "../../MusicalScore/VoiceData/Lyrics/LyricsEntry";
import { LyricWord } from "../../MusicalScore/VoiceData/Lyrics/LyricsWord";
import { Note } from "../../MusicalScore/VoiceData/Note";
import { Notehead } from "../../MusicalScore/VoiceData/Notehead";
import { NoteType, NoteTypeHandler } from "../../MusicalScore/VoiceData/NoteType";
import { OrnamentContainer, OrnamentEnum } from "../../MusicalScore/VoiceData/OrnamentContainer";
import { SourceMeasure } from "../../MusicalScore/VoiceData/SourceMeasure";
import { SourceStaffEntry } from "../../MusicalScore/VoiceData/SourceStaffEntry";
import { Staff } from "../../MusicalScore/VoiceData/Staff";
import { TabBendSegment, TabNote } from "../../MusicalScore/VoiceData/TabNote";
import { Tie } from "../../MusicalScore/VoiceData/Tie";
import { Tuplet } from "../../MusicalScore/VoiceData/Tuplet";
import { Voice } from "../../MusicalScore/VoiceData/Voice";
import { ArticulationEnum, VoiceEntry } from "../../MusicalScore/VoiceData/VoiceEntry";
import { giveLyricsToBeats } from "./GpLyrics";
import {
    GpBar, GpBeat, GpBendPoint, GpClef, GpDirection, GpMasterBar, GpNote, GpScore, GpStaff, GpTrack, soundingKey
} from "./GpScore";
import { PercussionSign, percussionSign } from "./PercussionSigns";

/** The voices of a staff are numbered from here on, like in MusicXML files. */
const VOICES_PER_STAFF: number = 4;
const STEPS: { [name: string]: NoteEnum } = {
    "C": NoteEnum.C, "D": NoteEnum.D, "E": NoteEnum.E, "F": NoteEnum.F, "G": NoteEnum.G, "A": NoteEnum.A, "B": NoteEnum.B
};
const STEPS_BY_SHARPS: NoteEnum[] = [NoteEnum.F, NoteEnum.C, NoteEnum.G, NoteEnum.D, NoteEnum.A, NoteEnum.E, NoteEnum.B];
const DIRECTION_TYPES: { [direction in GpDirection]?: RepetitionInstructionEnum } = {
    "Coda": RepetitionInstructionEnum.Coda,
    "Segno": RepetitionInstructionEnum.Segno,
    "Fine": RepetitionInstructionEnum.Fine,
    "DaCapo": RepetitionInstructionEnum.DaCapo,
    "DaCapoAlCoda": RepetitionInstructionEnum.DaCapoAlCoda,
    "DaCapoAlFine": RepetitionInstructionEnum.DaCapoAlFine,
    "DaSegno": RepetitionInstructionEnum.DalSegno,
    "DaSegnoAlCoda": RepetitionInstructionEnum.DalSegnoAlCoda,
    "DaSegnoAlFine": RepetitionInstructionEnum.DalSegnoAlFine,
    "DaCoda": RepetitionInstructionEnum.ToCoda
};

/** A staff of the sheet: a staff of the file is up to two, one with notes and one with fret numbers. */
interface StaffPart {
    gpStaff: GpStaff;
    staff: Staff;
    isTab: boolean;
    /** Its index in the whole sheet. */
    index: number;
    clef?: ClefInstruction;
    voices: VoicePart[];
    dynamic?: string;
}

/** What a voice carries from one bar to the next. */
interface VoicePart {
    voice: Voice;
    /** The last note of each string, or of each key for notes on no string: what ties, hammer-ons and slides go on from. */
    lastNotes: Map<string, BuiltNote>;
    /** The open "P.M." and "let ring" lines. */
    lines: Map<string, Dashes>;
    openWords: Map<number, LyricWord>;
    /** How many beats were added. */
    beatCount: number;
}

interface BuiltNote {
    gpNote: GpNote;
    note: Note;
    /** The number of its beat in the voice. */
    beatNumber: number;
}

/** A beat of the file at its place in the bar. */
interface PlacedBeat {
    beat: GpBeat;
    start: Fraction;
    length: Fraction;
    typeLength: Fraction;
    entry?: VoiceEntry;
}

/** Makes the MusicSheet from what was read from a Guitar Pro file, without MusicXML in between. */
export class GpSheetBuilder {
    constructor(score: GpScore, rules: EngravingRules, afterSheetReadingModules: IAfterSheetReadingModule[] = []) {
        this.score = score;
        this.rules = rules;
        this.modules = afterSheetReadingModules;
    }

    private readonly score: GpScore;
    private readonly rules: EngravingRules;
    private readonly modules: IAfterSheetReadingModule[];
    private sheet: MusicSheet;
    private parts: StaffPart[] = [];
    private measure: SourceMeasure;
    private masterBar: GpMasterBar;

    public build(path: string): MusicSheet {
        this.sheet = new MusicSheet();
        this.sheet.Path = path;
        this.sheet.Rules = this.rules;
        this.setTexts(path);
        this.score.tracks.forEach((track: GpTrack, index: number) => this.addInstrument(track, index));
        for (const track of this.score.tracks) {
            giveLyricsToBeats(track);
        }

        const start: Fraction = new Fraction(0, 1);
        this.score.masterBars.forEach((masterBar: GpMasterBar, index: number) => {
            this.addMeasure(masterBar, index, start.clone());
            start.Add(this.measure.Duration);
        });
        this.addRepetitions();

        this.sheet.checkForInstrumentWithNoVoice();
        this.sheet.fillStaffList();
        for (const module of this.modules) {
            module.calculate(this.sheet);
        }
        this.sheet.userStartTempoInBPM = this.sheet.userStartTempoInBPM || this.sheet.DefaultStartTempoInBpm;
        this.sheet.MusicPartManager.init();
        return this.sheet;
    }

    private setTexts(path: string): void {
        const { title, subtitle, artist, words, music, copyright }: GpScore = this.score;
        this.sheet.TitleString = title || path;
        const second: string = [subtitle, artist].filter((part: string) => part).join(" – ");
        if (second) {
            this.sheet.SubtitleString = second;
        }
        if (music) {
            this.sheet.ComposerString = music;
        }
        if (words && words !== music) {
            this.sheet.LyricistString = words;
        }
        if (copyright) {
            this.sheet.CopyrightString = copyright;
        }
    }

    private addInstrument(track: GpTrack, index: number): void {
        const instrument: Instrument = new Instrument(index + 1, `P${index + 1}`, this.sheet, undefined);
        instrument.Name = track.name || `Track ${index + 1}`;
        instrument.PartAbbreviation = track.shortName;
        const layouts: { gpStaff: GpStaff, isTab: boolean }[] = [];
        for (const gpStaff of track.staves) {
            if (gpStaff.showsNotation) {
                layouts.push({ gpStaff, isTab: false });
            }
            if (gpStaff.showsTablature && gpStaff.tuning.length > 0) {
                layouts.push({ gpStaff, isTab: true });
            }
        }
        instrument.createStaves(layouts.length);
        layouts.forEach(({ gpStaff, isTab }: { gpStaff: GpStaff, isTab: boolean }, i: number) => {
            const staff: Staff = instrument.Staves[i];
            if (isTab) {
                staff.isTab = true;
                staff.StafflineCount = gpStaff.tuning.length;
                staff.StringTuning = gpStaff.tuning.slice().reverse().map((key: number) => key + gpStaff.capo - 12);
            }
            this.parts.push({ gpStaff, staff, isTab, index: this.parts.length, voices: [] });
        });

        if (track.isPercussion) {
            this.addDrums(instrument, track);
        } else {
            const sound: SubInstrument = new SubInstrument(instrument);
            sound.idString = `${instrument.IdString}-I1`;
            sound.midiInstrumentID = track.program as MidiInstrument;
            sound.volume = track.volume;
            instrument.SubInstruments.push(sound);
            const transposition: number = track.staves[0]?.transposition ?? 0;
            // an octave is in the clef, see createClef()
            instrument.PlaybackTranspose = transposition === -12 ? 0 : transposition;
        }
        this.sheet.Instruments.push(instrument);
        this.sheet.InstrumentalGroups.push(instrument);
    }

    /** Each drum is a sound of its own, which the notes refer to. */
    private addDrums(instrument: Instrument, track: GpTrack): void {
        const keys: Set<number> = new Set();
        for (const staff of track.staves) {
            for (const bar of staff.bars) {
                bar.voices.forEach((beats: GpBeat[]) => beats.forEach((beat: GpBeat) => beat.notes.forEach((note: GpNote) => keys.add(note.key))));
            }
        }
        for (const key of keys.size > 0 ? Array.from(keys) : [38]) {
            const drum: SubInstrument = new SubInstrument(instrument);
            drum.idString = drumId(instrument, key);
            drum.midiInstrumentID = MidiInstrument.Percussion;
            drum.fixedKey = key + 1; // counted from 1, like MusicXML's midi-unpitched
            drum.volume = track.volume;
            instrument.SubInstruments.push(drum);
        }
    }

    private addMeasure(masterBar: GpMasterBar, index: number, start: Fraction): void {
        const previous: GpMasterBar = this.score.masterBars[index - 1];
        const measure: SourceMeasure = new SourceMeasure(this.parts.length, this.rules);
        this.measure = measure;
        this.masterBar = masterBar;
        const rhythm: Fraction = new Fraction(masterBar.numerator, masterBar.denominator, 0, false);
        measure.AbsoluteTimestamp = start;
        measure.Duration = rhythm.clone();
        measure.ActiveTimeSignature = rhythm.clone();
        measure.MeasureNumber = index + 1;
        measure.MeasureNumberXML = index + 1;
        this.sheet.addMeasure(measure);

        const isNewRhythm: boolean = masterBar.numerator !== previous?.numerator || masterBar.denominator !== previous?.denominator;
        const isNewKey: boolean = masterBar.key !== previous?.key;
        for (const part of this.parts) {
            const bar: GpBar = part.gpStaff.bars[index];
            this.setClef(part, bar, index);
            if (isNewKey) {
                const mode: KeyEnum = masterBar.isMinor ? KeyEnum.minor : KeyEnum.major;
                firstInstructions(measure, part.index).Instructions.push(new KeyInstruction(undefined, this.writtenKey(part), mode));
            }
            if (isNewRhythm) {
                firstInstructions(measure, part.index).Instructions.push(new RhythmInstruction(rhythm.clone(), RhythmSymbolEnum.NONE));
            }
            this.addVoices(part, bar);
        }

        if (masterBar.marker) {
            measure.rehearsalExpression = new RehearsalExpression(masterBar.marker, PlacementEnum.Above);
        }
        this.addTempos();
        if (index === this.score.masterBars.length - 1) {
            measure.endingBarStyleEnum = SystemLinesEnum.ThinBold;
        } else if (masterBar.hasDoubleBar) {
            measure.endingBarStyleEnum = SystemLinesEnum.DoubleThin;
        }
    }

    /** The key signature of a staff: a transposing instrument, e.g. a clarinet, has one of its own. */
    private writtenKey(part: StaffPart): number {
        if (this.isPercussion(part)) {
            return 0;
        }
        // each semitone up is seven fifths up, or five down
        const fifths: number = this.masterBar.key + ((-part.gpStaff.transposition * 7) % 12);
        return Math.abs(fifths) > 6 && part.gpStaff.transposition % 12 !== 0 ? fifths - 12 * Math.sign(fifths) : fifths;
    }

    private isPercussion(part: StaffPart): boolean {
        return this.score.tracks.some((track: GpTrack) => track.isPercussion && track.staves.includes(part.gpStaff));
    }

    private setClef(part: StaffPart, bar: GpBar, measureIndex: number): void {
        const clef: ClefInstruction = this.createClef(part, bar?.clef);
        const isSame: boolean = part.clef && clef.ClefType === part.clef.ClefType && clef.Line === part.clef.Line &&
            clef.OctaveOffset === part.clef.OctaveOffset;
        if (isSame) {
            return;
        }
        part.clef = clef;
        if (measureIndex === 0) {
            firstInstructions(this.measure, part.index).Instructions.unshift(clef);
            return;
        }
        // a clef that changes is drawn at the end of the measure before
        const end: SourceStaffEntry = new SourceStaffEntry(undefined, undefined);
        clef.Parent = end;
        end.Instructions.push(clef);
        this.sheet.SourceMeasures[measureIndex - 1].LastInstructionsStaffEntries[part.index] = end;
    }

    private createClef(part: StaffPart, clef: GpClef): ClefInstruction {
        if (part.isTab) {
            return new ClefInstruction(ClefEnum.TAB, 0, 5);
        }
        if (this.isPercussion(part)) {
            return new ClefInstruction(ClefEnum.percussion, 0, 2);
        }
        const { tuning, transposition }: GpStaff = part.gpStaff;
        // Guitar Pro up to version 5 doesn't say: a bass is what has no string higher than C3
        const isBass: boolean = tuning.length > 0 && tuning[0] <= 48;
        const { sign, line, octaves }: GpClef = clef ?? { sign: isBass ? "F" : "G", line: isBass ? 4 : 2, octaves: 0 };
        if (sign === "percussion") {
            return new ClefInstruction(ClefEnum.G, 0, 2);
        }
        return new ClefInstruction(ClefEnum[sign], transposition === -12 ? -1 : octaves, line);
    }

    private addVoices(part: StaffPart, bar: GpBar): void {
        const voices: GpBeat[][] = bar?.voices ?? [];
        voices.forEach((beats: GpBeat[], voiceIndex: number) => {
            const hasContent: boolean = beats.some((beat: GpBeat) => !beat.isEmpty && (voiceIndex === 0 || beat.notes.length > 0));
            if (hasContent) {
                this.addBeats(part, voiceIndex, beats);
            }
        });
        const isEmpty: boolean = !voices[0]?.some((beat: GpBeat) => !beat.isEmpty);
        if (isEmpty) {
            this.addBarRest(part);
        }
    }

    private getVoice(part: StaffPart, voiceIndex: number): VoicePart {
        if (!part.voices[voiceIndex]) {
            const instrument: Instrument = part.staff.ParentInstrument;
            const id: number = (part.staff.Id - 1) * VOICES_PER_STAFF + voiceIndex + 1;
            const mainVoice: Voice = part.voices.find((other: VoicePart) => other !== undefined)?.voice;
            const voice: Voice = mainVoice ? new LinkedVoice(instrument, id, mainVoice) : new Voice(instrument, id);
            // a tablature repeats the notes of the staff above it: they sound once
            voice.Audible = !(part.isTab && part.gpStaff.showsNotation);
            instrument.Voices.push(voice);
            part.staff.Voices.push(voice);
            part.voices[voiceIndex] = { voice, lastNotes: new Map(), lines: new Map(), openWords: new Map(), beatCount: 0 };
        }
        return part.voices[voiceIndex];
    }

    private addBarRest(part: StaffPart): void {
        const entry: VoiceEntry = this.addVoiceEntry(part, this.getVoice(part, 0), new Fraction(0, 1), false);
        const rest: Note = new Note(entry, entry.ParentSourceStaffEntry, this.measure.Duration.clone(), undefined, this.measure, true);
        rest.NoteTypeXml = NoteType.UNDEFINED;
        rest.PrintObject = !part.isTab;
        entry.Notes.push(rest);
    }

    private addVoiceEntry(part: StaffPart, voicePart: VoicePart, start: Fraction, isGrace: boolean): VoiceEntry {
        const staffEntry: SourceStaffEntry = this.measure.findOrCreateStaffEntry(start, part.index, part.staff).staffEntry;
        const entry: VoiceEntry = new VoiceEntry(start.clone(), voicePart.voice, staffEntry, isGrace);
        if (!isGrace) {
            voicePart.voice.VoiceEntries.push(entry);
        }
        return entry;
    }

    private addBeats(part: StaffPart, voiceIndex: number, beats: GpBeat[]): void {
        const voicePart: VoicePart = this.getVoice(part, voiceIndex);
        const placed: PlacedBeat[] = this.placeBeats(beats);
        for (const place of placed) {
            const { beat }: PlacedBeat = place;
            place.entry = this.addVoiceEntry(part, voicePart, place.start, beat.isGrace);
            voicePart.beatCount++;
            if (beat.notes.length === 0) {
                this.addRest(part, place, voiceIndex);
            } else {
                this.addNotes(part, voicePart, place);
            }
            this.addTexts(part, voicePart, place);
        }
        if (!part.isTab) {
            this.addBeams(placed);
            this.addTuplets(placed);
        }
    }

    private placeBeats(beats: GpBeat[]): PlacedBeat[] {
        const placed: PlacedBeat[] = [];
        const position: Fraction = new Fraction(0, 1);
        for (const beat of beats) {
            if (beat.isEmpty) {
                continue;
            }
            // each dot adds half of what the one before added
            const dotUnits: number = Math.pow(2, beat.dots);
            const typeLength: Fraction = new Fraction(2 * dotUnits - 1, beat.value * dotUnits);
            const length: Fraction = beat.tuplet
                ? new Fraction((2 * dotUnits - 1) * beat.tuplet.normal, beat.value * dotUnits * beat.tuplet.actual)
                : typeLength.clone();
            placed.push({ beat, start: position.clone(), length, typeLength });
            if (!beat.isGrace) {
                position.Add(length);
            }
        }
        return placed;
    }

    private setCommonValues(note: Note, { beat, typeLength }: PlacedBeat): void {
        note.TypeLength = typeLength.clone();
        note.NoteTypeXml = NoteTypeHandler.StringToNoteType(noteTypeName(beat.value));
        note.DotsXml = beat.dots;
        note.NormalNotes = beat.tuplet?.normal ?? 2;
    }

    private addRest(part: StaffPart, place: PlacedBeat, voiceIndex: number): void {
        const entry: VoiceEntry = place.entry;
        const rest: Note = new Note(entry, entry.ParentSourceStaffEntry, place.length.clone(), undefined, this.measure, true);
        this.setCommonValues(rest, place);
        rest.PrintObject = !part.isTab;
        entry.Notes.push(rest);
    }

    private addNotes(part: StaffPart, voicePart: VoicePart, place: PlacedBeat): void {
        const { beat, entry }: PlacedBeat = place;
        const gpNotes: GpNote[] = beat.notes.slice().sort((a: GpNote, b: GpNote) => a.key - b.key);
        const previous: Map<string, BuiltNote> = new Map(voicePart.lastNotes);
        for (const gpNote of gpNotes) {
            if (part.isTab && gpNote.string === 0) {
                continue;
            }
            const note: Note = this.createNote(part, place, gpNote);
            this.setCommonValues(note, place);
            note.IsGraceNote = beat.isGrace;
            entry.Notes.push(note);
            if (beat.tremoloPicking) {
                note.TremoloInfo = { tremoloStrokes: Math.log2(beat.tremoloPicking) - 2, tremoloUnmeasured: false };
            }
            const stringName: string = stringOrKey(gpNote);
            const built: BuiltNote = { gpNote, note, beatNumber: voicePart.beatCount };
            const before: BuiltNote = previous.get(stringName);
            if (before) {
                this.connect(part, before, built);
            }
            voicePart.lastNotes.set(stringName, built);
        }
        if (entry.Notes.length === 0) { // notes on no string, in a tablature
            this.addRest(part, place, 0);
            return;
        }
        if (part.isTab) {
            return;
        }
        this.addArticulations(place, gpNotes);
        if (beat.brush) {
            // the hand moves down over the strings from the lowest note up
            const type: ArpeggioType = beat.isArpeggio
                ? (beat.brush === "down" ? ArpeggioType.ROLL_UP : ArpeggioType.ROLL_DOWN)
                : (beat.brush === "down" ? ArpeggioType.BRUSH_UP : ArpeggioType.BRUSH_DOWN);
            entry.Arpeggio = new Arpeggio(entry, type);
            entry.Notes.forEach((note: Note) => entry.Arpeggio.addNote(note));
        }
    }

    private createNote(part: StaffPart, place: PlacedBeat, gpNote: GpNote): Note {
        const { entry, length }: PlacedBeat = place;
        const staffEntry: SourceStaffEntry = entry.ParentSourceStaffEntry;
        if (this.isPercussion(part)) {
            return this.createDrumNote(part, place, gpNote);
        }
        const key: number = soundingKey(gpNote);
        const { transposition }: GpStaff = part.gpStaff;
        const writtenKey: number = transposition === -12 ? key : key - transposition;
        const pitch: Pitch = this.createPitch(writtenKey, gpNote, this.writtenKey(part));
        if (part.isTab) {
            return this.createTabNote(place, gpNote, pitch);
        }
        const note: Note = new Note(entry, staffEntry, length.clone(), pitch, this.measure);
        if (gpNote.isDead) {
            note.Notehead = new Notehead(note, "x");
        } else if (gpNote.harmonic) {
            note.Notehead = new Notehead(note, "diamond");
        }
        return note;
    }

    private createTabNote({ beat, entry, start, length }: PlacedBeat, gpNote: GpNote, pitch: Pitch): TabNote {
        const note: TabNote = new TabNote(entry, entry.ParentSourceStaffEntry, length.clone(), pitch, this.measure,
                                          gpNote.string, gpNote.fret, bendSegments(gpNote.bend));
        if (gpNote.isDead) {
            note.Notehead = new Notehead(note, "x");
        }
        if (gpNote.isTieEnd) {
            // still sounding: shown again only where the reader may have lost it, at the start of a bar
            note.FretVisible = start.RealValue === 0;
            note.FretParentheses = true;
        } else {
            note.FretParentheses = gpNote.isGhost;
        }
        note.Techniques = {
            harmonic: gpNote.harmonic, slideIn: gpNote.slideIn, slideOut: gpNote.slideOut, hasVibrato: gpNote.hasVibrato,
            isPalmMuted: gpNote.isPalmMuted, isLetRing: gpNote.isLetRing, whammy: beat.whammy
        };
        return note;
    }

    private createDrumNote(part: StaffPart, { entry, length }: PlacedBeat, gpNote: GpNote): Note {
        const sign: PercussionSign = percussionSign(gpNote.key);
        const step: NoteEnum = STEPS[sign.step];
        const pitch: Pitch = new Pitch(step, sign.octave - Pitch.OctaveXmlDifference, AccidentalEnum.NONE);
        const note: Note = new Note(entry, entry.ParentSourceStaffEntry, length.clone(), pitch, this.measure);
        // as VoiceGenerator does with a <display-step> on five lines
        const [displayStep, octaveShift]: [NoteEnum, number] =
            Pitch.lineShiftFromNoteEnum(step, this.rules.PercussionXMLDisplayStepNoteValueShift);
        note.displayStepUnpitched = displayStep;
        note.displayOctaveUnpitched = sign.octave - 3 + octaveShift;
        note.PlaybackInstrumentId = drumId(part.staff.ParentInstrument, gpNote.key);
        if (sign.head !== "normal") {
            note.Notehead = new Notehead(note, sign.head);
        }
        return note;
    }

    /** Writes a note as the file does, if it says, otherwise as the key signature suggests. */
    private createPitch(midiKey: number, gpNote: GpNote, key: number): Pitch {
        const pitchClass: number = ((midiKey % 12) + 12) % 12;
        let step: NoteEnum = undefined;
        let alter: number = 0;
        const { spelling }: GpNote = gpNote;
        if (spelling && ((STEPS[spelling.step] + spelling.alter) % 12 + 12) % 12 === pitchClass) {
            step = STEPS[spelling.step];
            alter = spelling.alter;
        } else {
            [step, alter] = spell(pitchClass, key);
        }
        const octave: number = Math.floor((midiKey - alter) / 12) - 1;
        return new Pitch(step, octave - Pitch.OctaveXmlDifference, Pitch.AccidentalFromHalfTones(alter));
    }

    /**
     * Connects a note with the one before it on its string: with a tie, or, if it is in the very next beat, with the hammer-on,
     * pull-off or slide that one starts.
     */
    private connect(part: StaffPart, from: BuiltNote, to: BuiltNote): void {
        if (to.gpNote.isTieEnd) {
            if (!part.isTab) { // a tablature shows it by the parentheses
                const tie: Tie = from.gpNote.isTieEnd && from.note.NoteTie ? from.note.NoteTie : new Tie(from.note, TieTypes.SIMPLE);
                tie.AddNote(to.note);
            }
            return;
        }
        if (to.beatNumber !== from.beatNumber + 1) {
            return;
        }
        if (from.gpNote.isHammerOrigin) {
            if (part.isTab) {
                new Tie(from.note, to.gpNote.fret < from.gpNote.fret ? TieTypes.PULLOFF : TieTypes.HAMMERON).AddNote(to.note);
            } else {
                this.addSlur(from.note, to.note);
            }
        }
        if (from.gpNote.slide && !from.note.IsGraceNote) {
            const slide: Glissando = new Glissando(from.note);
            slide.LineType = "solid";
            slide.AddNote(to.note);
            slide.EndNote = to.note;
            to.note.NoteGlissando = slide;
        }
        if (from.gpNote.slide === "legato" && !part.isTab) {
            this.addSlur(from.note, to.note);
        }
    }

    private addSlur(from: Note, to: Note): void {
        if (from.IsGraceNote) {
            from.ParentVoiceEntry.GraceSlur = true; // drawn with the grace notes
            return;
        }
        const slur: Slur = new Slur();
        slur.StartNote = from;
        slur.EndNote = to;
        slur.PlacementXml = PlacementEnum.NotYetDefined;
        from.NoteSlurs.push(slur);
        to.NoteSlurs.push(slur);
    }

    private addArticulations({ beat, entry, start }: PlacedBeat, notes: GpNote[]): void {
        const articulations: Articulation[] = entry.Articulations;
        if (notes.some((note: GpNote) => note.isStaccato)) {
            articulations.push(new Articulation(ArticulationEnum.staccato, undefined));
        }
        if (notes.some((note: GpNote) => note.accent === "heavy")) {
            articulations.push(new Articulation(ArticulationEnum.marcatoup, PlacementEnum.Above));
        } else if (notes.some((note: GpNote) => note.accent === "normal")) {
            articulations.push(new Articulation(ArticulationEnum.accent, undefined));
        } else if (notes.some((note: GpNote) => note.accent === "tenuto")) {
            articulations.push(new Articulation(ArticulationEnum.tenuto, undefined));
        }
        if (beat.pickStroke) {
            const type: ArticulationEnum = beat.pickStroke === "up" ? ArticulationEnum.upbow : ArticulationEnum.downbow;
            articulations.push(new Articulation(type, PlacementEnum.Above));
        }
        if (this.masterBar.fermatas.some((position: number) => Math.abs(position - start.RealValue) < 0.0001)) {
            articulations.push(new Articulation(ArticulationEnum.fermata, PlacementEnum.Above));
        }
        if (notes.some((note: GpNote) => note.hasTrill)) {
            entry.OrnamentContainer = new OrnamentContainer(OrnamentEnum.Trill);
        }
    }

    /** Beams join the short notes of a beat, or of a group the file gives. */
    private addBeams(placed: PlacedBeat[]): void {
        const groupEnds: number[] = this.beamGroupEnds();
        const groupOf: (place: PlacedBeat) => number = (place: PlacedBeat) =>
            groupEnds.findIndex((end: number) => place.start.RealValue < end - 0.0001);
        let run: PlacedBeat[] = [];
        const finishRun: () => void = () => {
            if (run.length > 1) {
                const beam: Beam = new Beam();
                run.forEach((place: PlacedBeat) => beam.addNoteToBeam(place.entry.Notes[0]));
            }
            run = [];
        };
        for (const grace of [true, false]) { // grace notes stand between the others without breaking their beam
            for (const place of placed) {
                const { beat }: PlacedBeat = place;
                if (beat.isGrace !== grace) {
                    if (grace) {
                        finishRun();
                    }
                    continue;
                }
                const canBeBeamed: boolean = beat.value >= 8 && beat.notes.length > 0;
                if (!canBeBeamed || run.length > 0 && groupOf(run[0]) !== groupOf(place)) {
                    finishRun();
                }
                if (canBeBeamed) {
                    run.push(place);
                }
            }
            finishRun();
        }
    }

    private beamGroupEnds(): number[] {
        const { numerator, denominator, beamGroups }: GpMasterBar = this.masterBar;
        const isCompound: boolean = denominator >= 8 && numerator % 3 === 0;
        const eighths: number[] = beamGroups?.length > 0 ? beamGroups : [isCompound ? 3 * 8 / denominator : 2];
        const ends: number[] = [];
        let end: number = 0;
        for (let i: number = 0; end < numerator / denominator + 0.0001; i++) {
            end += eighths[i % eighths.length] / 8;
            ends.push(end);
        }
        return ends;
    }

    private addTuplets(placed: PlacedBeat[]): void {
        let group: PlacedBeat[] = [];
        const beatLength: number = 1 / this.masterBar.denominator;
        const finishGroup: () => void = () => {
            if (group.length > 0) {
                const tuplet: Tuplet = new Tuplet(group[0].beat.tuplet.actual);
                tuplet.tupletLabelNumberPlacement = PlacementEnum.Above;
                tuplet.Ratioed = this.rules.TupletsRatioed;
                for (const { entry, typeLength } of group) {
                    tuplet.Notes.push(entry.Notes.slice());
                    tuplet.Fractions.push(typeLength.clone());
                    for (const note of entry.Notes) {
                        note.NoteTuplet = tuplet;
                        note.NoteTuplets.push(tuplet);
                    }
                }
            }
            group = [];
        };
        for (const place of placed) {
            const { beat }: PlacedBeat = place;
            if (beat.isGrace) {
                continue;
            }
            const last: GpBeat = group[group.length - 1]?.beat;
            if (last && (last.tuplet.actual !== beat.tuplet?.actual || last.tuplet.normal !== beat.tuplet?.normal)) {
                finishGroup();
            }
            if (!beat.tuplet) {
                continue;
            }
            group.push(place);
            // Complete once it has the time of its number of notes, of the shortest or of the longest of them: with the
            //   shortest only where a beat ends, as an eighth, a 16th and a 16th can go on with another eighth
            const lengths: number[] = group.map((other: PlacedBeat) => other.typeLength.RealValue);
            const total: number = lengths.reduce((sum: number, length: number) => sum + length, 0) + 0.0001;
            const end: number = (place.start.RealValue + place.length.RealValue) / beatLength;
            const endsBeat: boolean = Math.abs(end - Math.round(end)) < 0.0001;
            if (total >= beat.tuplet.actual * Math.max(...lengths) || endsBeat && total >= beat.tuplet.actual * Math.min(...lengths)) {
                finishGroup();
            }
        }
        finishGroup();
    }

    private addTexts(part: StaffPart, voicePart: VoicePart, place: PlacedBeat): void {
        const { beat, entry, start }: PlacedBeat = place;
        const showsTexts: boolean = !part.isTab || !part.gpStaff.showsNotation;
        if (showsTexts) {
            if (beat.text) {
                this.expressionsAt(part, start).addExpression(this.createText(part, beat.text), "");
            }
            if (beat.chord) {
                const chord: ChordSymbolContainer = new ChordSymbolContainer(undefined, undefined, undefined, [], this.rules);
                chord.NumeralText = beat.chord;
                entry.ParentSourceStaffEntry.ChordContainers.push(chord);
                part.staff.ParentInstrument.HasChordSymbols = true;
            }
            if (beat.notes.length > 0 && beat.dynamic && beat.dynamic !== part.dynamic && !beat.isGrace) {
                part.dynamic = beat.dynamic;
                const dynamic: InstantaneousDynamicExpression =
                    new InstantaneousDynamicExpression(beat.dynamic, 0, PlacementEnum.Below, part.staff.Id, this.measure);
                dynamic.InMeasureTimestamp = start.clone();
                this.expressionsAt(part, start).addExpression(dynamic, "");
            }
            this.addLyrics(part, voicePart, place);
        }
        if (part.isTab || !part.gpStaff.showsTablature) {
            this.updateLine(part, voicePart, place, "P.M.", beat.notes.some((note: GpNote) => note.isPalmMuted));
            this.updateLine(part, voicePart, place, "let ring", beat.notes.some((note: GpNote) => note.isLetRing));
        }
    }

    private createText(part: StaffPart, text: string): UnknownExpression {
        const expression: UnknownExpression =
            new UnknownExpression(text, PlacementEnum.Above, this.rules.UnknownExpressionTextAlignment, part.staff.Id);
        expression.parentMeasure = this.measure;
        return expression;
    }

    /** A dashed line after a text, over the beats it applies to. */
    private updateLine(part: StaffPart, voicePart: VoicePart, { beat, start, length }: PlacedBeat, text: string, applies: boolean): void {
        let line: Dashes = voicePart.lines.get(text);
        if (beat.isGrace) {
            return;
        }
        if (!applies) {
            voicePart.lines.delete(text);
            return;
        }
        if (!line) {
            const expression: UnknownExpression = this.createText(part, text);
            expression.isTechnique = true;
            expression.fontStyle = FontStyles.Italic;
            expression.fontHeight = this.rules.TechniqueTextHeight;
            this.expressionsAt(part, start).addExpression(expression, "");
            line = new Dashes(expression, part.staff.Id, 1, this.measure, start.clone());
            expression.Dashes = line;
            voicePart.lines.set(text, line);
        }
        line.EndMeasure = this.measure;
        line.EndTimestamp = Fraction.plus(start, length);
    }

    private addLyrics(part: StaffPart, voicePart: VoicePart, { beat, entry }: PlacedBeat): void {
        beat.lyrics?.forEach((syllable: string, line: number) => {
            const endsWord: boolean = !syllable.endsWith("-");
            const text: string = endsWord ? syllable : syllable.slice(0, -1);
            if (!text) {
                return;
            }
            const verse: string = `${line + 1}`;
            let word: LyricWord = voicePart.openWords.get(line);
            const startsWord: boolean = word === undefined;
            if (startsWord && !endsWord) {
                word = new LyricWord();
                voicePart.openWords.set(line, word);
            }
            const lyric: LyricsEntry = word
                ? new LyricsEntry(text, verse, word, entry, word.Syllables.length)
                : new LyricsEntry(text, verse, undefined, entry);
            word?.Syllables.push(lyric);
            if (endsWord) {
                voicePart.openWords.delete(line);
            }
            lyric.syllabic = startsWord ? (endsWord ? "single" : "begin") : (endsWord ? "end" : "middle");
            entry.LyricsEntries.setValue(verse, lyric);
            this.measure.hasLyrics = true;
            const instrument: Instrument = part.staff.ParentInstrument;
            instrument.HasLyrics = true;
            if (!instrument.LyricVersesNumbers.includes(verse)) {
                instrument.LyricVersesNumbers.push(verse);
            }
        });
    }

    private expressionsAt(part: StaffPart, start: Fraction): MultiExpression {
        const expressions: MultiExpression[] = this.measure.StaffLinkedExpressions[part.index];
        let expression: MultiExpression = expressions.find((other: MultiExpression) => other.Timestamp.Equals(start));
        if (!expression) {
            expression = new MultiExpression(this.measure, start.clone());
            expressions.push(expression);
        }
        return expression;
    }

    private addTempos(): void {
        const { tempos, numerator, denominator }: GpMasterBar = this.masterBar;
        for (const tempo of tempos) {
            // to the nearest 64th
            const start: Fraction = new Fraction(Math.round(tempo.position * numerator / denominator * 64), 64);
            const parent: MultiTempoExpression = new MultiTempoExpression(this.measure, start);
            const mark: InstantaneousTempoExpression =
                new InstantaneousTempoExpression(undefined, PlacementEnum.Above, 1, Math.round(tempo.bpm), parent, true);
            mark.parentMeasure = this.measure;
            mark.beatUnit = "quarter";
            mark.dotCount = 0;
            mark.printObject = !tempo.isHidden;
            parent.addExpression(mark, "");
            parent.CombinedExpressionsText = "tempo"; // not drawn: the mark is
            this.measure.TempoExpressions.push(parent);
            this.sheet.HasBPMInfo = true;
        }
        const previous: SourceMeasure = this.sheet.SourceMeasures[this.sheet.SourceMeasures.length - 2];
        this.measure.TempoInBPM = tempos[0]?.bpm ?? previous?.TempoInBPM ?? 120;
    }

    private addRepetitions(): void {
        const reader: RepetitionInstructionReader = MusicSymbolModuleFactory.createRepetitionInstructionReader();
        reader.MusicSheet = this.sheet;
        const instructions: RepetitionInstruction[] = reader.repetitionInstructions;
        this.score.masterBars.forEach((bar: GpMasterBar, index: number) => {
            const previous: GpMasterBar = this.score.masterBars[index - 1];
            const next: GpMasterBar = this.score.masterBars[index + 1];
            if (bar.isRepeatStart) {
                instructions.push(new RepetitionInstruction(index, RepetitionInstructionEnum.StartLine));
            }
            const isSameEnding: (other: GpMasterBar) => boolean = (other: GpMasterBar) => other?.endings.join() === bar.endings.join();
            if (bar.endings.length > 0 && (!isSameEnding(previous) || previous.repeatCount > 0)) {
                instructions.push(new RepetitionInstruction(
                    index, RepetitionInstructionEnum.Ending, AlignmentType.Begin, undefined, bar.endings));
            }
            for (const direction of bar.directions) {
                const type: RepetitionInstructionEnum = DIRECTION_TYPES[direction];
                if (type !== undefined) {
                    instructions.push(new RepetitionInstruction(index, type));
                }
            }
            if (bar.endings.length > 0 && (!isSameEnding(next) || bar.repeatCount > 0)) {
                instructions.push(new RepetitionInstruction(
                    index, RepetitionInstructionEnum.Ending, AlignmentType.End, undefined, bar.endings));
            }
            if (bar.repeatCount > 0) {
                const end: RepetitionInstruction = new RepetitionInstruction(index, RepetitionInstructionEnum.BackJumpLine);
                end.Times = bar.repeatCount;
                instructions.push(end);
            }
        });
        reader.removeRedundantInstructions();
        MusicSymbolModuleFactory.createRepetitionCalculator().calculateRepetitions(this.sheet, instructions);
    }
}

function firstInstructions(measure: SourceMeasure, staffIndex: number): SourceStaffEntry {
    if (!measure.FirstInstructionsStaffEntries[staffIndex]) {
        measure.FirstInstructionsStaffEntries[staffIndex] = new SourceStaffEntry(undefined, undefined);
    }
    return measure.FirstInstructionsStaffEntries[staffIndex];
}

function drumId(instrument: Instrument, key: number): string {
    return `${instrument.IdString}-I${key + 1}`;
}

function stringOrKey(note: GpNote): string {
    return note.string > 0 ? `string ${note.string}` : `key ${note.key}`;
}

function noteTypeName(value: number): string {
    const names: { [value: number]: string } = {1: "whole", 2: "half", 4: "quarter", 8: "eighth", 32: "32nd"};
    return names[value] ?? `${value}th`;
}

/** OSMD has a bend as movements up and down, one after another. */
function bendSegments(points: GpBendPoint[]): TabBendSegment[] {
    const segments: TabBendSegment[] = [];
    let height: number = 0;
    for (const { semitones } of points) {
        const change: number = semitones - height;
        const last: TabBendSegment = segments[segments.length - 1];
        const direction: string = change > 0 ? "up" : "down";
        if (change !== 0 && last?.direction === direction && !isLevelAt(points, height)) {
            last.bendalter += Math.abs(change);
        } else if (change !== 0) {
            segments.push({ bendalter: Math.abs(change), direction });
        }
        height = semitones;
    }
    return segments;
}

/** Whether a bend rests at a height, e.g. a half step before the full one. */
function isLevelAt(points: GpBendPoint[], semitones: number): boolean {
    return points.some((point: GpBendPoint, i: number) =>
        point.semitones === semitones && points[i + 1]?.semitones === semitones && points[i + 1].position > point.position);
}

/** The notes of the key as they are in it, the others with a sharp in sharp keys and a flat in flat keys. */
function spell(pitchClass: number, key: number): [NoteEnum, number] {
    const altered: NoteEnum[] = key >= 0 ? STEPS_BY_SHARPS.slice(0, key) : STEPS_BY_SHARPS.slice(key);
    const alterOfKey: number = key >= 0 ? 1 : -1;
    for (const step of STEPS_BY_SHARPS) {
        const alter: number = altered.includes(step) ? alterOfKey : 0;
        if ((step + alter + 12) % 12 === pitchClass) {
            return [step, alter];
        }
    }
    for (const step of STEPS_BY_SHARPS) {
        if (step === pitchClass) {
            return [step, 0];
        }
    }
    const other: NoteEnum = STEPS_BY_SHARPS.find((step: NoteEnum) => (step + alterOfKey + 12) % 12 === pitchClass);
    return [other, alterOfKey];
}
