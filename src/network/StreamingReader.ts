import { NetworkError } from "./NetworkError";

const DATA_PREFIX = "data:";
const DONE_MARKER = "[DONE]";

export class StreamingReader {
  async *read(
    stream: ReadableStream<Uint8Array>,
    signal?: AbortSignal,
  ): AsyncIterable<string> {
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const cancelReader = () => {
      void reader.cancel("cancelled").catch(() => undefined);
    };
    signal?.addEventListener("abort", cancelReader, { once: true });

    try {
      while (true) {
        if (signal?.aborted) throw NetworkError.cancelled();
        const { value, done } = await reader.read();
        if (signal?.aborted) throw NetworkError.cancelled();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = done ? "" : (lines.pop() ?? "");

        for (const line of lines) {
          const event = readEventData(line);
          if (event === DONE_MARKER) return;
          if (event !== null) yield event;
        }

        if (done) break;
      }
    } catch (error) {
      if (error instanceof NetworkError) throw error;
      if (signal?.aborted) throw NetworkError.cancelled();
      throw NetworkError.failure(error);
    } finally {
      signal?.removeEventListener("abort", cancelReader);
      await reader.cancel().catch(() => undefined);
      reader.releaseLock();
    }
  }
}

function readEventData(rawLine: string): string | null {
  const line = rawLine.trim();
  if (!line || !line.startsWith(DATA_PREFIX)) return null;
  return line.slice(DATA_PREFIX.length).trim();
}
