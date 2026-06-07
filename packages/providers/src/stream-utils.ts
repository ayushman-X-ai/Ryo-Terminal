import type { StreamTextResult, LanguageModelUsage } from "ai";
import type { StreamChunk } from "./types";

/**
 * Shared utility that iterates over an AI SDK streamText result's fullStream
 * and yields normalized StreamChunks. Extracted to reduce the identical
 * stream‑iteration switch that was duplicated across every provider.
 */
export async function* iterateStream(
  result: StreamTextResult<Record<string, unknown>, any>,
  abortSignal?: AbortSignal,
): AsyncIterable<StreamChunk> {
  for await (const part of result.fullStream) {
    if (abortSignal?.aborted) break;

    switch (part.type) {
      case "text-delta":
        yield { type: "text-delta", textDelta: part.textDelta };
        break;

      case "tool-call":
        yield {
          type: "tool-call",
          toolCallId: part.toolCallId,
          toolName: part.toolName,
          args: part.args as Record<string, unknown>,
        };
        break;

      case "tool-result":
        yield {
          type: "tool-result",
          toolCallId: part.toolCallId,
          toolName: part.toolName,
          result: part.result,
        };
        break;

      case "error":
        yield { type: "error", error: part.error.message };
        break;

      case "finish":
        yield {
          type: "finish",
          finishReason: part.finishReason,
          usage: part.usage as LanguageModelUsage | undefined,
        };
        break;
    }
  }
}
