import type { Address } from "viem";

export function shortenAddress(address: Address) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function shortenHash(hash: string) {
  return `${hash.slice(0, 10)}...${hash.slice(-8)}`;
}

export function parseFriendlyError(error: unknown): string {
  if (!(error instanceof Error)) {
    return "交易失败，请稍后重试。";
  }

  const message = error.message;

  if (message.includes("User rejected") || message.includes("rejected")) {
    return "你已取消钱包签名。";
  }

  if (message.includes("InsufficientOutputAmount")) {
    return "滑点过大或价格变动，请提高滑点或减少数量后重试。";
  }

  if (message.includes("InsufficientAAmount") || message.includes("InsufficientBAmount")) {
    return "流动性数量不满足最小要求，请调整数量或滑点。";
  }

  if (message.includes("Expired")) {
    return "交易已过期，请重新提交。";
  }

  if (message.includes("TransferFailed") || message.includes("insufficient allowance")) {
    return "Token 授权或转账失败，请先完成 approve。";
  }

  if (message.includes("insufficient funds")) {
    return "ETH 不足以支付 Gas。";
  }

  const short = message.split("\n")[0];
  return short.length > 160 ? `${short.slice(0, 160)}...` : short;
}
