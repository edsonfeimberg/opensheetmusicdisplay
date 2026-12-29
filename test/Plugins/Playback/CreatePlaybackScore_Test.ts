import { OpenSheetMusicDisplay } from "../../../src/OpenSheetMusicDisplay/OpenSheetMusicDisplay";
import { createPlaybackScore, PlaybackMeasure, PlaybackNote, PlaybackScore } from "../../../src/Plugins/Playback";
import { TestUtils } from "../../Util/TestUtils";
import { createGp5 } from "../../Util/GuitarProTestFiles";

async function playbackOf(content: string | Blob): Promise<PlaybackScore> {
    const osmd: OpenSheetMusicDisplay = TestUtils.createOpenSheetMusicDisplay(TestUtils.getDivElement(document));
    await osmd.load(content);
    return createPlaybackScore(osmd.Sheet);
}

function xml(measures: string): string {
    return `<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Flute</part-name>
        <score-instrument id="I1"><instrument-name>Flute</instrument-name></score-instrument>
        <midi-instrument id="I1"><midi-program>74</midi-program></midi-instrument></score-part></part-list>
        <part id="P1">${measures}</part></score-partwise>`;
}

function note(step: string, duration: number, more: string = "", before: string = ""): string {
    return `<note>${before}<pitch><step>${step}</step><octave>4</octave></pitch><duration>${duration}</duration>${more}</note>`;
}

const ATTRIBUTES: string = "<attributes><divisions>2</divisions><time><beats>2</beats><beat-type>4</beat-type></time></attributes>";

describe("createPlaybackScore", () => {
    it("follows repeats, and gives each note once though a tablature has it too", async () => {
        const score: PlaybackScore = await playbackOf(new Blob([createGp5() as BlobPart]));

        expect(score.instruments).to.deep.equal([{ name: "Guitar", program: 25, isPercussion: false, volume: 1 }]);
        expect(score.tempos).to.deep.equal([{ beat: 0, bpm: 90 }]);
        expect(score.measures.map((measure: PlaybackMeasure) => [measure.index, measure.beat])).to.deep.equal([[0, 0], [0, 4]]);
        expect(score.length).to.equal(8);
        const keys: number[] = [62, 64, 59, 57, 57, 57]; // with a grace note, the 59
        expect(score.notes.map((played: PlaybackNote) => played.key)).to.deep.equal([...keys, ...keys]);
    });

    it("joins tied notes, shortens staccato ones, and takes the time of a grace note from its main note", async () => {
        const grace: string = "<note><grace/><pitch><step>D</step><octave>4</octave></pitch><type>eighth</type></note>";
        const score: PlaybackScore = await playbackOf(xml(
            `<measure number="1">${ATTRIBUTES}${note("C", 2)}
             ${note("E", 2, "<tie type=\"start\"/><notations><tied type=\"start\"/></notations>")}</measure>
             <measure number="2">${note("E", 2, "<tie type=\"stop\"/><notations><tied type=\"stop\"/></notations>")}
             ${note("G", 1, "<notations><articulations><staccato/></articulations></notations>")}${grace}${note("C", 1)}</measure>`));

        const [, tied, staccato, graceNote, main]: PlaybackNote[] = score.notes;
        expect(score.notes.length).to.equal(5);
        expect([tied.beat, tied.length]).to.deep.equal([1, 2]);
        expect(staccato.length).to.equal(0.25);
        expect(graceNote.beat).to.equal(3.5);
        expect(main.beat).to.equal(3.5 + graceNote.length);
        expect(main.beat + main.length).to.equal(4);
    });

    it("takes the loudness from the dynamics", async () => {
        const dynamic: (name: string) => string = (name: string) =>
            `<direction><direction-type><dynamics><${name}/></dynamics></direction-type></direction>`;
        const wedge: (type: string) => string = (type: string) =>
            `<direction><direction-type><wedge type="${type}"/></direction-type></direction>`;
        const score: PlaybackScore = await playbackOf(xml(
            `<measure number="1">${ATTRIBUTES}${dynamic("p")}${wedge("crescendo")}${note("C", 1)}${note("C", 1)}${note("C", 1)}${note("C", 1)}
             ${wedge("stop")}</measure><measure number="2">${dynamic("ff")}${note("C", 4)}</measure>`));

        const loudness: number[] = score.notes.map((played: PlaybackNote) => played.loudness);
        expect(loudness[0]).to.be.greaterThan(0);
        expect(loudness[4]).to.be.greaterThan(loudness[0] * 1.5);
        expect(loudness, "it grows from note to note").to.deep.equal(loudness.slice().sort((a: number, b: number) => a - b));
        expect(new Set(loudness).size, "the last note of the hairpin is ff already").to.equal(4);
    });
});
