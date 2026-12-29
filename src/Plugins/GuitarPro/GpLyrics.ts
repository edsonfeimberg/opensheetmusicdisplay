import { GpBeat, GpLyricsLine, GpTrack } from "./GpScore";

/**
 * Gives the syllables of the track's lyrics to its beats: to each one that has a note starting in it, in the first voice.
 * In the text, a space or a line break ends a word and a hyphen a syllable, a plus joins two words under one note, and what is
 * in square brackets is a comment. A syllable that goes on keeps its hyphen.
 */
export function giveLyricsToBeats(track: GpTrack): void {
    const bars: GpBeat[][] = track.staves[0]?.bars.map((bar: { voices: GpBeat[][] }): GpBeat[] => bar.voices[0] ?? []) ?? [];
    track.lyrics.forEach((line: GpLyricsLine, lineIndex: number) => {
        const syllables: string[] = splitSyllables(line.text);
        for (const beat of bars.slice(line.startBar).flat()) {
            if (syllables.length === 0) {
                return;
            }
            const startsNote: boolean = !beat.isGrace && beat.notes.some((note: { isTieEnd: boolean }) => !note.isTieEnd);
            if (!startsNote || beat.lyrics?.[lineIndex]) {
                continue;
            }
            beat.lyrics = beat.lyrics ?? [];
            beat.lyrics[lineIndex] = syllables.shift();
        }
    });
}

function splitSyllables(text: string): string[] {
    return text
        .replace(/\[[^\]]*\]/g, "")
        .replace(/-+/g, "- ")
        .split(/\s/)
        .filter((syllable: string, index: number, all: string[]) => syllable !== "" || index < all.length - 1 && all[index - 1] === "")
        .map((syllable: string) => syllable.replace(/\+/g, " ").trim());
}
