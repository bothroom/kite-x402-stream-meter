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
