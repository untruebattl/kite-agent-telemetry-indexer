export interface AgentInvocationEvent {
  agentId: string;
  caller: `0x${string}`;
  facilitatorTxHash: `0x${string}`;
  settledAmount: string;
  tokenSymbol: 'pieUSD' | 'USDC.e';
  blockNumber: bigint;
  timestamp: number;
  durationMs: number;
  status: 'settled' | 'reverted' | 'zero_deduction_aborted';
}

export interface IndexerMetrics {
  totalInvocations: number;
  totalVolumePieUSD: number;
  averageLatencyMs: number;
  activeAgentsCount: number;
  lastIndexedBlock: bigint;
}

const HEX_ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;
const HEX_HASH_PATTERN = /^0x[0-9a-fA-F]{64}$/;
const SUPPORTED_TOKEN_SYMBOLS: ReadonlyArray<AgentInvocationEvent['tokenSymbol']> = [
  'pieUSD',
  'USDC.e',
];
const SUPPORTED_STATUSES: ReadonlyArray<AgentInvocationEvent['status']> = [
  'settled',
  'reverted',
  'zero_deduction_aborted',
];

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isHexString(value: unknown, pattern: RegExp): value is string {
  return typeof value === 'string' && pattern.test(value);
}

function isNonNegativeFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isNonNegativeBigInt(value: unknown): value is bigint {
  return typeof value === 'bigint' && value >= 0n;
}

export function isValidAgentInvocationEvent(
  event: unknown,
): event is AgentInvocationEvent {
  if (typeof event !== 'object' || event === null) {
    return false;
  }

  const candidate = event as Partial<AgentInvocationEvent>;

  if (!isNonEmptyString(candidate.agentId)) {
    return false;
  }

  if (!isHexString(candidate.caller, HEX_ADDRESS_PATTERN)) {
    return false;
  }

  if (!isHexString(candidate.facilitatorTxHash, HEX_HASH_PATTERN)) {
    return false;
  }

  if (
    !isNonEmptyString(candidate.settledAmount) ||
    Number.isNaN(Number(candidate.settledAmount))
  ) {
    return false;
  }

  if (
    candidate.tokenSymbol === undefined ||
    !SUPPORTED_TOKEN_SYMBOLS.includes(candidate.tokenSymbol)
  ) {
    return false;
  }

  if (!isNonNegativeBigInt(candidate.blockNumber)) {
    return false;
  }

  if (!isNonNegativeFiniteNumber(candidate.timestamp)) {
    return false;
  }

  if (!isNonNegativeFiniteNumber(candidate.durationMs)) {
    return false;
  }

  if (
    candidate.status === undefined ||
    !SUPPORTED_STATUSES.includes(candidate.status)
  ) {
    return false;
  }

  return true;
}

export function isValidIndexerMetrics(metrics: unknown): metrics is IndexerMetrics {
  if (typeof metrics !== 'object' || metrics === null) {
    return false;
  }

  const candidate = metrics as Partial<IndexerMetrics>;

  if (!isNonNegativeFiniteNumber(candidate.totalInvocations)) {
    return false;
  }

  if (!isNonNegativeFiniteNumber(candidate.totalVolumePieUSD)) {
    return false;
  }

  if (!isNonNegativeFiniteNumber(candidate.averageLatencyMs)) {
    return false;
  }

  if (!isNonNegativeFiniteNumber(candidate.activeAgentsCount)) {
    return false;
  }

  if (!isNonNegativeBigInt(candidate.lastIndexedBlock)) {
    return false;
  }

  return true;
}
