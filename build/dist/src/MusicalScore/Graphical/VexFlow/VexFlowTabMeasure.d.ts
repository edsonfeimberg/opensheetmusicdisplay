import Vex from "vexflow";
import { Staff } from "../../VoiceData/Staff";
import { SourceMeasure } from "../../VoiceData/SourceMeasure";
import { VexFlowMeasure } from "./VexFlowMeasure";
import { StaffLine } from "../StaffLine";
import { ClefInstruction } from "../../VoiceData/Instructions/ClefInstruction";
export declare class VexFlowTabMeasure extends VexFlowMeasure {
    multiRestElement: any;
    constructor(staff: Staff, sourceMeasure?: SourceMeasure, staffLine?: StaffLine);
    /**
     * Reset all the geometric values and parameters of this measure and put it in an initialized state.
     * This is needed to evaluate a measure a second time by system builder.
     */
    resetLayout(): void;
    graphicalMeasureCreatedCalculations(): void;
    /** Whether a visible single-note bend has MuseScore's hidden-fret endpoint at the bent pitch. */
    private isHiddenBendEnd;
    /** After a hidden bend endpoint, whether its release returns to the original string, fret and pitch. */
    private isMatchingReleaseEnd;
    /** Connects only adjacent, single-note gestures within this measure and voice. A hidden fret identifies
     *  a bend endpoint; parentheses alone do not imply a continuation or change a note's attack. */
    private configureBendSpans;
    addClefAtBegin(clef: ClefInstruction): void;
    draw(ctx: Vex.IRenderContext): void;
    /**
     * Gives the box behind each fret number, which interrupts the string line, the current page background color
     * (EngravingRules.PageBackgroundColor, if UsePageBackgroundColorForTabNotes), read by TabNote.draw() in the VexFlowPatch.
     * VexFlowConverter.CreateTabNote() sets the color of the time the note was created: this follows a later change, e.g.
     * osmd.setOptions({darkMode: true}) or pageBackgroundColor after load(), which render() applies without creating the notes anew.
     */
    private updateTabNoteBackgroundColors;
}
