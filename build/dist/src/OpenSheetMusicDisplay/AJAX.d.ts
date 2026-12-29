/**
 * Class with helper methods to handle asynchronous JavaScript requests
 */
export declare class AJAX {
    /**
     * Retrieve the content of the file at url
     * @param url
     * @param timeout in milliseconds
     * @param abortSignal the signal of an AbortController. Its abort() cancels the request, and the promise is rejected
     *   with an Error whose name is "AbortError" (like fetch()).
     * @returns {any}
     */
    static ajax(url: string, timeout?: number, abortSignal?: AbortSignal): Promise<string>;
}
