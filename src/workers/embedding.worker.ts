/// <reference lib="webworker" />
import { env, pipeline, type FeatureExtractionPipeline } from "@xenova/transformers";
import { EMBEDDING_MODEL, EMBEDDING_OPTIONS } from "@/lib/retrievalConfig";

// Always fetch the model from the Hugging Face CDN; it is cached by the browser.
env.allowLocalModels = false;

type Incoming =
  | { id: number; type: "load" }
  | { id: number; type: "embed"; texts: string[] };

let extractorPromise: Promise<FeatureExtractionPipeline> | null = null;

function getExtractor(): Promise<FeatureExtractionPipeline> {
  if (!extractorPromise) {
    extractorPromise = pipeline("feature-extraction", EMBEDDING_MODEL, {
      progress_callback: (p: { status: string; loaded?: number; total?: number; file?: string }) => {
        if (p.status === "progress" && p.total) {
          self.postMessage({ type: "progress", file: p.file, loaded: p.loaded, total: p.total });
        }
      },
    }) as Promise<FeatureExtractionPipeline>;
    // A failed download must be retryable, not cached forever.
    extractorPromise.catch(() => {
      extractorPromise = null;
    });
  }
  return extractorPromise;
}

self.onmessage = async (event: MessageEvent<Incoming>) => {
  const msg = event.data;
  try {
    const extractor = await getExtractor();
    if (msg.type === "load") {
      self.postMessage({ id: msg.id, type: "ready" });
      return;
    }
    const output = await extractor(msg.texts, EMBEDDING_OPTIONS);
    const dim = output.dims[output.dims.length - 1];
    const data = output.data as Float32Array;
    const vectors: number[][] = [];
    for (let i = 0; i < msg.texts.length; i++) {
      vectors.push(Array.from(data.subarray(i * dim, (i + 1) * dim)));
    }
    self.postMessage({ id: msg.id, type: "result", vectors });
  } catch (err) {
    self.postMessage({
      id: msg.id,
      type: "error",
      message: err instanceof Error ? err.message : "Embedding failed",
    });
  }
};
