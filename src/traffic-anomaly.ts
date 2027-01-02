import { AgentInvocationEvent } from './types.js';

export interface AnomalySpikeReport {
  isAnomaly: boolean;
  baselineAvgTps: number;
  currentWindowTps: number;
  multiplier: number;
  message?: string;
}

/**
 * TrafficAnomalyDetector
 * Analyzes traffic acceleration to detect potential distributed DDoS or draining bursts.
 *
 * The detector compares the throughput of a freshly observed window (in transactions
 * per second, TPS) against a rolling baseline built from previously recorded events.
 * A window is flagged as an anomaly when its TPS is at least
 * `surgeThresholdMultiplier` times the baseline average TPS.
 *
 * Usage:
 * ```ts
 * const detector = new TrafficAnomalyDetector(3.0);
 * detector.recordBaselineEvents(historicalEvents);
 * const report = detector.evaluateBurst(recentEvents, 60);
 * if (report.isAnomaly) {
 *   // handle suspected DDoS / draining burst
 * }
 * ```
 */
export class TrafficAnomalyDetector {
  private baselineEvents: AgentInvocationEvent[] = [];
  private surgeThresholdMultiplier: number;

  /**
   * @param surgeThresholdMultiplier Ratio of current TPS to baseline TPS required to
   *   flag an anomaly. Must be a finite number greater than 0. Defaults to `3.0`.
   * @throws {Error} If `surgeThresholdMultiplier` is not finite or is `<= 0`.
   */
  constructor(surgeThresholdMultiplier: number = 3.0) {
    if (!Number.isFinite(surgeThresholdMultiplier) || surgeThresholdMultiplier <= 0) {
      throw new Error('surgeThresholdMultiplier must be a finite number greater than 0');
    }
    this.surgeThresholdMultiplier = surgeThresholdMultiplier;
  }

  /**
   * Appends events to the accumulated baseline used for TPS comparison.
   *
   * Events are appended in the order provided; callers are expected to supply them
   * chronologically so that the first and last timestamps bound the baseline span.
   * Empty input is ignored, and events with a missing or non-finite `timestamp` are
   * dropped so a single malformed record cannot poison the baseline math.
   *
   * @param events Baseline events to record. May be empty, in which case this is a no-op.
   */
  public recordBaselineEvents(events: AgentInvocationEvent[]): void {
    if (!Array.isArray(events) || events.length === 0) {
      return;
    }
    // Ignore malformed events so a single bad timestamp cannot poison baseline math
    const validEvents = events.filter(
      (event) => event != null && typeof event.timestamp === 'number' && Number.isFinite(event.timestamp),
    );
    this.baselineEvents.push(...validEvents);
  }

  /**
   * Evaluates a current traffic window against the recorded baseline.
   *
   * Throughput is computed as `events.length / windowSeconds` (TPS). Malformed events
   * (missing or non-finite `timestamp`) are ignored before counting. When the baseline
   * is too small (`< 5` events) or spans no positive duration, the detector cannot make
   * a reliable comparison and reports `isAnomaly: false` with `multiplier: 1.0`.
   *
   * Reported TPS values and the multiplier are rounded to two decimal places.
   *
   * @param currentWindowEvents Events observed in the window being evaluated.
   * @param windowSeconds Duration of the evaluated window in seconds. Must be `> 0`.
   * @returns An {@link AnomalySpikeReport} describing the comparison. `message` is set
   *   when an anomaly is detected or when the baseline is degenerate/unusable.
   * @throws {Error} If `windowSeconds` is not finite or is `<= 0`.
   */
  public evaluateBurst(currentWindowEvents: AgentInvocationEvent[], windowSeconds: number): AnomalySpikeReport {
    if (!Number.isFinite(windowSeconds) || windowSeconds <= 0) {
      throw new Error('windowSeconds must be greater than 0');
    }

    const validCurrentEvents = (currentWindowEvents ?? []).filter(
      (event) => event != null && typeof event.timestamp === 'number' && Number.isFinite(event.timestamp),
    );
    const currentTps = validCurrentEvents.length / windowSeconds;

    // If baseline has insufficient data, assume current is normal
    if (this.baselineEvents.length < 5) {
      return {
        isAnomaly: false,
        baselineAvgTps: currentTps,
        currentWindowTps: currentTps,
        multiplier: 1.0,
      };
    }

    // Baseline calculation over history
    const firstTimestamp = this.baselineEvents[0].timestamp;
    const lastTimestamp = this.baselineEvents[this.baselineEvents.length - 1].timestamp;
    const spanSeconds = (lastTimestamp - firstTimestamp) / 1000;
    if (!Number.isFinite(spanSeconds) || spanSeconds <= 0) {
      // Degenerate baseline window; fall back to treating current traffic as normal
      return {
        isAnomaly: false,
        baselineAvgTps: currentTps,
        currentWindowTps: currentTps,
        multiplier: 1.0,
        message: 'Insufficient baseline time span to evaluate traffic anomaly',
      };
    }

    const totalBaselineTime = Math.max(1, spanSeconds);
    const baselineAvgTps = Math.max(0.1, this.baselineEvents.length / totalBaselineTime);
    const multiplier = currentTps / baselineAvgTps;

    if (!Number.isFinite(multiplier)) {
      return {
        isAnomaly: false,
        baselineAvgTps: Number(baselineAvgTps.toFixed(2)),
        currentWindowTps: Number(currentTps.toFixed(2)),
        multiplier: 1.0,
        message: 'Unable to compute traffic multiplier from current inputs',
      };
    }

    const isAnomaly = multiplier >= this.surgeThresholdMultiplier;

    return {
      isAnomaly,
      baselineAvgTps: Number(baselineAvgTps.toFixed(2)),
      currentWindowTps: Number(currentTps.toFixed(2)),
      multiplier: Number(multiplier.toFixed(2)),
      message: isAnomaly ? `Traffic surge detected: current TPS ${currentTps.toFixed(2)} is ${multiplier.toFixed(1)}x baseline` : undefined,
    };
  }
}
