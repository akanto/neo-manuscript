import { afterEach, beforeEach, expect, test } from "bun:test";
import { iterableStreams } from "../view/streams.ts";

const proto = ReadableStream.prototype as unknown as Record<PropertyKey, unknown>;
let saved: { iterator: PropertyDescriptor | undefined; values: PropertyDescriptor | undefined };

// As WebKit has it: streams that `for await` can't go over.
beforeEach(() => {
  saved = { iterator: Object.getOwnPropertyDescriptor(proto, Symbol.asyncIterator), values: Object.getOwnPropertyDescriptor(proto, "values") };
  delete proto[Symbol.asyncIterator];
  delete proto.values;
});
afterEach(() => {
  delete proto[Symbol.asyncIterator];
  delete proto.values;
  if (saved.iterator) Object.defineProperty(proto, Symbol.asyncIterator, saved.iterator);
  if (saved.values) Object.defineProperty(proto, "values", saved.values);
});

const streamOf = (chunks: number[], cancelled?: (reason: unknown) => void) =>
  new ReadableStream<number>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
    cancel: cancelled,
  });

test("for await goes over a stream once streams are made iterable", async () => {
  iterableStreams();
  const seen: number[] = [];
  for await (const chunk of streamOf([1, 2, 3]) as unknown as AsyncIterable<number>) seen.push(chunk);
  expect(seen).toEqual([1, 2, 3]);
});

test("breaking out of the loop cancels the stream and frees it", async () => {
  iterableStreams();
  let reason: unknown = "not cancelled";
  const stream = streamOf([1, 2, 3], (why) => (reason = why));
  for await (const chunk of stream as unknown as AsyncIterable<number>) if (chunk === 1) break;
  expect(reason).toBeUndefined();
  expect(stream.locked).toBe(false);
});

test("its source runs on its own, as in pdf.js's worker", async () => {
  new Function(`(${iterableStreams.toString()})();`)();
  const seen: number[] = [];
  for await (const chunk of streamOf([4, 5]) as unknown as AsyncIterable<number>) seen.push(chunk);
  expect(seen).toEqual([4, 5]);
});
