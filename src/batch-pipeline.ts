import { AgentInvocationEvent } from './types.js';

export interface BatchIngestOptions {
  /**
   * When true (the default), events whose `facilitatorTxHash` has already been
   * observed by this pipeline instance are skipped and counted as duplicates.
   * Hash comparison is case-insensitive (normalized to lowercase).
   * Set to false to ingest every event regardless of previously seen hashes.
   */
  deduplicateTxHash?: boolean;
  /**
   * Reserved maximum number of events to accept per batch. Currently unused by
   * `ingest()`; callers may use it to chunk large arrays before calling.
   */
  maxBatchSize?: number;
}

export interface IngestReport {
  /** Number of events actually stored (i.e. `events.length - duplicateCount`). */
  ingestedCount: number;
  /** Number of events skipped because their transaction hash was already observed. */
  duplicateCount: number;
  /** Sum of `settledAmount` across newly ingested events, rounded to 4 decimals. */
  totalVolumeAdded: number;
  /** Highest `blockNumber` among newly ingested events, or `0n` if none were ingested. */
  highestBlockNumber: bigint;
}

/**
 * BatchIngestionPipeline
 * Buffers and processes high-throughput bulk telemetry events with transaction deduplication.
 *
 * The pipeline is stateful: observed transaction hashes and processed events are retained
 * across `ingest()` calls until `clear()` is invoked, so duplicates are detected even when
 * they arrive in separate batches.
 */
export class BatchIngestionPipeline {
  private observedHashes: Set<string> = new Set();
  private processedEvents: AgentInvocationEvent[] = [];

  /**
   * Ingest a batch of telemetry events, optionally deduplicating by transaction hash.
   *
   * @param events - Events to process. May be empty, in which case the report reflects
   *   zero ingested events and `highestBlockNumber` of `0n`.
   * @param options - Deduplication and batching options; `deduplicateTxHash` defaults to `true`.
   * @returns An {@link IngestReport} summarizing the newly ingested events.
   */
  public ingest(events: AgentInvocationEvent[], options: BatchIngestOptions = {}): IngestReport {
    const dedupe = options.deduplicateTxHash ?? true;
    let duplicateCount = 0;
    let volumeAdded = 0;
    let highestBlock = 0n;

    for (const e of events) {
      const hashKey = e.facilitatorTxHash.toLowerCase();
      if (dedupe && this.observedHashes.has(hashKey)) {
        duplicateCount++;
        continue;
      }

      this.observedHashes.add(hashKey);
      this.processedEvents.push(e);
      volumeAdded += parseFloat(e.settledAmount);

      if (e.blockNumber > highestBlock) {
        highestBlock = e.blockNumber;
      }
    }

    return {
      ingestedCount: events.length - duplicateCount,
      duplicateCount,
      totalVolumeAdded: parseFloat(volumeAdded.toFixed(4)),
      highestBlockNumber: highestBlock,
    };
  }

  /** Total number of events retained by this pipeline across all `ingest()` calls. */
  public getProcessedCount(): number {
    return this.processedEvents.length;
  }

  /** Reset retained state, clearing both observed hashes and processed events. */
  public clear(): void {
    this.observedHashes.clear();
    this.processedEvents = [];
  }
}
