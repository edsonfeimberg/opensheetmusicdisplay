import { OpenSheetMusicDisplay } from "../../../src/OpenSheetMusicDisplay/OpenSheetMusicDisplay";
import { TieTypes } from "../../../src/Common/Enums";
import { MusicSheet } from "../../../src/MusicalScore/MusicSheet";
import { MusicPartManagerIterator } from "../../../src/MusicalScore/MusicParts/MusicPartManagerIterator";
import { SourceMeasure } from "../../../src/MusicalScore/VoiceData/SourceMeasure";
import { Note } from "../../../src/MusicalScore/VoiceData/Note";
import { NoteHeadShape } from "../../../src/MusicalScore/VoiceData/Notehead";
import { TabNote } from "../../../src/MusicalScore/VoiceData/TabNote";
import { createNote, GpBeat, GpNote, GpScore, GuitarProReader, soundingKey } from "../../../src/Plugins/GuitarPro";
import { harmonicFret } from "../../../src/Plugins/GuitarPro/TabTechniques";
import { TestUtils } from "../../Util/TestUtils";
import { createGp5, createGp7, GUITAR_GPIF } from "../../Util/GuitarProTestFiles";

async function load(data: Uint8Array): Promise<OpenSheetMusicDisplay> {
    const osmd: OpenSheetMusicDisplay = TestUtils.createOpenSheetMusicDisplay(TestUtils.getDivElement(document));
    await osmd.load(new Blob([data as BlobPart]));
    osmd.render();
    return osmd;
}

/** The notes of a staff in a measure, one after another. */
function notesOf(measure: SourceMeasure, staffIndex: number): Note[] {
    return measure.getEntriesPerStaff(staffIndex).flatMap(entry => entry.VoiceEntries.flatMap(voiceEntry => voiceEntry.Notes));
}

function midiKey(note: Note): number {
    return note.halfTone + 12;
}

describe("GuitarProReader", () => {
    it("reads Guitar Pro 5", async () => {
        const score: GpScore = await GuitarProReader.readScore(createGp5());

        expect(score.title).to.equal("Title");
        expect(score.music).to.equal("Music");
        expect(score.masterBars[0].tempos).to.deep.equal([{ position: 0, bpm: 90, isHidden: false }]);
        expect(score.masterBars[0].repeatCount).to.equal(2);
        expect(score.masterBars[0].key).to.equal(1);
        const beats: GpBeat[] = score.tracks[0].staves[0].bars[0].voices[0];
        expect(beats.map((beat: GpBeat) => beat.notes[0].fret)).to.deep.equal([5, 7, 2, 0, 0, 0]);
        expect(beats.map((beat: GpBeat) => beat.isGrace)).to.deep.equal([false, false, true, false, false, false]);
        expect(beats[0].notes[0].key, "a D on the G string with the capo at fret 2").to.equal(55 + 2 + 5);
        expect(beats[0].notes[0].isHammerOrigin).to.equal(true);
        expect(beats[1].notes[0].bend[1].semitones).to.equal(2);
        expect(beats[2].notes[0].isHammerOrigin, "the grace note is hammered on from").to.equal(true);
        expect(beats[3].tuplet).to.deep.equal({ actual: 3, normal: 2 });
    });

    it("makes a sheet with a staff of notes and one of fret numbers", async () => {
        const sheet: MusicSheet = (await load(createGp5())).Sheet;
        const measure: SourceMeasure = sheet.SourceMeasures[0];

        expect(sheet.TitleString).to.equal("Title");
        expect(sheet.Instruments[0].Staves.map(staff => staff.isTab)).to.deep.equal([false, true]);
        expect(measure.Duration.RealValue).to.equal(1);
        expect(notesOf(measure, 0).map(midiKey)).to.deep.equal([62, 64, 59, 57, 57, 57]);
        const frets: TabNote[] = notesOf(measure, 1) as TabNote[];
        expect(frets[0].NoteTie.Type).to.equal(TieTypes.HAMMERON);
        expect(frets[1].BendArray).to.deep.equal([{ bendalter: 2, direction: "up" }]);
        const triplet: Note[] = notesOf(measure, 0).slice(3);
        expect(triplet.every((note: Note) => note.NoteTuplet === triplet[0].NoteTuplet && note.NoteTuplet !== undefined)).to.equal(true);
        expect(notesOf(measure, 0)[0].ParentVoiceEntry.LyricsEntries.getValue("1").Text).to.equal("A");
    });

    it("plays repeats, and each note once though it is on two staves", async () => {
        const iterator: MusicPartManagerIterator = (await load(createGp5())).Sheet.MusicPartManager.getIterator();
        let notes: number = 0;
        while (!iterator.EndReached) {
            for (const entry of iterator.CurrentAudibleVoiceEntries()) {
                notes += entry.IsGrace ? 0 : entry.Notes.length;
            }
            iterator.moveToNext();
        }
        expect(notes).to.equal(2 * 5);
    });

    it("reads Guitar Pro 7", async () => {
        const osmd: OpenSheetMusicDisplay = await load(await createGp7(GUITAR_GPIF));
        const [first, second]: SourceMeasure[] = osmd.Sheet.SourceMeasures;

        expect(first.TempoInBPM, "80 dotted quarters").to.equal(120);
        expect(first.rehearsalExpression.label).to.equal("A Verse");
        const [harmonic, tied]: Note[] = notesOf(first, 0);
        expect(harmonic.Notehead.Shape).to.equal(NoteHeadShape.DIAMOND);
        expect(midiKey(harmonic), "it sounds an octave over the open string with the capo").to.equal(64 + 2 + 12);
        const [tieEnd, dead]: Note[] = notesOf(second, 0);
        expect(tied.NoteTie.Notes).to.deep.equal([tied, tieEnd]);
        expect(dead.Notehead.Shape).to.equal(NoteHeadShape.X);
        expect((notesOf(second, 1)[0] as TabNote).FretParentheses, "the tied note is shown again in the new bar").to.equal(true);
        expect(osmd.Sheet.Repetitions.length).to.equal(1);
        expect(osmd.Sheet.Repetitions[0].UserNumberOfRepetitions).to.equal(2);
    });

    it("finds the pitch of harmonics", () => {
        const note: GpNote = { ...createNote(), fret: 2, key: 57 }; // on an open string of 55
        const keyAt: (type: "natural" | "tap", fret: number) => number = (type: "natural" | "tap", fret: number) =>
            soundingKey({ ...note, harmonic: { type, fret } });

        expect(soundingKey(note)).to.equal(57);
        expect(keyAt("natural", 12)).to.equal(55 + 12);
        expect(keyAt("natural", 7)).to.equal(55 + 19);
        expect(keyAt("natural", 5)).to.equal(55 + 24);
        expect(keyAt("natural", 2.4), "three octaves").to.equal(55 + 36);
        expect(keyAt("natural", 2), "the same node").to.equal(55 + 36);
        expect(keyAt("natural", 3.2)).to.equal(55 + 31);
        expect(keyAt("tap", 12), "over the fretted note").to.equal(57 + 12);
    });

    it("writes harmonics in a tablature", () => {
        expect(harmonicFret(7, { type: "natural", fret: 7 })).to.equal("<7>");
        expect(harmonicFret(2, { type: "natural", fret: 2.4 })).to.equal("<2.4>");
        expect(harmonicFret(0, { type: "semi", fret: 12 }), "the open string is held, not the harmonic alone").to.equal("0 <12>");
        expect(harmonicFret(5, { type: "artificial", fret: 12 })).to.equal("5 <17>");
    });

    it("leaves other files to the MusicXML reader", async () => {
        const mxl: Uint8Array = await createGp7(GUITAR_GPIF.replace("GPIF", "other"));
        expect(await GuitarProReader.readScore(new TextEncoder().encode("<score-partwise/>"))).to.equal(undefined);
        const osmd: OpenSheetMusicDisplay = TestUtils.createOpenSheetMusicDisplay(TestUtils.getDivElement(document));
        const helloWorld: string = new XMLSerializer().serializeToString(TestUtils.getScore("HelloWorld.xml"));
        await osmd.load(new Blob([helloWorld]));
        expect(osmd.Sheet.SourceMeasures.length).to.be.greaterThan(0);
        let error: Error;
        await osmd.load(new Blob([mxl as BlobPart])).catch((e: Error) => { error = e; });
        expect(error.message).to.contain("valid score");
    });
});
