/** Reads the values Guitar Pro 3 to 5 files are made of. Numbers are little-endian. */
export declare class GpBinaryReader {
    constructor(data: Uint8Array);
    private readonly data;
    private readonly view;
    private readonly decoder;
    private position;
    get IsAtEnd(): boolean;
    skip(bytes: number): void;
    byte(): number;
    signedByte(): number;
    bool(): boolean;
    short(): number;
    int(): number;
    double(): number;
    /** A text with its length in one byte, in a field of a fixed size. */
    byteSizeString(fieldSize: number): string;
    /** A text with its length as a number. */
    intSizeString(): string;
    /** A text with the size of its field as a number, then its length in one byte. */
    intByteSizeString(): string;
    private text;
    /** Moves over the bytes to read, and returns where they start. */
    private advance;
}
