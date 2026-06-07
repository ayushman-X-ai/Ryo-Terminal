/**
 * Generate text embeddings using Ollama's embedding API.
 * Uses the nomic-embed-text model by default.
 *
 * Compatible with Ollama 0.3+ (/api/embed endpoint with `input` field).
 */

const DEFAULT_MODEL = "nomic-embed-text";
const DEFAULT_ENDPOINT = "http://localhost:11434";

export type EmbeddingConfig = {
  model?: string;
  endpoint?: string;
};

export type EmbeddingResponse = {
  embedding: number[];
};

export type EmbedBatchResponse = {
  embeddings: number[][];
};

/**
 * Generate an embedding vector for a single text string.
 * Returns an array of floats (the embedding). The dimension depends
 * on the model — nomic-embed-text produces 768-dimensional vectors.
 */
export async function generateEmbedding(
  text: string,
  config?: EmbeddingConfig,
): Promise<number[]> {
  const endpoint = config?.endpoint ?? DEFAULT_ENDPOINT;
  const model = config?.model ?? DEFAULT_MODEL;

  // Try the newer /api/embed endpoint first (Ollama 0.3+)
  try {
    const res = await fetch(`${endpoint}/api/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, input: [text] }),
    });

    if (res.ok) {
      const data = (await res.json()) as EmbedBatchResponse;
      if (
        Array.isArray(data.embeddings) &&
        data.embeddings.length > 0 &&
        Array.isArray(data.embeddings[0])
      ) {
        return data.embeddings[0]!;
      }
      // /api/embed returned OK but unexpected format — don't fall through
      throw new Error(
        `Ollama /api/embed returned unexpected format: ${JSON.stringify(data).slice(0, 200)}`,
      );
    }
  } catch {
    // Fall through to legacy endpoint
  }

  // Fall back to legacy /api/embeddings endpoint (Ollama <0.3)
  const res = await fetch(`${endpoint}/api/embeddings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, prompt: text }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Ollama embedding failed: ${errText}`);
  }

  const data = (await res.json()) as EmbeddingResponse;

  if (!Array.isArray(data.embedding)) {
    throw new Error("Ollama returned an unexpected embedding format");
  }

  return data.embedding;
}

/**
 * Generate embeddings for multiple texts in parallel.
 */
export async function generateEmbeddings(
  texts: string[],
  config?: EmbeddingConfig,
): Promise<number[][]> {
  return Promise.all(texts.map((t) => generateEmbedding(t, config)));
}
