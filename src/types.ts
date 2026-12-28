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

export function isValidAgentInvocationEvent(
  event: unknown,
): event is AgentInvocationEvent {
  if (typeof event !== 'object' || event === null) {
    return false;
  }

  const candidate = event as Partial<AgentInvocationEvent>;

  if (typeof candidate.agentId !== 'string' || candidate.agentId.trim().length === 0) {
    return false;
  }

  if (typeof candidate.caller !== 'string' || !HEX_ADDRESS_PATTERN.test(candidate.caller)) {
    return false;
  }

  if (
    typeof candidate.facilitatorTxHash !== 'string' ||
    !HEX_HASH_PATTERN.test(candidate.facilitatorTxHash)
  ) {
    return false;
  }

  if (
    typeof candidate.settledAmount !== 'string' ||
    candidate.settledAmount.trim().length === 0 ||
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

  if (typeof candidate.blockNumber !== 'bigint' || candidate.blockNumber < 0n) {
    return false;
  }

  if (
    typeof candidate.timestamp !== 'number' ||
    !Number.isFinite(candidate.timestamp) ||
    candidate.timestamp < 0
  ) {
    return false;
  }

  if (
    typeof candidate.durationMs !== 'number' ||
    !Number.isFinite(candidate.durationMs) ||
    candidate.durationMs < 0
  ) {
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

  if (
    typeof candidate.totalInvocations !== 'number' ||
    !Number.isFinite(candidate.totalInvocations) ||
    candidate.totalInvocations < 0
  ) {
    return false;
  }

  if (
    typeof candidate.totalVolumePieUSD !== 'number' ||
    !Number.isFinite(candidate.totalVolumePieUSD) ||
    candidate.totalVolumePieUSD < 0
  ) {
    return false;
  }

  if (
    typeof candidate.averageLatencyMs !== 'number' ||
    !Number.isFinite(candidate.averageLatencyMs) ||
    candidate.averageLatencyMs < 0
  ) {
    return false;
  }

  if (
    typeof candidate.activeAgentsCount !== 'number' ||
    !Number.isFinite(candidate.activeAgentsCount) ||
    candidate.activeAgentsCount < 0
  ) {
    return false;
  }

  if (typeof candidate.lastIndexedBlock !== 'bigint' || candidate.lastIndexedBlock < 0n) {
    return false;
  }

  return true;
}
