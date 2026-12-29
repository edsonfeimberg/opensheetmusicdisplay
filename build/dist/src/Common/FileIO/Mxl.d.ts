import { IXmlElement } from "./Xml";
import JSZip from "jszip";
export declare class MXLFile {
    private blob;
    zipFile: JSZip;
    xmlText: string;
    /** Set after tryUnzip(). True if it could be unzipped successfully. */
    unzipSuccessful: boolean;
    constructor(blob: Blob);
    /** Try unzipping to see if this is a zip file.
     * This is a separate method so that we don't need to unzip twice to check whether it's a zip file.
     */
    tryUnzip(): Promise<boolean>;
    getXmlString(): Promise<string>;
}
/**
 * Some helper methods to handle MXL files.
 */
export declare class MXLHelper {
    /** Returns the documentElement of MXL data. */
    static MXLtoIXmlElement(data: string): Promise<IXmlElement>;
    /**
     * Returns the text of the score file of an MXL file (a zip archive): the file that META-INF/container.xml names as
     * the rootfile. If the container file is missing or names no file of the archive (e.g. a MusicXML file that was
     * zipped by hand), the first .musicxml file of the archive is read instead, or else its first .xml file, with a warning.
     * Rejects with an Error that says what is missing if the archive has no such file either.
     */
    static jszipToXMLstring(zip: JSZip): Promise<string>;
    static MXLtoXMLstring(data: string | Blob): Promise<string>;
}
