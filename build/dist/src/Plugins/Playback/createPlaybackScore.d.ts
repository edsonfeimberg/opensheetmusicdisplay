import { MusicSheet } from "../../MusicalScore/MusicSheet";
import { PlaybackScore } from "./PlaybackScore";
/** Reads what a player needs from a sheet: the notes as they sound, with repeats and jumps, dynamics, and the tempos. */
export declare function createPlaybackScore(sheet: MusicSheet): PlaybackScore;
