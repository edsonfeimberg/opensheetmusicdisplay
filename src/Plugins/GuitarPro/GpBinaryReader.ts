/** Reads the values Guitar Pro 3 to 5 files are made of. Numbers are little-endian. */
export class GpBinaryReader {
    constructor(data: Uint8Array) {
        this.data = data;
        this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    }

    private readonly data: Uint8Array;
    private readonly view: DataView;
    private readonly decoder: TextDecoder = new TextDecoder("windows-1252");
    private position: number = 0;

    public get IsAtEnd(): boolean {
        return this.position >= this.data.length;
    }

    public skip(bytes: number): void {
        this.position += bytes;
    }

    public byte(): number {
        return this.view.getUint8(this.advance(1));
    }

    public signedByte(): number {
        return this.view.getInt8(this.advance(1));
    }

    public bool(): boolean {
        return this.byte() !== 0;
    }

    public short(): number {
        return this.view.getInt16(this.advance(2), true);
    }

    public int(): number {
        return this.view.getInt32(this.advance(4), true);
    }

    public double(): number {
        return this.view.getFloat64(this.advance(8), true);
    }

    /** A text with its length in one byte, in a field of a fixed size. */
    public byteSizeString(fieldSize: number): string {
        const length: number = this.byte();
        const start: number = this.advance(fieldSize);
        return this.text(start, Math.min(length, fieldSize));
    }

    /** A text with its length as a number. */
    public intSizeString(): string {
        const length: number = Math.max(0, this.int());
        return this.text(this.advance(length), length);
    }

    /** A text with the size of its field as a number, then its length in one byte. */
    public intByteSizeString(): string {
        const fieldSize: number = this.int() - 1;
        return fieldSize < 0 ? "" : this.byteSizeString(fieldSize);
    }

    private text(start: number, length: number): string {
        return this.decoder.decode(this.data.subarray(start, start + length));
    }

    /** Moves over the bytes to read, and returns where they start. */
    private advance(bytes: number): number {
        const start: number = this.position;
        if (start + bytes > this.data.length) {
            throw new Error(`Guitar Pro: the file ends at byte ${this.data.length}, inside of a value`);
        }
        this.position = start + bytes;
        return start;
    }
}
