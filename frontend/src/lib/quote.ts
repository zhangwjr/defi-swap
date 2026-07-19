/** Uniswap V2 style quote with 0.3% fee */
export function getAmountOut(
  amountIn: bigint,
  reserveIn: bigint,
  reserveOut: bigint,
): bigint {
  if (amountIn <= 0n || reserveIn <= 0n || reserveOut <= 0n) {
    return 0n;
  }

  const amountInWithFee = amountIn * 997n;
  const numerator = amountInWithFee * reserveOut;
  const denominator = reserveIn * 1000n + amountInWithFee;
  return numerator / denominator;
}

/** Optimal counterpart amount for adding liquidity */
export function quote(
  amountA: bigint,
  reserveA: bigint,
  reserveB: bigint,
): bigint {
  if (amountA <= 0n || reserveA <= 0n || reserveB <= 0n) {
    return 0n;
  }

  return (amountA * reserveB) / reserveA;
}

export function applySlippage(amount: bigint, slippageBps: number): bigint {
  if (amount <= 0n) {
    return 0n;
  }

  const bps = BigInt(Math.max(0, Math.min(slippageBps, 10_000)));
  return (amount * (10_000n - bps)) / 10_000n;
}

export function deadlineFromNow(minutes = 20): bigint {
  return BigInt(Math.floor(Date.now() / 1000) + minutes * 60);
}
