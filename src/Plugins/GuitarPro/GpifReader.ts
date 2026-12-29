/* eslint-disable no-bitwise -- the file has some flags as bits */
import { setSlides } from "./Gp3To5Reader";
import {
    GpBar, GpBeat, GpBendPoint, GpClef, GpDirection, GpDynamic, GpHarmonic, GpLyricsLine, GpMasterBar, GpNote, GpScore, GpStaff, GpTempo,
    GpTrack, createBeat, createNote
} from "./GpScore";

const NOTE_VALUES: { [name: string]: number } = {
    "Whole": 1, "Half": 2, "Quarter": 4, "Eighth": 8, "16th": 16, "32nd": 32, "64th": 64, "128th": 128, "256th": 256
};
const CLEFS: { [name: string]: { sign: GpClef["sign"], line: number } } = {
    "G2": { sign: "G", line: 2 }, "F4": { sign: "F", line: 4 }, "C3": { sign: "C", line: 3 }, "C4": { sign: "C", line: 4 },
    "Neutral": { sign: "percussion", line: 3 }
};
const OCTAVES: { [name: string]: number } = {"8va": 1, "8vb": -1, "15ma": 2, "15mb": -2};
const ACCIDENTALS: { [name: string]: number } = {"": 0, "#": 1, "b": -1, "x": 2, "##": 2, "bb": -2};
const TREMOLOS: { [length: string]: number } = {"1/2": 8, "1/4": 16, "1/8": 32};
/** The quarter notes the unit of a tempo is worth, by the number the file has for it. */
const TEMPO_UNITS: number[] = [1, 0.5, 1, 1.5, 2, 3];
const PERCUSSION_CHANNEL: number = 9;
/** In the file, a bend of 100 is a whole tone. */
const BEND_UNITS_PER_SEMITONE: number = 50;
/**
 * The MIDI keys of Guitar Pro 6's drums, by element and variation.
 * From the Rust crate guitarpro (https://github.com/slundi/guitarpro), MIT licensed, see LICENSE-guitarpro.
 */
const DRUMS: number[][] = [
    [35, 35, 35], [38, 38, 37], [56, 56, 56], [56, 56, 56], [56, 56, 56], [43, 43, 43], [45, 45, 45], [47, 47, 47], [48, 48, 48],
    [50, 50, 50], [42, 46, 46], [44, 44, 44], [57, 57, 57], [49, 49, 49], [55, 55, 55], [51, 51, 53], [52, 52, 52]
];

/** An automation of the file: a value that applies from a place on, e.g. a tempo. */
interface Automation {
    type: string;
    bar: number;
    position: number;
    value: string;
}

/**
 * Reads the XML of Guitar Pro 6, 7 and 8 ("GPIF"). Its bars, voices, beats, notes and rhythms are lists of their own, which
 * refer to each other by number: a rhythm used twice is written once.
 *
 * Based on the Rust crate guitarpro (https://github.com/slundi/guitarpro), MIT licensed, see LICENSE-guitarpro.
 */
export class GpifReader {
    constructor(xml: string) {
        const root: Element = new DOMParser().parseFromString(xml, "application/xml").documentElement;
        if (root?.nodeName !== "GPIF") {
            throw new Error("Guitar Pro: the file has no valid score");
        }
        this.root = root;
        this.bars = this.byId("Bars");
        this.voices = this.byId("Voices");
        this.beats = this.byId("Beats");
        this.notes = this.byId("Notes");
        this.rhythms = this.byId("Rhythms");
    }

    private readonly root: Element;
    private readonly bars: Map<string, Element>;
    private readonly voices: Map<string, Element>;
    private readonly beats: Map<string, Element>;
    private readonly notes: Map<string, Element>;
    private readonly rhythms: Map<string, Element>;

    public read(): GpScore {
        const score: Element = child(this.root, "Score");
        const barsOfAllStaves: string[][] = [];
        const masterBars: GpMasterBar[] = [];
        for (const element of children(child(this.root, "MasterBars"))) {
            masterBars.push(this.readMasterBar(element));
            barsOfAllStaves.push(ids(text(element, "Bars")));
        }
        this.readTempos(masterBars);

        const tracks: GpTrack[] = [];
        let staffIndex: number = 0;
        for (const element of children(child(this.root, "Tracks"))) {
            const track: GpTrack = this.readTrack(element);
            const reader: TrackBeatsReader = new TrackBeatsReader(
                track, drumKeys(element), chordNames(element), this.voices, this.beats, this.notes, this.rhythms);
            for (const staff of track.staves) {
                const index: number = staffIndex++;
                staff.bars = barsOfAllStaves.map((barIds: string[]): GpBar => reader.readBar(this.bars.get(barIds[index]), staff));
            }
            tracks.push(track);
        }
        const music: string = text(score, "Music");
        return {
            title: text(score, "Title"), subtitle: text(score, "SubTitle"), artist: text(score, "Artist"), album: text(score, "Album"),
            words: text(score, "Words") || text(score, "WordsAndMusic"), music: music || text(score, "WordsAndMusic"),
            copyright: text(score, "Copyright"), masterBars, tracks
        };
    }

    private byId(listName: string): Map<string, Element> {
        const map: Map<string, Element> = new Map();
        for (const element of children(child(this.root, listName))) {
            map.set(element.getAttribute("id"), element);
        }
        return map;
    }

    private readMasterBar(element: Element): GpMasterBar {
        const [numerator, denominator]: number[] = text(element, "Time").split("/").map((part: string) => parseInt(part, 10));
        const key: Element = child(element, "Key");
        const repeat: Element = child(element, "Repeat");
        const section: Element = child(element, "Section");
        const directions: Element[] = children(child(element, "Directions"));
        return {
            numerator: numerator || 4,
            denominator: denominator || 4,
            key: parseInt(text(key, "AccidentalCount"), 10) || 0,
            isMinor: text(key, "Mode") === "Minor",
            isRepeatStart: repeat?.getAttribute("start") === "true",
            repeatCount: repeat?.getAttribute("end") === "true" ? parseInt(repeat.getAttribute("count"), 10) || 2 : 0,
            endings: ids(text(element, "AlternateEndings")).map(Number),
            hasDoubleBar: child(element, "DoubleBar") !== undefined,
            marker: [text(section, "Letter"), text(section, "Text")].filter((part: string) => part).join(" ") || undefined,
            tempos: [],
            directions: directions.map((direction: Element) => direction.textContent.trim() as GpDirection),
            fermatas: children(child(element, "Fermatas")).map((fermata: Element): number => {
                const [upper, lower]: number[] = text(fermata, "Offset").split("/").map(Number);
                return lower ? upper / lower / 4 : 0; // the file counts in quarter notes
            })
        };
    }

    private readTempos(masterBars: GpMasterBar[]): void {
        for (const automation of readAutomations(child(this.root, "MasterTrack"))) {
            if (automation.type !== "Tempo") {
                continue;
            }
            const [value, unit]: number[] = automation.value.split(/\s+/).map(Number);
            const tempo: GpTempo = { position: automation.position, bpm: value * (TEMPO_UNITS[unit] ?? 1), isHidden: false };
            if (value > 0) {
                masterBars[automation.bar]?.tempos.push(tempo);
            }
        }
    }

    private readTrack(element: Element): GpTrack {
        const midi: Element = child(element, "GeneralMidi") ?? child(element, "MidiConnection");
        const isPercussion: boolean = text(child(element, "InstrumentSet"), "Type") === "drumKit" ||
            child(element, "GeneralMidi")?.getAttribute("table") === "Percussion" ||
            parseInt(text(midi, "PrimaryChannel"), 10) === PERCUSSION_CHANNEL;
        const program: number = parseInt(text(midi, "Program"), 10);
        const track: GpTrack = {
            name: text(element, "Name"),
            shortName: text(element, "ShortName"),
            isPercussion,
            program: isNaN(program) ? firstSoundProgram(element) : program,
            volume: 1,
            staves: [],
            lyrics: children(child(element, "Lyrics")).map((line: Element): GpLyricsLine => (
                { startBar: Math.max(0, parseInt(text(line, "Offset"), 10) || 0), text: text(line, "Text") }))
        };
        const transpose: Element = child(element, "Transpose");
        const sounding: string = text(child(element, "PartSounding"), "TranspositionPitch");
        let transposition: number = undefined;
        if (transpose) {
            transposition = (parseInt(text(transpose, "Chromatic"), 10) || 0) + 12 * (parseInt(text(transpose, "Octave"), 10) || 0);
        } else if (sounding) {
            transposition = parseInt(sounding, 10);
        }
        // Guitar Pro 6 has one staff per track, with its properties at the track; a piano has two
        const staffElements: Element[] = children(child(element, "Staves"));
        const trackProperties: Element[] = children(child(element, "Properties"));
        for (const staffElement of staffElements.length > 0 ? staffElements : [undefined]) {
            const properties: Element[] = [...children(child(staffElement, "Properties")), ...trackProperties];
            const pitches: string = text(property(properties, "Tuning"), "Pitches");
            const tuning: number[] = isPercussion ? [] : ids(pitches).map(Number).reverse();
            track.staves.push({
                tuning,
                capo: parseInt(text(property(properties, "CapoFret"), "Fret"), 10) || 0,
                transposition: isPercussion ? 0 : transposition ?? (tuning.length > 0 ? -12 : 0),
                showsNotation: true,
                showsTablature: tuning.length > 0,
                bars: []
            });
        }
        return track;
    }
}

/** Reads the beats of a track, and what they take from the track: its drums, its chords, and the dynamic before them. */
class TrackBeatsReader {
    constructor(track: GpTrack, drums: number[], chords: Map<string, string>, voices: Map<string, Element>, beats: Map<string, Element>,
                notes: Map<string, Element>, rhythms: Map<string, Element>) {
        this.track = track;
        this.drums = drums;
        this.chords = chords;
        this.voices = voices;
        this.beats = beats;
        this.notes = notes;
        this.rhythms = rhythms;
    }

    private readonly track: GpTrack;
    private readonly drums: number[];
    private readonly chords: Map<string, string>;
    private readonly voices: Map<string, Element>;
    private readonly beats: Map<string, Element>;
    private readonly notes: Map<string, Element>;
    private readonly rhythms: Map<string, Element>;
    private dynamic: GpDynamic = "f";

    public readBar(element: Element, staff: GpStaff): GpBar {
        const bar: GpBar = { voices: [] };
        const clef: { sign: GpClef["sign"], line: number } = CLEFS[text(element, "Clef")];
        if (clef) {
            bar.clef = { ...clef, octaves: OCTAVES[text(element, "Ottavia")] ?? 0 };
        }
        for (const voiceId of ids(text(element, "Voices"))) {
            const beatIds: string[] = ids(text(this.voices.get(voiceId), "Beats"));
            bar.voices.push(beatIds.map((id: string): GpBeat => this.readBeat(this.beats.get(id), staff)));
        }
        return bar;
    }

    private readBeat(element: Element, staff: GpStaff): GpBeat {
        const beat: GpBeat = createBeat();
        const rhythm: Element = this.rhythms.get(child(element, "Rhythm")?.getAttribute("ref"));
        beat.value = NOTE_VALUES[text(rhythm, "NoteValue")] ?? 4;
        beat.dots = parseInt(child(rhythm, "AugmentationDot")?.getAttribute("count"), 10) || 0;
        const tuplet: Element = child(rhythm, "PrimaryTuplet");
        if (tuplet) {
            beat.tuplet = { actual: parseInt(tuplet.getAttribute("num"), 10), normal: parseInt(tuplet.getAttribute("den"), 10) };
        }
        beat.isGrace = child(element, "GraceNotes") !== undefined;
        this.dynamic = (text(element, "Dynamic").toLowerCase() as GpDynamic) || this.dynamic;
        beat.dynamic = this.dynamic;
        beat.text = text(element, "FreeText") || undefined;
        beat.chord = this.chords.get(text(element, "Chord"));
        beat.tremoloPicking = TREMOLOS[text(element, "Tremolo")];
        const lyrics: Element[] = children(child(element, "Lyrics"));
        if (lyrics.some((line: Element) => line.textContent.trim())) {
            beat.lyrics = lyrics.map((line: Element) => line.textContent.trim());
        }
        const arpeggio: string = text(element, "Arpeggio");
        const properties: Element[] = children(child(element, "Properties"));
        const brush: string = arpeggio || text(property(properties, "Brush"), "Direction");
        if (brush) {
            beat.brush = brush === "Up" ? "up" : "down";
            beat.isArpeggio = arpeggio !== "";
        }
        const pickStroke: string = text(property(properties, "PickStroke"), "Direction");
        if (pickStroke === "Up" || pickStroke === "Down") {
            beat.pickStroke = pickStroke === "Up" ? "up" : "down";
        }
        beat.hasVibratoBar = property(properties, "VibratoWTremBar") !== undefined;
        const whammy: Element = child(element, "Whammy");
        beat.whammy = whammy
            ? curve((name: string) => parseFloat(whammy.getAttribute(name.charAt(0).toLowerCase() + name.slice(1))))
            : curve((name: string) => parseFloat(text(property(properties, "WhammyBar" + name), "Float")));

        for (const id of ids(text(element, "Notes"))) {
            const noteElement: Element = this.notes.get(id);
            if (noteElement) {
                beat.notes.push(this.readNote(noteElement, staff));
            }
        }
        return beat;
    }

    private readNote(element: Element, staff: GpStaff): GpNote {
        const note: GpNote = createNote();
        const properties: Element[] = children(child(element, "Properties"));
        const number: (name: string, type: string) => number = (name: string, type: string) =>
            parseInt(text(property(properties, name), type), 10);
        const isEnabled: (name: string) => boolean = (name: string) => child(property(properties, name), "Enable") !== undefined;

        const fret: number = number("Fret", "Fret");
        if (!isNaN(fret)) {
            note.fret = fret;
            note.string = staff.tuning.length - number("String", "String"); // the file counts from the lowest one, from 0
        }
        if (this.track.isPercussion) {
            note.key = this.drumKey(element, properties);
        } else if (note.string > 0 && staff.tuning.length > 0) {
            note.key = staff.tuning[note.string - 1] + staff.capo + note.fret;
        } else {
            note.string = 0;
            const octave: number = number("Octave", "Number");
            const midi: number = number("Midi", "Number");
            note.key = !isNaN(octave) ? octave * 12 + (number("Tone", "Step") || 0) : midi || 0;
        }
        const pitch: Element = child(property(properties, "TransposedPitch") ?? property(properties, "ConcertPitch"), "Pitch");
        const step: string = text(pitch, "Step");
        const alter: number = ACCIDENTALS[text(pitch, "Accidental")];
        if (step && alter !== undefined) {
            note.spelling = { step, alter };
        }

        note.isTieEnd = child(element, "Tie")?.getAttribute("destination") === "true";
        note.isDead = isEnabled("Muted");
        note.isPalmMuted = isEnabled("PalmMuted");
        note.isHammerOrigin = isEnabled("HopoOrigin");
        note.isGhost = text(element, "AntiAccent").toLowerCase() === "normal";
        note.isLetRing = child(element, "LetRing") !== undefined;
        note.hasVibrato = child(element, "Vibrato") !== undefined;
        note.hasTrill = child(element, "Trill") !== undefined;
        const accents: number = parseInt(text(element, "Accent"), 10) || 0; // a bit for each
        note.isStaccato = (accents & 0x01) !== 0;
        if (accents & 0x04) {
            note.accent = "heavy";
        } else if (accents & 0x08) {
            note.accent = "normal";
        } else if (accents & 0x10) {
            note.accent = "tenuto";
        }
        setSlides(note, number("Slide", "Flags") || 0);
        note.bend = curve((name: string) => parseFloat(text(property(properties, "Bend" + name), "Float")));
        note.harmonic = this.readHarmonic(properties);
        return note;
    }

    private readHarmonic(properties: Element[]): GpHarmonic {
        const type: string = text(property(properties, "HarmonicType"), "HType").toLowerCase();
        const fret: number = parseFloat(text(property(properties, "HarmonicFret"), "HFret"));
        const types: { [name: string]: GpHarmonic["type"] } = {
            "natural": "natural", "artificial": "artificial", "pinch": "pinch", "tap": "tap", "semi": "semi", "feedback": "pinch"
        };
        return types[type] ? { type: types[type], fret: isNaN(fret) ? 12 : fret } : undefined;
    }

    private drumKey(element: Element, properties: Element[]): number {
        const drum: number = parseInt(text(property(properties, "Element"), "Element"), 10);
        if (!isNaN(drum)) {
            const variation: number = parseInt(text(property(properties, "Variation"), "Variation"), 10) || 0;
            return DRUMS[drum]?.[variation] ?? DRUMS[1][0];
        }
        const articulation: number = parseInt(text(element, "InstrumentArticulation"), 10);
        const midi: number = parseInt(text(property(properties, "Midi"), "Number"), 10);
        return this.drums[articulation] ?? (isNaN(midi) ? articulation || DRUMS[1][0] : midi);
    }
}

/** The points of a bend, or of the whammy bar: the file has its origin, its destination, and a level part between them. */
function curve(value: (name: string) => number): GpBendPoint[] {
    const origin: number = value("OriginValue") || 0;
    const destination: number = value("DestinationValue") || 0;
    const middleValue: number = value("MiddleValue");
    const middle: number = isNaN(middleValue) ? (origin + destination) / 2 : middleValue;
    if (origin === 0 && middle === 0 && destination === 0) {
        return [];
    }
    const offset: (name: string, byDefault: number) => number = (name: string, byDefault: number) => {
        const percent: number = value(name);
        return isNaN(percent) ? byDefault : percent;
    };
    const middleOffset: number = offset("MiddleOffset1", 50);
    const points: [number, number][] = [
        [offset("OriginOffset", 0), origin],
        [middleOffset, middle],
        [offset("MiddleOffset2", middleOffset), middle],
        [offset("DestinationOffset", 100), destination]
    ];
    return points.map(([percent, height]: [number, number]): GpBendPoint => (
        { position: percent / 100, semitones: height / BEND_UNITS_PER_SEMITONE }));
}

function readAutomations(parent: Element): Automation[] {
    return children(child(parent, "Automations")).map((element: Element): Automation => ({
        type: text(element, "Type"),
        bar: parseInt(text(element, "Bar"), 10) || 0,
        position: parseFloat(text(element, "Position")) || 0,
        value: text(element, "Value")
    }));
}

/** Guitar Pro 7 and later: the drums of a track, in the order the notes refer to them. */
function drumKeys(track: Element): number[] {
    const keys: number[] = [];
    for (const element of children(child(child(track, "InstrumentSet"), "Elements"))) {
        for (const articulation of children(child(element, "Articulations"))) {
            keys.push(parseInt(text(articulation, "OutputMidiNumber"), 10));
        }
    }
    return keys;
}

function chordNames(track: Element): Map<string, string> {
    const names: Map<string, string> = new Map();
    const owners: Element[] = [track, ...children(child(track, "Staves"))];
    for (const owner of owners) {
        const properties: Element[] = children(child(owner, "Properties"));
        for (const collection of ["DiagramCollection", "ChordCollection"]) {
            for (const item of children(child(property(properties, collection), "Items"))) {
                names.set(item.getAttribute("id"), item.getAttribute("name"));
            }
        }
    }
    return names;
}

/** Guitar Pro 7 and later: the MIDI program is the one of the track's first sound. */
function firstSoundProgram(track: Element): number {
    const sound: Element = children(child(track, "Sounds"))[0];
    return parseInt(text(child(sound, "MIDI"), "Program"), 10) || 0;
}

function children(element: Element): Element[] {
    return element ? Array.from(element.children) : [];
}

function child(element: Element, name: string): Element {
    return children(element).find((candidate: Element) => candidate.nodeName === name);
}

/** The text of a child element, "" without one. */
function text(element: Element, name: string): string {
    return child(element, name)?.textContent.trim() ?? "";
}

function property(properties: Element[], name: string): Element {
    return properties.find((candidate: Element) => candidate.getAttribute("name") === name);
}

function ids(list: string): string[] {
    return list.split(/\s+/).filter((id: string) => id !== "");
}
