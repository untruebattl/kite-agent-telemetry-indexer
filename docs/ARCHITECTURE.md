# Kite Agent Telemetry Indexer: System Architecture

## 1. High-Level Telemetry Ingestion Flow

```text
+-----------------------+          +------------------------+          +-------------------------+
| Autonomous AI Agent   |          | Kite RPC / Facilitator |          | Agent Telemetry Indexer |
+-----------+-----------+          +-----------+------------+          +------------+------------+
            |                                  |                                    |
            |  1. Dispatches HTTP 402 call     |                                    |
            |--------------------------------->|                                    |
            |                                  |                                    |
            |  2. Emits TransferWithAuth       |                                    |
            |--------------------------------->|                                    |
            |                                  |  3. Streams Log / Settlement Block |
            |                                  |----------------------------------->|
            |                                  |                                    |
            |                                  |                    [Ingest Event & Nonce]
            |                                  |                    [Verify Zero-Deduction]
            |                                  |                    [Aggregate Metrics]
```

## 2. Invariant Specifications

- **Zero-Deduction Protection**: Guarantees that any faulted invocation (upstream HTTP 502/504) results in strictly 0 token deduction from caller balance.
- **Nonce Replay Prevention**: Unique 32-byte cryptographic hashes tracked across all processed EIP-3009 authorizations.

## 3. Input Validation Boundaries

- **RPC Payload Validation**: Incoming log and settlement block payloads are validated for required fields and expected types before ingestion; malformed payloads are rejected and never forwarded to metric aggregation.
- **Nonce Format Validation**: Nonce values are checked to be well-formed 32-byte cryptographic hashes prior to replay tracking, preventing malformed entries from polluting the nonce store.
- **Settlement Block Validation**: Settlement block references are verified for structural integrity before zero-deduction checks are evaluated, ensuring faulted invocations cannot bypass the zero-deduction invariant.
- **Defensive Error Handling**: Validation failures are surfaced as explicit errors rather than silently ignored, preserving auditability of rejected telemetry events.
