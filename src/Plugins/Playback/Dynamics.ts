import { Fraction } from "../../Common/DataObjects/Fraction";
import { Instrument } from "../../MusicalScore/Instrument";
import { MusicSheet } from "../../MusicalScore/MusicSheet";
import { ContDynamicEnum, ContinuousDynamicExpression } from "../../MusicalScore/VoiceData/Expressions/ContinuousExpressions/ContinuousDynamicExpression";
import { MultiExpression } from "../../MusicalScore/VoiceData/Expressions/MultiExpression";

/** Of a note without a dynamic before it: between mp and mf. */
const DEFAULT_LOUDNESS: number = 0.6;
/** How much a hairpin changes, if no dynamic after it says where it leads. */
const HAIRPIN_CHANGE: number = 0.15;

interface Mark {
    time: number;
    loudness: number;
}

interface Hairpin {
    start: number;
    end: number;
    isCrescendo: boolean;
}

/**
 * How loud an instrument plays at each place of the sheet, from its dynamics and hairpins. Those of one staff are for all staves
 * of the instrument: a piano's are written once, between its two.
 */
export class Dynamics {
    constructor(sheet: MusicSheet, instrument: Instrument) {
        for (const measure of sheet.SourceMeasures) {
            for (const staff of instrument.Staves) {
                for (const expression of measure.StaffLinkedExpressions[staff.idInMusicSheet] ?? []) {
                    this.add(expression);
                }
            }
        }
        this.marks.sort((a: Mark, b: Mark) => a.time - b.time);
        this.hairpins.sort((a: Hairpin, b: Hairpin) => a.start - b.start);
    }

    private readonly marks: Mark[] = [];
    private readonly hairpins: Hairpin[] = [];

    /** From 0 to 1. A hairpin leads from one loudness to another, which stays until the next dynamic or hairpin. */
    public loudnessAt(timestamp: Fraction): number {
        const time: number = timestamp.RealValue;
        const mark: Mark = this.marks.filter((candidate: Mark) => candidate.time <= time + 0.0001).pop();
        let loudness: number = mark?.loudness ?? DEFAULT_LOUDNESS;
        for (const hairpin of this.hairpins) {
            if (hairpin.start > time || mark && hairpin.start < mark.time - 0.0001) {
                continue;
            }
            const passed: number = Math.min(1, (time - hairpin.start) / (hairpin.end - hairpin.start));
            loudness = loudness * (1 - passed) + this.goalOf(hairpin, loudness) * passed;
        }
        return loudness;
    }

    private add(expression: MultiExpression): void {
        const loudness: number = expression.InstantaneousDynamic?.Volume;
        if (loudness > 0) {
            this.marks.push({ time: expression.AbsoluteTimestamp.RealValue, loudness });
        }
        const hairpin: ContinuousDynamicExpression = expression.StartingContinuousDynamic;
        const start: number = expression.AbsoluteTimestamp.RealValue;
        const end: number = hairpin?.EndMultiExpression?.AbsoluteTimestamp.RealValue;
        if (end > start) {
            this.hairpins.push({ start, end, isCrescendo: hairpin.DynamicType === ContDynamicEnum.crescendo });
        }
    }

    /** The dynamic right after a hairpin, if it goes the hairpin's way. */
    private goalOf(hairpin: Hairpin, from: number): number {
        const next: Mark = this.marks.find((mark: Mark) => mark.time >= hairpin.end - 0.0001 && mark.time <= hairpin.end + 0.25);
        if (next && next.loudness > from === hairpin.isCrescendo) {
            return next.loudness;
        }
        return Math.min(1, Math.max(0.1, from + (hairpin.isCrescendo ? HAIRPIN_CHANGE : -HAIRPIN_CHANGE)));
    }
}
