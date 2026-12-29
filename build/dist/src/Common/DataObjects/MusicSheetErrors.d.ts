export declare class MusicSheetErrors {
    measureErrors: {
        [n: number]: string[];
    };
    private errors;
    private tempErrors;
    /** The errors that don't belong to a measure, e.g. a part that was skipped. */
    get Errors(): string[];
    finalizeMeasure(measureNumber: number): void;
    pushMeasureError(errorMsg: string): void;
    push(errorMsg: string): void;
}
