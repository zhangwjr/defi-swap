import { sepolia } from "viem/chains";

export const chain = sepolia;

export const routerAddress = process.env.NEXT_PUBLIC_ROUTER_ADDRESS as
  | `0x${string}`
  | undefined;

export const tokenAAddress = process.env.NEXT_PUBLIC_TOKEN_A_ADDRESS as
  | `0x${string}`
  | undefined;

export const tokenBAddress = process.env.NEXT_PUBLIC_TOKEN_B_ADDRESS as
  | `0x${string}`
  | undefined;

export const pairAddress = process.env.NEXT_PUBLIC_PAIR_ADDRESS as
  | `0x${string}`
  | undefined;

export const rpcUrl =
  process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL ??
  "https://ethereum-sepolia-rpc.publicnode.com";

export function isConfigured() {
  return Boolean(routerAddress && tokenAAddress && tokenBAddress && pairAddress);
}

export function explorerTxUrl(hash: string) {
  return `https://sepolia.etherscan.io/tx/${hash}`;
}

export function explorerAddressUrl(address: string) {
  return `https://sepolia.etherscan.io/address/${address}`;
}

export type TokenOption = {
  address: `0x${string}`;
  symbol: string;
  decimals: number;
};

export function getTokenOptions(): TokenOption[] {
  if (!tokenAAddress || !tokenBAddress) {
    return [];
  }

  return [
    { address: tokenAAddress, symbol: "DSWA", decimals: 18 },
    { address: tokenBAddress, symbol: "DSWB", decimals: 18 },
  ];
}
