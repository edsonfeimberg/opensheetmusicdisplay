import { GpTrack } from "./GpScore";
/**
 * Gives the syllables of the track's lyrics to its beats: to each one that has a note starting in it, in the first voice.
 * In the text, a space or a line break ends a word and a hyphen a syllable, a plus joins two words under one note, and what is
 * in square brackets is a comment. A syllable that goes on keeps its hyphen.
 */
export declare function giveLyricsToBeats(track: GpTrack): void;
