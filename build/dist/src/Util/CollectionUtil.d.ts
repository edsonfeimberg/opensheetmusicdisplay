import { Dictionary } from "typescript-collections";
/**
 * This class implements static methods to perform useful operations on lists, dictionaries, ...
 *
 * Until OSMD 3.0, this file also added last(), contains() and clear() to Array.prototype, for all arrays of the page
 * and of every TypeScript project importing OSMD. A library shouldn't change its host's built-ins, so they are gone.
 * Instead:
 * - `array.last()`: `CollectionUtil.getLastElement(array)` or `array[array.length - 1]`
 * - `array.contains(element)`: `array.includes(element)`
 * - `array.clear()`: `array.length = 0`, JavaScript's way to empty an array in place, and all clear() did. It removes
 *   every element, so that they can be garbage collected, and everyone holding the array sees it empty
 *   (`array = []` would make a new array and leave the old one as it is).
 */
export declare class CollectionUtil {
    static contains2(array: any[], object: any): boolean;
    static last(array: any[]): any;
    /** Array.flat(), introduced in ES2019, polyfilled here to stick with ES2017 target in tsconfig.json.
     *  Performance tests: https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/issues/1299#issuecomment-1399062038
     */
    static flat(array: any[]): any;
    /**
     * Iterates through a dictionary and calls iterationFunction.
     * If iterationFunction returns true the key gets stored.
     * all stored key will finally be removed from the dictionary.
     * @param dict
     * @param iterationFunction
     */
    static removeDictElementIfTrue<S, T, V>(thisPointer: S, dict: Dictionary<T, V>, iterationFunction: (thisPointer: S, key: T, value: V) => boolean): void;
    static getLastElement<T>(array: T[]): T;
    static binarySearch<T>(array: T[], element: T, cmp: (elem1: T, elem2: T) => number, startIndex?: number, endIndex?: number): number;
}
