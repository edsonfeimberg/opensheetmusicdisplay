import { EngravingRules } from "../../MusicalScore/Graphical/EngravingRules";
import { IAfterSheetReadingModule } from "../../MusicalScore/Interfaces/IAfterSheetReadingModule";
import { MusicSheet } from "../../MusicalScore/MusicSheet";
import { GpScore } from "./GpScore";
/** Reads Guitar Pro files, of the versions 3 to 8 (.gp3, .gp4, .gp5, .gpx and .gp). */
export declare class GuitarProReader {
    /**
     * Reads the content of a file.
     * @returns undefined if it isn't a Guitar Pro file.
     */
    static readScore(data: Uint8Array): Promise<GpScore>;
    /**
     * Makes a sheet from what readScore() read.
     * @param path the title of a sheet that has none
     */
    static createMusicSheet(score: GpScore, path: string, rules: EngravingRules, afterSheetReadingModules?: IAfterSheetReadingModule[]): MusicSheet;
}
