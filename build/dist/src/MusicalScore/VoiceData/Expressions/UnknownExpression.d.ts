import { PlacementEnum, AbstractExpression } from "./AbstractExpression";
import { TextAlignmentEnum } from "../../../Common/Enums/TextAlignment";
import { FontStyles } from "../../../Common/Enums/FontStyles";
export declare class UnknownExpression extends AbstractExpression {
    constructor(label: string, placement: PlacementEnum, textAlignment: TextAlignmentEnum, staffNumber: number);
    private label;
    private textAlignment;
    private staffNumber;
    fontStyle: FontStyles;
    /** Undefined for EngravingRules.UnknownTextHeight. */
    fontHeight: number;
    /** Whether the text is a sign of a playing technique, like "let ring": it starts at its note instead of being centered on it,
     *  and is level with the others of its staffline (MusicSheetCalculator.placeTechniqueTexts()). */
    isTechnique: boolean;
    defaultYXml: number;
    get Label(): string;
    get Placement(): PlacementEnum;
    set Placement(value: PlacementEnum);
    get StaffNumber(): number;
    set StaffNumber(value: number);
    get TextAlignment(): TextAlignmentEnum;
}
