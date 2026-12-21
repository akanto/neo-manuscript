/**
 * Makes ReadableStream async iterable where it isn't, as in WebKit (Safari, and Mirador's frame on macOS). pdf.js reads
 * a page's text, and its worker some data, with `for await` over a stream, which fails there otherwise.
 *
 * It refers to nothing outside itself, so its source can run in pdf.js's worker too.
 */
export function iterableStreams(): void {
  if (typeof ReadableStream === "undefined") return;
  const proto = ReadableStream.prototype as ReadableStream & { values?: unknown; [Symbol.asyncIterator]?: unknown };
  if (typeof proto[Symbol.asyncIterator] === "function") return;
  function values(this: ReadableStream, options?: { preventCancel?: boolean }): AsyncIterableIterator<unknown> {
    const reader = this.getReader();
    const preventCancel = !!options?.preventCancel;
    return {
      async next() {
        try {
          const result = await reader.read();
          if (result.done) reader.releaseLock();
          return result as IteratorResult<unknown>;
        } catch (error) {
          reader.releaseLock();
          throw error;
        }
      },
      async return(value?: unknown) {
        if (preventCancel) reader.releaseLock();
        else {
          const cancelled = reader.cancel(value);
          reader.releaseLock();
          await cancelled;
        }
        return { done: true, value };
      },
      [Symbol.asyncIterator]() {
        return this;
      },
    };
  }
  const property = { value: values, writable: true, configurable: true };
  if (typeof proto.values !== "function") Object.defineProperty(proto, "values", property);
  Object.defineProperty(proto, Symbol.asyncIterator, property);
}
