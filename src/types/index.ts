/**
 * Core Type Definitions for kite-x402-stream-meter
 * Compatible with KiteAI x402 Protocol Specifications (eip155:2368)
 */

/**
 * Supported Kite networks for x402 payment requirements.
 *
 * `kite-testnet` maps to chainId 2368; `kite-mainnet` is reserved for
 * production settlement once the mainnet deployment is finalized.
 */
export type X402Network = "kite-testnet" | "kite-mainnet";

/**
 * Lifecycle status of an agent execution record.
 *
 * - `PENDING`: execution submitted, awaiting x402 verification.
 * - `VERIFIED`: payment receipt validated and execution accepted.
 * - `FAILED`: verification or settlement failed.
 */
export type ExecutionStatus = "PENDING" | "VERIFIED" | "FAILED";

/**
 * A single x402 payment requirement advertised by a payee.
 *
 * Every field is validated by {@link isValidPaymentRequirement} before the
 * requirement is trusted for verification or settlement. Field semantics:
 *
 * - `scheme`: must be the literal `"x402"`.
 * - `network`: one of the {@link X402Network} values; determines the expected
 *   `chainId` (see `EXPECTED_CHAIN_IDS`).
 * - `chainId`: must equal the chainId expected for `network` (2368 on Kite).
 * - `payee`: non-empty address receiving the payment.
 * - `amount`: payment amount in the token's smallest unit (base units), as a
 *   positive `bigint`. Zero or negative values are rejected.
 * - `tokenAddress`: non-empty address of the ERC-20 token used for settlement.
 * - `nonce`: non-empty unique value used to prevent replay of the requirement.
 * - `expiry`: absolute expiration time as a Unix timestamp in **milliseconds**;
 *   requirements with `expiry <= now` are considered expired and invalid.
 */
export interface X402PaymentRequirement {
  scheme: "x402";
  network: X402Network;
  chainId: number; // 2368 for Kite Testnet
  payee: string;
  amount: bigint;
  tokenAddress: string;
  nonce: string;
  expiry: number;
}

/**
 * Proof that a payment requirement was fulfilled on-chain.
 *
 * Produced after verification and attached to an {@link ExecutionRecord} once
 * the execution is accepted. `blockNumber` is optional because receipts may be
 * observed before a block is mined/finalized.
 */
export interface X402Receipt {
  receiptId: string;
  payer: string;
  payee: string;
  amount: bigint;
  signature: string;
  timestamp: number;
  blockNumber?: number;
}

/**
 * Runtime configuration for a metering agent.
 *
 * - `settlementThreshold`: minimum accumulated amount (in token base units)
 *   that triggers an on-chain settlement.
 * - `timeoutMs`: maximum time in milliseconds to wait for verification or
 *   settlement before the operation is abandoned.
 */
export interface AgentConfig {
  agentId: string;
  accountAddress: string;
  rpcEndpoint: string;
  settlementThreshold: bigint;
  timeoutMs: number;
}

/**
 * Record of a single agent execution and its payment state.
 *
 * `payloadDigest` is a deterministic digest of the executed payload, used to
 * correlate the execution with its payment. `receipt` is populated once the
 * payment has been verified and settled.
 */
export interface ExecutionRecord {
  id: string;
  status: ExecutionStatus;
  timestamp: number;
  payloadDigest: string;
  receipt?: X402Receipt;
}

/**
 * Expected chainId per supported network. Used to reject mismatched
 * payment requirements before they reach verification or settlement.
 */
const EXPECTED_CHAIN_IDS: Record<X402Network, number> = {
  "kite-testnet": 2368,
  "kite-mainnet": 2368,
};

/**
 * Returns true when `value` is a string containing at least one non-whitespace
 * character. Centralizes the trimmed-string checks used throughout payment
 * requirement validation.
 */
function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Type guard validating the structural and semantic invariants of an
 * `X402PaymentRequirement`. Guards against malformed or hostile payloads
 * (e.g. zero/negative amounts, expired requirements, chainId mismatch).
 *
 * A requirement is valid only when all of the following hold:
 *
 * 1. It is a non-null object with `scheme === "x402"`.
 * 2. `network` is a known {@link X402Network} and `chainId` matches the
 *    chainId expected for that network.
 * 3. `payee`, `tokenAddress`, and `nonce` are non-empty strings.
 * 4. `amount` is a `bigint` strictly greater than `0n`.
 * 5. `expiry` is a finite number strictly greater than `nowMs`.
 *
 * @param requirement - The payment requirement to validate.
 * @param nowMs - Current time in milliseconds, used to evaluate `expiry`.
 *   Defaults to `Date.now()`; inject a fixed value in tests for determinism.
 * @returns `true` when the requirement satisfies every invariant.
 */
export function isValidPaymentRequirement(
  requirement: X402PaymentRequirement,
  nowMs: number = Date.now()
): requirement is X402PaymentRequirement {
  if (!requirement || typeof requirement !== "object") {
    return false;
  }

  if (requirement.scheme !== "x402") {
    return false;
  }

  const expectedChainId = EXPECTED_CHAIN_IDS[requirement.network];
  if (expectedChainId === undefined || requirement.chainId !== expectedChainId) {
    return false;
  }

  if (!isNonEmptyString(requirement.payee)) {
    return false;
  }

  if (!isNonEmptyString(requirement.tokenAddress)) {
    return false;
  }

  if (!isNonEmptyString(requirement.nonce)) {
    return false;
  }

  if (typeof requirement.amount !== "bigint" || requirement.amount <= 0n) {
    return false;
  }

  if (!Number.isFinite(requirement.expiry) || requirement.expiry <= nowMs) {
    return false;
  }

  return true;
}

/**
 * Throws a descriptive error when a payment requirement fails validation.
 * Callers should invoke this before trusting a requirement for verification
 * or settlement so malformed inputs fail fast.
 *
 * Delegates to {@link isValidPaymentRequirement} using the same `nowMs` clock,
 * and throws an `Error` whose message includes the offending `scheme`,
 * `network`, `chainId`, `amount`, and `expiry` values to aid debugging.
 *
 * @param requirement - The payment requirement to validate.
 * @param nowMs - Current time in milliseconds, used to evaluate `expiry`.
 *   Defaults to `Date.now()`.
 * @throws {Error} When the requirement is invalid.
 */
export function assertValidPaymentRequirement(
  requirement: X402PaymentRequirement,
  nowMs: number = Date.now()
): void {
  if (!isValidPaymentRequirement(requirement, nowMs)) {
    throw new Error(
      `Invalid X402PaymentRequirement: scheme=${String(
        requirement?.scheme
      )}, network=${String(requirement?.network)}, chainId=${String(
        requirement?.chainId
      )}, amount=${String(requirement?.amount)}, expiry=${String(
        requirement?.expiry
      )}`
    );
  }
}
