import JSZip from "jszip";

/** Writes the values Guitar Pro 3 to 5 files are made of. */
class BinaryWriter {
    private readonly bytes: number[] = [];

    public byte(...values: number[]): this {
        // eslint-disable-next-line no-bitwise
        this.bytes.push(...values.map((value: number) => value & 0xFF));
        return this;
    }

    public short(value: number): this {
        return this.byte(value, value >> 8); // eslint-disable-line no-bitwise
    }

    public int(...values: number[]): this {
        for (const value of values) {
            this.short(value).short(value >> 16); // eslint-disable-line no-bitwise
        }
        return this;
    }

    public zeros(count: number): this {
        return this.byte(...new Array(count).fill(0));
    }

    /** A text in a field of a fixed size. */
    public field(text: string, size: number): this {
        return this.byte(text.length, ...toBytes(text)).zeros(size - text.length);
    }

    public text(text: string): this {
        return this.int(text.length + 1).field(text, text.length);
    }

    public get Data(): Uint8Array {
        return new Uint8Array(this.bytes);
    }
}

function toBytes(text: string): number[] {
    return Array.from(text, (character: string) => character.charCodeAt(0));
}

/**
 * A Guitar Pro 5.10 file of one guitar with a capo at fret 2, and one 4/4 bar, played twice: a fret 5 on the third string hammered on to a 7, the 7
 * bent by a whole tone, and a quarter triplet of the open string with a grace note before its first note.
 */
export function createGp5(): Uint8Array {
    const file: BinaryWriter = new BinaryWriter();
    file.field("FICHIER GUITAR PRO v5.10", 30);
    file.text("Title").text("Subtitle").text("Artist").text("Album").text("Words").text("Music").text("Copyright").text("").text("");
    file.int(0); // notice
    file.int(1).int(1, 4, 0x656C2D41, 1, 0, 1, 0, 1, 0, 1, 0); // lyrics "A-le" for track 1
    file.zeros(4 + 4 + 11); // master volume and equalizer
    file.zeros(7 * 4 + 2);
    file.int(...new Array(10).fill(0)); // page texts
    file.int(0).int(90).byte(0).byte(0).int(0); // tempo, its name, whether it's hidden, key, octave
    for (let channel: number = 0; channel < 64; channel++) {
        file.int(25).byte(16).zeros(7);
    }
    for (let direction: number = 0; direction < 19; direction++) {
        file.short(-1);
    }
    file.int(0); // reverb
    file.int(1, 1); // bars and tracks
    file.byte(0x01 | 0x02 | 0x04 | 0x08 | 0x40, 4, 4, 2, 1, 0, 2, 2, 2, 2, 0, 0); // eslint-disable-line no-bitwise
    file.byte(0, 0x08).field("Guitar", 40).int(6, 64, 59, 55, 50, 45, 40, 0, 1, 1, 2, 24, 2).zeros(4);
    file.byte(0x03).zeros(48).text("").text("");
    file.byte(0); // after the tracks

    file.int(5); // beats of the first voice
    file.byte(0x00, 0, 0x10, 0x20 | 0x08, 1, 5, 0, 0x02, 0).short(0); // eslint-disable-line no-bitwise
    file.byte(0x00, 0, 0x10, 0x20 | 0x08, 1, 7, 0, 0x01, 0, 1).int(100, 2, 0, 0).byte(0).int(60, 100).byte(0).short(0); // eslint-disable-line no-bitwise
    file.byte(0x20, 0).int(3).byte(0x10, 0x20 | 0x08, 1, 0, 0, 0x10, 0, 2, 6, 3, 3, 0).short(0); // eslint-disable-line no-bitwise
    file.byte(0x20, 0).int(3).byte(0x10, 0x20, 1, 0, 0).short(0);
    file.byte(0x20, 0).int(3).byte(0x10, 0x20, 1, 0, 0).short(0);
    file.int(1).byte(0x40, 0, -2, 0).short(0); // the second voice is empty
    file.byte(0); // line break
    return file.Data;
}

/** Puts a score into the archive that Guitar Pro 7 files are. */
export async function createGp7(gpif: string): Promise<Uint8Array> {
    const zip: JSZip = new JSZip();
    zip.file("Content/score.gpif", gpif);
    return zip.generateAsync({ type: "uint8array" });
}

/**
 * Two bars of a guitar. The first one: a natural harmonic at fret 12, and a note at fret 3 tied over the bar line.
 * The second one, an ending for the first pass: the tied note, a dead one, and a palm muted chord.
 */
export const GUITAR_GPIF: string = `<?xml version="1.0" encoding="utf-8"?><GPIF>
<Score><Title><![CDATA[Two bars]]></Title><Music>Someone</Music></Score>
<MasterTrack><Automations><Automation><Type>Tempo</Type><Bar>0</Bar><Position>0</Position><Value>80 3</Value></Automation></Automations></MasterTrack>
<Tracks><Track id="0"><Name>Guitar</Name><GeneralMidi><Program>24</Program><PrimaryChannel>0</PrimaryChannel></GeneralMidi>
<Transpose><Chromatic>0</Chromatic><Octave>-1</Octave></Transpose>
<Staves><Staff><Properties><Property name="Tuning"><Pitches>40 45 50 55 59 64</Pitches></Property>
<Property name="CapoFret"><Fret>2</Fret></Property></Properties></Staff></Staves></Track></Tracks>
<MasterBars>
<MasterBar><Key><AccidentalCount>-3</AccidentalCount><Mode>Major</Mode></Key><Time>2/4</Time><Bars>0</Bars>
<Repeat start="true" end="false" count="0"/><Section><Letter>A</Letter><Text>Verse</Text></Section></MasterBar>
<MasterBar><Key><AccidentalCount>-3</AccidentalCount><Mode>Major</Mode></Key><Time>2/4</Time><Bars>1</Bars>
<Repeat start="false" end="true" count="2"/><AlternateEndings>1</AlternateEndings></MasterBar></MasterBars>
<Bars><Bar id="0"><Clef>G2</Clef><Voices>0 -1 -1 -1</Voices></Bar><Bar id="1"><Clef>G2</Clef><Voices>1 -1 -1 -1</Voices></Bar></Bars>
<Voices><Voice id="0"><Beats>0 1</Beats></Voice><Voice id="1"><Beats>2 3 4</Beats></Voice></Voices>
<Beats>
<Beat id="0"><Dynamic>P</Dynamic><Rhythm ref="0"/><Notes>0</Notes></Beat>
<Beat id="1"><Dynamic>P</Dynamic><Rhythm ref="0"/><Notes>1</Notes></Beat>
<Beat id="2"><Dynamic>P</Dynamic><Rhythm ref="1"/><Notes>2</Notes></Beat>
<Beat id="3"><Dynamic>P</Dynamic><Rhythm ref="1"/><Notes>3</Notes></Beat>
<Beat id="4"><Dynamic>P</Dynamic><Rhythm ref="0"/><Notes>4 5</Notes></Beat></Beats>
<Notes>
<Note id="0"><Properties><Property name="String"><String>5</String></Property><Property name="Fret"><Fret>12</Fret></Property>
<Property name="HarmonicType"><HType>Natural</HType></Property><Property name="HarmonicFret"><HFret>12.0</HFret></Property></Properties></Note>
<Note id="1"><Tie origin="true" destination="false"/><Properties><Property name="String"><String>4</String></Property>
<Property name="Fret"><Fret>3</Fret></Property></Properties></Note>
<Note id="2"><Tie origin="false" destination="true"/><Properties><Property name="String"><String>4</String></Property>
<Property name="Fret"><Fret>3</Fret></Property></Properties></Note>
<Note id="3"><Properties><Property name="String"><String>4</String></Property><Property name="Fret"><Fret>0</Fret></Property>
<Property name="Muted"><Enable/></Property></Properties></Note>
<Note id="4"><Properties><Property name="String"><String>0</String></Property><Property name="Fret"><Fret>0</Fret></Property>
<Property name="PalmMuted"><Enable/></Property></Properties></Note>
<Note id="5"><Properties><Property name="String"><String>1</String></Property><Property name="Fret"><Fret>2</Fret></Property>
<Property name="PalmMuted"><Enable/></Property></Properties></Note></Notes>
<Rhythms><Rhythm id="0"><NoteValue>Quarter</NoteValue></Rhythm><Rhythm id="1"><NoteValue>Eighth</NoteValue></Rhythm></Rhythms></GPIF>`;
