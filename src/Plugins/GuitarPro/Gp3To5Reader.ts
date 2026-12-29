/* eslint-disable no-bitwise -- the file has flags as bits */
import { GpBinaryReader } from "./GpBinaryReader";
import {
    GpBar, GpBeat, GpBendPoint, GpDirection, GpDynamic, GpHarmonic, GpLyricsLine, GpMasterBar, GpNote, GpScore, GpStaff, GpTempo, GpTrack,
    createBeat, createNote
} from "./GpScore";

/** The order of the directions in a Guitar Pro 5 file. */
const DIRECTIONS: GpDirection[] = [
    "Coda", "DoubleCoda", "Segno", "SegnoSegno", "Fine", "DaCapo", "DaCapoAlCoda", "DaCapoAlDoubleCoda", "DaCapoAlFine",
    "DaSegno", "DaSegnoAlCoda", "DaSegnoAlDoubleCoda", "DaSegnoAlFine", "DaSegnoSegno", "DaSegnoSegnoAlCoda",
    "DaSegnoSegnoAlDoubleCoda", "DaSegnoSegnoAlFine", "DaCoda", "DaDoubleCoda"
];
const DYNAMICS: GpDynamic[] = ["ppp", "pp", "p", "mp", "mf", "f", "ff", "fff"];
/** The notes a tuplet takes the time of, by the notes it has. */
const TUPLET_NORMAL_NOTES: { [actual: number]: number } = {3: 2, 5: 4, 6: 4, 7: 4, 9: 8, 10: 8, 11: 8, 12: 8, 13: 8};
const PERCUSSION_CHANNEL: number = 9;
const MAX_STRINGS: number = 7;
/** A note without a dynamic of its own is f. */
const DEFAULT_DYNAMIC: GpDynamic = "f";
const MAX_BARS_TO_TIED_NOTE: number = 3;
const BEND_LENGTH: number = 60;
const BEND_UNITS_PER_SEMITONE: number = 50;

interface MidiChannel {
    program: number;
    volume: number;
}

/** What a beat changes in the sound, of which only the tempo is kept. */
interface MixChange {
    tempo?: number;
    isTempoHidden: boolean;
}

/** A small note before a note, as Guitar Pro 3 to 5 keep it: inside of that note. */
interface GraceNote {
    note: GpNote;
    value: number;
    dynamic: GpDynamic;
}

/**
 * Reads Guitar Pro 3, 4 and 5 files: one after another, the values of a fixed sequence, where flags say which ones follow.
 *
 * Based on the Rust crate guitarpro (https://github.com/slundi/guitarpro), MIT licensed, see LICENSE-guitarpro.
 */
export class Gp3To5Reader {
    constructor(data: Uint8Array) {
        this.reader = new GpBinaryReader(data);
    }

    private readonly reader: GpBinaryReader;
    /** E.g. 406 for 4.06, 500 or 510. */
    private version: number;
    private channels: MidiChannel[] = [];
    private masterBars: GpMasterBar[] = [];
    private tracks: GpTrack[] = [];

    public read(): GpScore {
        const reader: GpBinaryReader = this.reader;
        const versionText: string = reader.byteSizeString(30);
        const version: RegExpMatchArray = versionText.match(/v?(\d)\.(\d\d?)/);
        if (!version) {
            throw new Error(`Guitar Pro: unknown version "${versionText}"`);
        }
        this.version = parseInt(version[1], 10) * 100 + parseInt(version[2].padEnd(2, "0"), 10);
        if (this.version < 300 || this.version >= 600) {
            throw new Error(`Guitar Pro: version ${version[1]}.${version[2]} can't be read`);
        }

        const score: GpScore = this.readInfo();
        if (this.version < 500) {
            reader.bool(); // triplet feel
        }
        const lyrics: { track: number, lines: GpLyricsLine[] } = this.version >= 400 ? this.readLyrics() : undefined;
        if (this.version >= 500) {
            this.skipPageSetup();
        }
        const bpm: number = reader.int();
        const isTempoHidden: boolean = this.version > 500 && reader.bool();
        if (this.version >= 500) {
            reader.signedByte(); // key, given again in the first bar
            reader.int(); // octave
        } else {
            reader.int(); // key
            if (this.version >= 400) {
                reader.signedByte(); // octave
            }
        }
        this.readChannels();
        const directions: { direction: GpDirection, bar: number }[] = this.version >= 500 ? this.readDirections() : [];
        const barCount: number = reader.int();
        const trackCount: number = reader.int();
        this.readMasterBars(barCount);
        for (const { direction, bar } of directions) {
            this.masterBars[bar - 1]?.directions.push(direction);
        }
        for (let i: number = 0; i < trackCount; i++) {
            this.tracks.push(this.readTrack(i));
        }
        if (this.version >= 500) {
            reader.skip(this.version === 500 ? 2 : 1);
        }
        this.readBars();
        for (const track of this.tracks) {
            this.completeTiedNotes(track);
        }

        if (this.masterBars.length > 0 && !this.masterBars[0].tempos.some((tempo: GpTempo) => tempo.position === 0)) {
            this.masterBars[0].tempos.unshift({ position: 0, bpm, isHidden: isTempoHidden });
        }
        if (lyrics) {
            const track: GpTrack = this.tracks[lyrics.track - 1];
            if (track) {
                track.lyrics = lyrics.lines;
            }
        }
        score.masterBars = this.masterBars;
        score.tracks = this.tracks;
        return score;
    }

    private readInfo(): GpScore {
        const reader: GpBinaryReader = this.reader;
        const title: string = reader.intByteSizeString();
        const subtitle: string = reader.intByteSizeString();
        const artist: string = reader.intByteSizeString();
        const album: string = reader.intByteSizeString();
        const words: string = reader.intByteSizeString();
        const music: string = this.version >= 500 ? reader.intByteSizeString() : words;
        const copyright: string = reader.intByteSizeString();
        reader.intByteSizeString(); // who wrote the tablature
        reader.intByteSizeString(); // instructions
        const noticeLines: number = reader.int();
        for (let i: number = 0; i < noticeLines; i++) {
            reader.intByteSizeString();
        }
        return { title, subtitle, artist, album, words, music, copyright, masterBars: [], tracks: [] };
    }

    private readLyrics(): { track: number, lines: GpLyricsLine[] } {
        const track: number = this.reader.int();
        const lines: GpLyricsLine[] = [];
        for (let i: number = 0; i < 5; i++) {
            const startBar: number = Math.max(0, this.reader.int() - 1);
            lines.push({ startBar, text: this.reader.intSizeString() });
        }
        return { track, lines };
    }

    private skipPageSetup(): void {
        const reader: GpBinaryReader = this.reader;
        if (this.version > 500) {
            reader.skip(4 + 4 + 11); // master volume and equalizer
        }
        reader.skip(7 * 4 + 2); // sizes, margins, and which texts are shown
        for (let i: number = 0; i < 10; i++) {
            reader.intSizeString(); // the texts' templates
        }
        reader.intSizeString(); // the tempo's name
    }

    private readChannels(): void {
        for (let i: number = 0; i < 64; i++) {
            const program: number = this.reader.int();
            const volume: number = this.reader.signedByte() / 16;
            this.reader.skip(7); // balance, effects, and two empty bytes
            this.channels.push({ program: Math.max(0, program), volume });
        }
    }

    private readDirections(): { direction: GpDirection, bar: number }[] {
        const directions: { direction: GpDirection, bar: number }[] = [];
        for (const direction of DIRECTIONS) {
            const bar: number = this.reader.short();
            if (bar > 0) {
                directions.push({ direction, bar });
            }
        }
        this.reader.int(); // reverb
        return directions;
    }

    private readMasterBars(count: number): void {
        const reader: GpBinaryReader = this.reader;
        for (let i: number = 0; i < count; i++) {
            const previous: GpMasterBar = this.masterBars[i - 1];
            if (this.version >= 500 && previous) {
                reader.skip(1);
            }
            const flags: number = reader.byte();
            const bar: GpMasterBar = {
                numerator: flags & 0x01 ? reader.signedByte() : previous?.numerator ?? 4,
                denominator: flags & 0x02 ? reader.signedByte() : previous?.denominator ?? 4,
                key: previous?.key ?? 0,
                isMinor: previous?.isMinor ?? false,
                isRepeatStart: (flags & 0x04) !== 0,
                repeatCount: 0,
                endings: [],
                hasDoubleBar: (flags & 0x80) !== 0,
                tempos: [],
                directions: [],
                fermatas: [],
                beamGroups: previous?.beamGroups
            };
            if (flags & 0x08) {
                // up to version 4, how many times the bars are played again; in version 5, how many times they are played
                bar.repeatCount = reader.signedByte() + (this.version >= 500 ? 0 : 1);
            }
            if (this.version < 500) {
                const lastPass: number = flags & 0x10 ? reader.byte() : 0;
                this.readMarkerAndKey(flags, bar);
                bar.endings = this.endingPasses(lastPass);
            } else {
                this.readMarkerAndKey(flags, bar);
                if (flags & 0x03) {
                    bar.beamGroups = [reader.byte(), reader.byte(), reader.byte(), reader.byte()].filter((eighths: number) => eighths > 0);
                }
                const passes: number = reader.byte(); // a bit for each
                bar.endings = [1, 2, 3, 4, 5, 6, 7, 8].filter((pass: number) => passes & (1 << (pass - 1)));
                reader.byte(); // triplet feel
            }
            this.masterBars.push(bar);
        }
    }

    private readMarkerAndKey(flags: number, bar: GpMasterBar): void {
        if (flags & 0x20) {
            bar.marker = this.reader.intByteSizeString();
            this.reader.skip(4); // color
        }
        if (flags & 0x40) {
            bar.key = this.reader.signedByte();
            bar.isMinor = this.reader.bool();
        }
    }

    /** Up to version 4, an ending has the number of the last pass it is for: the first ones are those no ending before it has. */
    private endingPasses(last: number): number[] {
        const taken: Set<number> = new Set();
        for (let i: number = this.masterBars.length - 1; i >= 0; i--) {
            this.masterBars[i].endings.forEach((pass: number) => taken.add(pass));
            if (this.masterBars[i].isRepeatStart) {
                break;
            }
        }
        const passes: number[] = [];
        for (let pass: number = 1; pass <= last; pass++) {
            if (!taken.has(pass)) {
                passes.push(pass);
            }
        }
        return passes;
    }

    private readTrack(index: number): GpTrack {
        const reader: GpBinaryReader = this.reader;
        if (this.version >= 500 && (index === 0 || this.version === 500)) {
            reader.skip(1);
        }
        const flags: number = reader.byte();
        const name: string = reader.byteSizeString(40);
        const stringCount: number = reader.int();
        const tuning: number[] = [];
        for (let i: number = 0; i < MAX_STRINGS; i++) {
            const key: number = reader.int();
            if (i < stringCount) {
                tuning.push(key);
            }
        }
        const port: number = reader.int();
        const channelInPort: number = reader.int() - 1;
        reader.int(); // the channel for effects
        reader.int(); // number of frets
        const capo: number = reader.int();
        reader.skip(4); // color
        let showsTablature: boolean = true;
        let showsNotation: boolean = true;
        if (this.version >= 500) {
            const settings: number = reader.byte();
            showsTablature = (settings & 0x01) !== 0;
            showsNotation = (settings & 0x02) !== 0;
            // More settings, then the sound of Guitar Pro's own synthesizer
            reader.skip(this.version > 500 ? 48 : 43);
            if (this.version > 500) {
                reader.intByteSizeString();
                reader.intByteSizeString();
            }
        }
        const isPercussion: boolean = (flags & 0x01) !== 0 || channelInPort === PERCUSSION_CHANNEL;
        const channel: MidiChannel = this.channels[(Math.max(1, port) - 1) * 16 + channelInPort] ?? { program: 25, volume: 1 };
        const staff: GpStaff = {
            tuning: tuning, capo: isPercussion ? 0 : capo, transposition: isPercussion ? 0 : writtenTransposition(channel.program),
            showsNotation: showsNotation || !showsTablature || isPercussion,
            showsTablature: showsTablature && !isPercussion,
            bars: []
        };
        return { name, shortName: "", isPercussion, program: channel.program, volume: channel.volume, staves: [staff], lyrics: [] };
    }

    private readBars(): void {
        for (const masterBar of this.masterBars) {
            for (const track of this.tracks) {
                const bar: GpBar = { voices: [] };
                const voiceCount: number = this.version >= 500 ? 2 : 1;
                for (let i: number = 0; i < voiceCount; i++) {
                    bar.voices.push(this.readVoice(track, masterBar));
                }
                if (this.version >= 500 && !this.reader.IsAtEnd) {
                    this.reader.byte(); // line break
                }
                track.staves[0].bars.push(bar);
            }
        }
    }

    private readVoice(track: GpTrack, masterBar: GpMasterBar): GpBeat[] {
        const beats: GpBeat[] = [];
        const count: number = this.reader.int();
        const barLength: number = masterBar.numerator / masterBar.denominator;
        let position: number = 0;
        for (let i: number = 0; i < count; i++) {
            const { beat, graces, mix }: { beat: GpBeat, graces: GraceNote[], mix: MixChange } = this.readBeat(track);
            if (graces.length > 0) {
                const graceBeat: GpBeat = createBeat();
                graceBeat.isGrace = true;
                graceBeat.value = graces[0].value;
                graceBeat.dynamic = graces[0].dynamic ?? beat.dynamic;
                graceBeat.notes = graces.map((grace: GraceNote) => grace.note);
                beats.push(graceBeat);
            }
            beats.push(beat);
            if (mix?.tempo > 0) {
                const tempoPosition: number = position / barLength;
                if (!masterBar.tempos.some((tempo: GpTempo) => tempo.position === tempoPosition)) {
                    masterBar.tempos.push({ position: tempoPosition, bpm: mix.tempo, isHidden: mix.isTempoHidden });
                }
            }
            if (!beat.isEmpty) {
                position += beatLength(beat);
            }
        }
        return beats;
    }

    private readBeat(track: GpTrack): { beat: GpBeat, graces: GraceNote[], mix: MixChange } {
        const reader: GpBinaryReader = this.reader;
        const beat: GpBeat = createBeat();
        const flags: number = reader.byte();
        if (flags & 0x40) {
            beat.isEmpty = reader.byte() === 0; // otherwise a rest
        }
        beat.value = 1 << Math.max(0, reader.signedByte() + 2);
        beat.dots = flags & 0x01 ? 1 : 0;
        if (flags & 0x20) {
            const actual: number = reader.int();
            if (TUPLET_NORMAL_NOTES[actual]) {
                beat.tuplet = { actual, normal: TUPLET_NORMAL_NOTES[actual] };
            }
        }
        if (flags & 0x02) {
            beat.chord = this.readChordName();
        }
        if (flags & 0x04) {
            beat.text = reader.intByteSizeString();
        }
        // what version 3 has for all notes of the beat
        const beatNote: GpNote = createNote();
        if (flags & 0x08) {
            if (this.version < 400) {
                this.readBeatEffects3(beat, beatNote);
            } else {
                this.readBeatEffects4(beat);
            }
        }
        const mix: MixChange = flags & 0x10 ? this.readMixChange() : undefined;

        const graces: GraceNote[] = [];
        const strings: number = reader.byte();
        const tuning: number[] = track.staves[0].tuning;
        for (let string: number = 1; string <= MAX_STRINGS; string++) {
            if (strings & (1 << (MAX_STRINGS - string)) && string <= tuning.length) {
                const note: GpNote = { ...beatNote, string, key: undefined, bend: [] };
                const grace: GraceNote = this.readNote(note, beat, track);
                if (note.key !== undefined) { // otherwise only a grace note was written on this string
                    beat.notes.push(note);
                }
                if (grace) {
                    graces.push(grace);
                }
            }
        }
        if (this.version >= 500) {
            const display: number = reader.short(); // beams, stems and brackets chosen by hand
            if (display & 0x0800) {
                reader.byte();
            }
        }
        return { beat, graces, mix };
    }

    private setFret(note: GpNote, fret: number, track: GpTrack): void {
        const staff: GpStaff = track.staves[0];
        note.fret = Math.max(0, fret);
        note.key = track.isPercussion ? note.fret : staff.tuning[note.string - 1] + staff.capo + note.fret;
    }

    /**
     * A tied note may be written without its fret: it is the one of the note before it on its string.
     * Without a note nearby that it could go on from, it is a note of its own.
     */
    private completeTiedNotes(track: GpTrack): void {
        const lastNotes: { fret: number, bar: number }[][] = [[], []];
        track.staves[0].bars.forEach((bar: GpBar, barIndex: number) => {
            bar.voices.forEach((beats: GpBeat[], voice: number) => {
                for (const note of beats.flatMap((beat: GpBeat): GpNote[] => beat.notes)) {
                    if (note.isTieEnd) {
                        const start: { fret: number, bar: number } = lastNotes[voice][note.string] ?? lastNotes[0][note.string];
                        note.isTieEnd = start !== undefined && barIndex - start.bar <= MAX_BARS_TO_TIED_NOTE;
                        this.setFret(note, note.isTieEnd ? start.fret : note.fret, track);
                    }
                    lastNotes[voice][note.string] = { fret: note.fret, bar: barIndex };
                }
            });
        });
    }

    private readChordName(): string {
        const reader: GpBinaryReader = this.reader;
        const isNewFormat: boolean = reader.bool();
        let name: string;
        if (!isNewFormat) {
            name = reader.intByteSizeString();
            const firstFret: number = reader.int();
            if (firstFret !== 0) {
                reader.skip(6 * 4);
            }
        } else if (this.version < 400) {
            reader.skip(1 + 3 + 5 * 4 + 1);
            name = reader.byteSizeString(22);
            reader.skip(3 * 4 + 4 + 6 * 4 + 4 + 6 * 4 + 7 + 1);
        } else {
            reader.skip(1 + 3 + 3 + 4 + 4 + 1);
            name = reader.byteSizeString(22);
            reader.skip(3 + 4 + 7 * 4 + 1 + 15 + 7 + 1 + 7 + 1);
        }
        return name;
    }

    private readBeatEffects3(beat: GpBeat, beatNote: GpNote): void {
        const reader: GpBinaryReader = this.reader;
        const flags: number = reader.byte();
        beatNote.hasVibrato = (flags & 0x01) !== 0;
        beat.hasVibratoBar = (flags & 0x02) !== 0;
        if (flags & 0x20) {
            const isWhammy: boolean = reader.byte() === 0; // otherwise tapping, slapping or popping
            const depth: number = reader.int() / BEND_UNITS_PER_SEMITONE;
            if (isWhammy) {
                beat.whammy = [{ position: 0, semitones: 0 }, { position: 0.5, semitones: -depth }, { position: 1, semitones: 0 }];
            }
        }
        if (flags & 0x40) {
            this.readBrush(beat);
        }
        if (flags & 0x04) {
            beatNote.harmonic = { type: "natural", fret: undefined }; // its note's fret, see readNote()
        }
        if (flags & 0x08) {
            beatNote.harmonic = { type: "artificial", fret: 12 };
        }
    }

    private readBeatEffects4(beat: GpBeat): void {
        const reader: GpBinaryReader = this.reader;
        const flags1: number = reader.byte();
        const flags2: number = reader.byte();
        beat.hasVibratoBar = (flags1 & 0x02) !== 0;
        if (flags1 & 0x20) {
            reader.byte(); // tapping, slapping or popping
        }
        if (flags2 & 0x04) {
            beat.whammy = this.readBend();
        }
        if (flags1 & 0x40) {
            this.readBrush(beat);
        }
        if (flags2 & 0x02) {
            const direction: number = reader.byte();
            beat.pickStroke = direction === 1 ? "up" : direction === 2 ? "down" : undefined;
        }
    }

    private readBrush(beat: GpBeat): void {
        const first: number = this.reader.signedByte();
        const second: number = this.reader.signedByte();
        // version 5 has them in the other order
        const [down, up]: number[] = this.version >= 500 ? [second, first] : [first, second];
        if (down > 0) {
            beat.brush = "down";
        } else if (up > 0) {
            beat.brush = "up";
        }
    }

    private readMixChange(): MixChange {
        const reader: GpBinaryReader = this.reader;
        const change: MixChange = { isTempoHidden: false };
        reader.signedByte(); // instrument
        if (this.version >= 500) {
            reader.skip(16);
        }
        // volume, balance, chorus, reverb, phaser, tremolo: -1 if it doesn't change
        let changes: number = 0;
        for (let i: number = 0; i < 6; i++) {
            if (reader.signedByte() >= 0) {
                changes++;
            }
        }
        if (this.version >= 500) {
            reader.intByteSizeString(); // the tempo's name
        }
        const tempo: number = reader.int();
        reader.skip(changes); // in how many beats each one changes
        if (tempo >= 0) {
            change.tempo = tempo;
            reader.byte();
            change.isTempoHidden = this.version > 500 && reader.bool();
        }
        if (this.version >= 400) {
            reader.byte(); // for which tracks
        }
        if (this.version >= 500) {
            reader.byte(); // wah-wah
            if (this.version > 500) {
                reader.intByteSizeString();
                reader.intByteSizeString();
            }
        }
        return change;
    }

    /** Returns the grace note before the note, if it has one. */
    private readNote(note: GpNote, beat: GpBeat, track: GpTrack): GraceNote {
        const reader: GpBinaryReader = this.reader;
        const flags: number = reader.byte();
        note.isGhost = (flags & 0x04) !== 0;
        if (flags & 0x02) {
            note.accent = "heavy";
        } else if (flags & 0x40) {
            note.accent = "normal";
        }
        if (flags & 0x20) {
            const type: number = reader.byte();
            note.isTieEnd = type === 2;
            note.isDead = type === 3;
        }
        if (flags & 0x01 && this.version < 500) {
            reader.skip(2); // a duration of its own
        }
        const dynamic: GpDynamic = flags & 0x10 ? DYNAMICS[reader.signedByte() - 1] : DEFAULT_DYNAMIC;
        if (DYNAMICS.indexOf(dynamic) > DYNAMICS.indexOf(beat.dynamic)) {
            beat.dynamic = dynamic; // the beat has one: its loudest note's
        }
        if (flags & 0x20) {
            this.setFret(note, reader.signedByte(), track);
        }
        if (note.harmonic?.type === "natural") {
            note.harmonic = { type: "natural", fret: note.fret };
        }
        if (flags & 0x80) {
            reader.skip(2); // fingers
        }
        if (this.version >= 500) {
            if (flags & 0x01) {
                reader.double(); // how much of its duration it sounds
            }
            reader.byte();
        }
        if (flags & 0x08) {
            return this.version < 400 ? this.readNoteEffects3(note, track) : this.readNoteEffects4(note, beat, track);
        }
        return undefined;
    }

    private readNoteEffects3(note: GpNote, track: GpTrack): GraceNote {
        const flags: number = this.reader.byte();
        note.isHammerOrigin = (flags & 0x02) !== 0;
        note.isLetRing = (flags & 0x08) !== 0;
        if (flags & 0x04) {
            note.slide = "shift";
        }
        if (flags & 0x01) {
            note.bend = this.readBend();
        }
        return flags & 0x10 ? this.readGrace(note, track) : undefined;
    }

    private readNoteEffects4(note: GpNote, beat: GpBeat, track: GpTrack): GraceNote {
        const reader: GpBinaryReader = this.reader;
        const flags1: number = reader.byte();
        const flags2: number = reader.byte();
        note.isHammerOrigin = (flags1 & 0x02) !== 0;
        note.isLetRing = (flags1 & 0x08) !== 0;
        note.isStaccato = (flags2 & 0x01) !== 0;
        note.isPalmMuted = (flags2 & 0x02) !== 0;
        note.hasVibrato = (flags2 & 0x40) !== 0;
        if (flags1 & 0x01) {
            note.bend = this.readBend();
        }
        const grace: GraceNote = flags1 & 0x10 ? this.readGrace(note, track) : undefined;
        if (flags2 & 0x04) {
            beat.tremoloPicking = 4 << reader.signedByte();
        }
        if (flags2 & 0x08) {
            this.readSlide(note);
        }
        if (flags2 & 0x10) {
            note.harmonic = this.readHarmonic(note);
        }
        if (flags2 & 0x20) {
            note.hasTrill = true;
            reader.skip(2);
        }
        return grace;
    }

    private readBend(): GpBendPoint[] {
        const reader: GpBinaryReader = this.reader;
        reader.skip(1 + 4); // its type and height, which the points say too
        const count: number = reader.int();
        const points: GpBendPoint[] = [];
        for (let i: number = 0; i < count; i++) {
            const position: number = reader.int() / BEND_LENGTH;
            const semitones: number = reader.int() / BEND_UNITS_PER_SEMITONE;
            reader.byte(); // vibrato
            points.push({ position, semitones });
        }
        return points;
    }

    private readGrace(target: GpNote, track: GpTrack): GraceNote {
        const reader: GpBinaryReader = this.reader;
        const note: GpNote = createNote();
        note.string = target.string;
        const fret: number = reader.signedByte();
        const dynamic: GpDynamic = DYNAMICS[reader.signedByte() - 1];
        const transition: number = reader.byte();
        const duration: number = reader.byte();
        note.isDead = this.version >= 500 ? (reader.byte() & 0x01) !== 0 : fret < 0;
        this.setFret(note, fret, track);
        if (transition === 1) {
            note.slide = "legato";
        } else if (transition === 2) {
            // bent up to the note it leads to
            note.bend = [{ position: 0, semitones: 0 }, { position: 1, semitones: target.fret - note.fret }];
        } else if (transition === 3) {
            note.isHammerOrigin = true;
        }
        return { note, value: duration >= 3 ? 16 : 32, dynamic };
    }

    private readSlide(note: GpNote): void {
        if (this.version >= 500) {
            setSlides(note, this.reader.byte());
            return;
        }
        switch (this.reader.signedByte()) {
            case 1:
                note.slide = "shift";
                break;
            case 2:
                note.slide = "legato";
                break;
            case 3:
                note.slideOut = "down";
                break;
            case 4:
                note.slideOut = "up";
                break;
            case -1:
                note.slideIn = "below";
                break;
            case -2:
                note.slideIn = "above";
                break;
            default:
        }
    }

    private readHarmonic(note: GpNote): GpHarmonic {
        const reader: GpBinaryReader = this.reader;
        const type: number = reader.signedByte();
        if (this.version >= 500 && type === 2) {
            const step: number = reader.byte();
            const alter: number = reader.signedByte();
            const octave: number = reader.byte();
            return { type: "artificial", fret: this.touchedFret(note, step + alter, octave) };
        }
        switch (type) {
            case 3:
                return { type: "tap", fret: this.version >= 500 ? Math.max(1, reader.byte() - note.fret) : 12 };
            case 4:
                return { type: "pinch", fret: 12 };
            case 5:
                return { type: "semi", fret: 12 };
            case 15:
                return { type: "artificial", fret: 5 };
            case 17:
                return { type: "artificial", fret: 7 };
            case 22:
                return { type: "artificial", fret: 12 };
            default:
                return { type: "natural", fret: note.fret };
        }
    }

    /** Version 5 has the pitch an artificial harmonic sounds at, instead of where the string is touched for it. */
    private touchedFret(note: GpNote, pitchClass: number, octave: number): number {
        const interval: number = ((pitchClass - note.key) % 12 + 12) % 12;
        if (interval === 7) {
            return 7; // an octave and a fifth
        }
        if (interval === 4) {
            return 4; // two octaves and a third
        }
        return octave >= 2 ? 5 : 12;
    }
}

/** The slides of a note as Guitar Pro 5 and later keep them, a bit for each. */
export function setSlides(note: GpNote, flags: number): void {
    if (flags & 0x01) {
        note.slide = "shift";
    }
    if (flags & 0x02) {
        note.slide = "legato";
    }
    if (flags & 0x04) {
        note.slideOut = "down";
    }
    if (flags & 0x08) {
        note.slideOut = "up";
    }
    if (flags & 0x10) {
        note.slideIn = "below";
    }
    if (flags & 0x20) {
        note.slideIn = "above";
    }
}

/** Guitars and basses, by their MIDI programs, sound an octave lower than written. */
function writtenTransposition(program: number): number {
    return program >= 24 && program < 40 ? -12 : 0;
}

/** How long a beat takes, as a fraction of a whole note. */
export function beatLength(beat: GpBeat): number {
    const length: number = (2 - Math.pow(2, -beat.dots)) / beat.value;
    return beat.tuplet ? length * beat.tuplet.normal / beat.tuplet.actual : length;
}
