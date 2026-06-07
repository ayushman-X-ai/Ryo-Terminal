export { generateEmbedding, generateEmbeddings } from "./embeddings";
export type { EmbeddingConfig } from "./embeddings";

export {
  initMemoryStore,
  indexFile,
  indexProject,
  searchMemory,
  deleteFileIndex,
  clearMemory,
  closeMemoryStore,
} from "./store";
export type {
  MemoryEntry,
  SearchResult,
  MemoryConfig,
} from "./store";
