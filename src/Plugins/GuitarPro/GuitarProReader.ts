import { EngravingRules } from "../../MusicalScore/Graphical/EngravingRules";
import { IAfterSheetReadingModule } from "../../MusicalScore/Interfaces/IAfterSheetReadingModule";
import { MusicSheet } from "../../MusicalScore/MusicSheet";
import { Gp3To5Reader } from "./Gp3To5Reader";
import { GpFileKind, guitarProFileKind, readScoreFromGpx, readScoreFromZip } from "./GpContainer";
import { GpifReader } from "./GpifReader";
import { GpScore } from "./GpScore";
import { GpSheetBuilder } from "./GpSheetBuilder";

/** Reads Guitar Pro files, of the versions 3 to 8 (.gp3, .gp4, .gp5, .gpx and .gp). */
export class GuitarProReader {
    /**
     * Reads the content of a file.
     * @returns undefined if it isn't a Guitar Pro file.
     */
    public static async readScore(data: Uint8Array): Promise<GpScore> {
        const kind: GpFileKind = guitarProFileKind(data);
        switch (kind) {
            case "binary":
                return new Gp3To5Reader(data).read();
            case "gpx":
                return new GpifReader(readScoreFromGpx(data)).read();
            case "zip": {
                const xml: string = await readScoreFromZip(data);
                return xml ? new GpifReader(xml).read() : undefined;
            }
            default:
                return undefined;
        }
    }

    /**
     * Makes a sheet from what readScore() read.
     * @param path the title of a sheet that has none
     */
    public static createMusicSheet(score: GpScore, path: string, rules: EngravingRules,
                                   afterSheetReadingModules: IAfterSheetReadingModule[] = []): MusicSheet {
        return new GpSheetBuilder(score, rules, afterSheetReadingModules).build(path);
    }
}
