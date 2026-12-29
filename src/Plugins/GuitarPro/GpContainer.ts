/* eslint-disable no-bitwise -- the file is compressed bit by bit */
import JSZip from "jszip";

/** The score of a Guitar Pro 6, 7 or 8 file is an XML text, "score.gpif", in an archive. */
const SCORE_FILE: string = "score.gpif";
const SECTOR_SIZE: number = 0x1000;

export type GpFileKind = "binary" | "gpx" | "zip";

/**
 * Tells the kinds of Guitar Pro files apart by how they start. Undefined: not a Guitar Pro file.
 * A zip archive can be something else, e.g. a compressed MusicXML: see readScoreFromZip().
 */
export function guitarProFileKind(data: Uint8Array): GpFileKind {
    const start: string = String.fromCharCode(...data.subarray(0, 24));
    if (start.startsWith("BCFZ") || start.startsWith("BCFS")) {
        return "gpx";
    }
    if (start.startsWith("PK\x03\x04")) {
        return "zip";
    }
    return start.includes("GUITAR PRO") || start.includes("GP 5.") ? "binary" : undefined;
}

/** The XML of a Guitar Pro 7 or 8 file. Undefined if the archive is something else. */
export async function readScoreFromZip(data: Uint8Array): Promise<string> {
    const zip: JSZip = await JSZip.loadAsync(data);
    return zip.file("Content/" + SCORE_FILE)?.async("text");
}

/** The XML of a Guitar Pro 6 file. */
export function readScoreFromGpx(data: Uint8Array): string {
    const isCompressed: boolean = data[3] === "Z".charCodeAt(0);
    const disk: Uint8Array = isCompressed ? decompress(data) : data;
    return new TextDecoder("utf-8").decode(findFile(disk.subarray(4), SCORE_FILE));
}

/**
 * The compression of Guitar Pro 6: a bit says whether bytes follow, or where in the last ones to copy them from.
 *
 * Based on the Rust crate guitarpro (https://github.com/slundi/guitarpro), MIT licensed, see LICENSE-guitarpro.
 */
function decompress(data: Uint8Array): Uint8Array {
    const length: number = new DataView(data.buffer, data.byteOffset).getInt32(4, true);
    const output: Uint8Array = new Uint8Array(length);
    let written: number = 0;
    let bit: number = 8 * 8;
    const readBit: () => number = () => {
        const value: number = (data[bit >> 3] >> (7 - (bit & 7))) & 1;
        bit++;
        return value;
    };
    const readBits: (count: number) => number = (count: number) => {
        let value: number = 0;
        for (let i: number = 0; i < count; i++) {
            value = (value << 1) | readBit();
        }
        return value;
    };
    const readBitsReversed: (count: number) => number = (count: number) => {
        let value: number = 0;
        for (let i: number = 0; i < count; i++) {
            value |= readBit() << i;
        }
        return value;
    };

    while (written < length && bit >> 3 < data.length) {
        if (readBit() === 1) {
            const wordSize: number = readBits(4);
            const offset: number = readBitsReversed(wordSize);
            const size: number = readBitsReversed(wordSize);
            if (offset === 0 || offset > written) {
                throw new Error("Guitar Pro: the file is damaged");
            }
            const source: number = written - offset;
            for (let i: number = 0; i < size && written < length; i++) {
                output[written++] = output[source + i % offset];
            }
        } else {
            const size: number = readBitsReversed(2);
            for (let i: number = 0; i < size && written < length; i++) {
                output[written++] = readBits(8);
            }
        }
    }
    return output.subarray(0, written);
}

/** Finds a file in the disk image a Guitar Pro 6 file is: sectors, of which those of type 2 describe a file. */
function findFile(disk: Uint8Array, name: string): Uint8Array {
    const view: DataView = new DataView(disk.buffer, disk.byteOffset, disk.byteLength);
    for (let entry: number = SECTOR_SIZE; entry + SECTOR_SIZE <= disk.length; entry += SECTOR_SIZE) {
        if (view.getInt32(entry, true) !== 2) {
            continue;
        }
        let entryName: string = "";
        for (let i: number = entry + 4; i < entry + 4 + 127 && disk[i] !== 0; i++) {
            entryName += String.fromCharCode(disk[i]);
        }
        if (entryName !== name) {
            continue;
        }
        const size: number = view.getInt32(entry + 0x8C, true);
        const content: Uint8Array = new Uint8Array(size);
        let written: number = 0;
        for (let slot: number = entry + 0x94; slot < entry + SECTOR_SIZE && written < size; slot += 4) {
            const start: number = view.getInt32(slot, true) * SECTOR_SIZE;
            if (start === 0) {
                break;
            }
            const part: Uint8Array = disk.subarray(start, start + Math.min(SECTOR_SIZE, size - written));
            content.set(part, written);
            written += part.length;
        }
        return content.subarray(0, written);
    }
    throw new Error(`Guitar Pro: the file has no ${name}`);
}
