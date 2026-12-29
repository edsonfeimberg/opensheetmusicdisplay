import { Fraction } from "../../../../Common/DataObjects/Fraction";
import { SourceMeasure } from "../../SourceMeasure";
import { AbstractExpression, PlacementEnum } from "../AbstractExpression";
/**
 * The dashed line that extends a text up to where it stops applying, e.g. "cresc. - - - -" or "rit. - - - -":
 * the MusicXML `<dashes>` element, with type start and stop.
 * It belongs to the expression of its text (see AbstractExpression.Dashes), which it follows on the same line.
 */
export declare class Dashes {
    constructor(textExpression: AbstractExpression, staffNumber: number, numberXml: number, startMeasure: SourceMeasure, startTimestamp: Fraction);
    /** The expression of the text the line follows, e.g. a ContinuousDynamicExpression for "cresc.". */
    TextExpression: AbstractExpression;
    /** The number of the staff in its instrument, starting at 1. */
    StaffNumber: number;
    /** The MusicXML number that pairs the start and the stop of the line. */
    NumberXml: number;
    StartMeasure: SourceMeasure;
    /** The timestamp of the start within StartMeasure. */
    StartTimestamp: Fraction;
    /** The measure of the stop. Undefined as long as no stop was read: such a line isn't drawn. */
    EndMeasure: SourceMeasure;
    /** The timestamp of the stop within EndMeasure: the line ends before the notes at this timestamp. */
    EndTimestamp: Fraction;
    /** The placement of the text and so of the line. */
    get Placement(): PlacementEnum;
    get AbsoluteStartTimestamp(): Fraction;
    /** The absolute timestamp of the stop, undefined as long as no stop was read. */
    get AbsoluteEndTimestamp(): Fraction;
}
