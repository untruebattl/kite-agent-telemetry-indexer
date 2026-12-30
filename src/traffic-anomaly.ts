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
 * Analyzes traffic acceleration to detect potential distributed DDoS or draining bursts
 */
export class TrafficAnomalyDetector {
  private baselineEvents: AgentInvocationEvent[] = [];
  private surgeThresholdMultiplier: number;

  constructor(surgeThresholdMultiplier: number = 3.0) {
    if (!Number.isFinite(surgeThresholdMultiplier) || surgeThresholdMultiplier <= 0) {
      throw new Error('surgeThresholdMultiplier must be a finite number greater than 0');
    }
    this.surgeThresholdMultiplier = surgeThresholdMultiplier;
  }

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
