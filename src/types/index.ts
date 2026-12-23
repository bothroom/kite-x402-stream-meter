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

export interface X402Receipt {
  receiptId: string;
  payer: string;
  payee: string;
  amount: bigint;
  signature: string;
  timestamp: number;
  blockNumber?: number;
}

export interface AgentConfig {
  agentId: string;
  accountAddress: string;
  rpcEndpoint: string;
  settlementThreshold: bigint;
  timeoutMs: number;
}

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
 * Type guard validating the structural and semantic invariants of an
 * `X402PaymentRequirement`. Guards against malformed or hostile payloads
 * (e.g. zero/negative amounts, expired requirements, chainId mismatch).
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

  if (typeof requirement.payee !== "string" || requirement.payee.trim() === "") {
    return false;
  }

  if (
    typeof requirement.tokenAddress !== "string" ||
    requirement.tokenAddress.trim() === ""
  ) {
    return false;
  }

  if (typeof requirement.nonce !== "string" || requirement.nonce.trim() === "") {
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
