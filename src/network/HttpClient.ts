import type { GetRequest, HttpRequest, PostRequest } from "./HttpRequest";
import type { HttpResponse } from "./HttpResponse";
import { NetworkError } from "./NetworkError";

const DEFAULT_TIMEOUT_MS = 30_000;

export class HttpClient {
  private readonly activeControllers = new Set<AbortController>();

  get<T>(request: GetRequest): Promise<HttpResponse<T>> {
    return this.send<T>({ ...request, method: "GET" });
  }

  post<T>(request: PostRequest): Promise<HttpResponse<T>> {
    return this.send<T>({ ...request, method: "POST" });
  }

  cancelAll(): void {
    for (const controller of this.activeControllers) {
      controller.abort("cancelled");
    }
  }

  private async send<T>(request: HttpRequest): Promise<HttpResponse<T>> {
    const controller = new AbortController();
    const timeoutMs = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const timeoutId = setTimeout(() => controller.abort("timeout"), timeoutMs);
    const cancelFromExternalSignal = () => controller.abort("cancelled");
    request.signal?.addEventListener("abort", cancelFromExternalSignal, { once: true });
    this.activeControllers.add(controller);
    let streamControlsLifetime = false;
    const cleanup = () => {
      clearTimeout(timeoutId);
      request.signal?.removeEventListener("abort", cancelFromExternalSignal);
      this.activeControllers.delete(controller);
    };

    try {
      if (request.signal?.aborted) {
        controller.abort("cancelled");
      }

      const response = await fetch(request.url, {
        method: request.method,
        headers: createHeaders(request),
        body: request.method === "GET" ? undefined : serializeBody(request.body),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw NetworkError.http(response.status);
      }

      const responseType = request.responseType ?? "json";
      const body = responseType === "stream"
        ? createManagedStream(response, controller, cleanup)
        : await parseBody<T>(response, responseType);
      streamControlsLifetime = responseType === "stream";

      return {
        status: response.status,
        headers: response.headers,
        body: body as T,
        success: true,
      };
    } catch (error) {
      if (error instanceof NetworkError) throw error;
      if (controller.signal.aborted) {
        throw controller.signal.reason === "timeout"
          ? NetworkError.timeout()
          : NetworkError.cancelled();
      }
      throw NetworkError.failure(error);
    } finally {
      if (!streamControlsLifetime) cleanup();
    }
  }
}

function createHeaders(request: HttpRequest): Headers {
  const headers = new Headers(request.headers);
  if (request.authorization) {
    headers.set("Authorization", request.authorization);
  }
  if (request.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
}

function serializeBody(body: unknown): BodyInit | undefined {
  if (body === undefined) return undefined;
  if (
    typeof body === "string" ||
    body instanceof Blob ||
    body instanceof FormData ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body) ||
    body instanceof ReadableStream
  ) {
    return body as BodyInit;
  }
  return JSON.stringify(body);
}

async function parseBody<T>(
  response: Response,
  responseType: "json" | "text",
): Promise<T> {
  if (responseType === "text") return (await response.text()) as T;

  try {
    return (await response.json()) as T;
  } catch (error) {
    throw NetworkError.invalidJson(error);
  }
}

function createManagedStream(
  response: Response,
  controller: AbortController,
  cleanup: () => void,
): ReadableStream<Uint8Array> {
  if (!response.body) throw NetworkError.unexpected("The server returned an empty stream");
  const reader = response.body.getReader();

  return new ReadableStream<Uint8Array>({
    async pull(streamController) {
      try {
        const { value, done } = await reader.read();
        if (done) {
          streamController.close();
          reader.releaseLock();
          cleanup();
          return;
        }
        streamController.enqueue(value);
      } catch (error) {
        const networkError = controller.signal.aborted
          ? controller.signal.reason === "timeout"
            ? NetworkError.timeout()
            : NetworkError.cancelled()
          : NetworkError.failure(error);
        streamController.error(networkError);
        reader.releaseLock();
        cleanup();
      }
    },
    async cancel(reason) {
      controller.abort("cancelled");
      await reader.cancel(reason).catch(() => undefined);
      reader.releaseLock();
      cleanup();
    },
  });
}
