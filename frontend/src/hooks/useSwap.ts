"use client";

import { useMemo, useState } from "react";
import { formatUnits, parseUnits, type Hash } from "viem";
import {
  useConnection,
  usePublicClient,
  useWalletClient,
} from "wagmi";
import { erc20Abi, routerAbi } from "@/lib/abi";
import {
  explorerTxUrl,
  getTokenOptions,
  isConfigured,
  routerAddress,
  tokenAAddress,
  tokenBAddress,
} from "@/lib/config";
import { parseFriendlyError } from "@/lib/format";
import { applySlippage, deadlineFromNow, getAmountOut } from "@/lib/quote";
import { usePool } from "@/hooks/usePool";
import { useTokenBalances } from "@/hooks/useTokenBalances";

export type TxStep = "idle" | "approving" | "pending" | "success" | "error";

export function useSwap() {
  const { address, isConnected, chainId } = useConnection();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  const { pool, reserveOf, refresh: refreshPool, configured } = usePool();
  const { tokens, balances, allowances, refresh: refreshBalances } =
    useTokenBalances();

  const [tokenIn, setTokenIn] = useState<`0x${string}` | undefined>(
    tokenAAddress,
  );
  const [tokenOut, setTokenOut] = useState<`0x${string}` | undefined>(
    tokenBAddress,
  );
  const [amountIn, setAmountIn] = useState("");
  const [slippageBps, setSlippageBps] = useState(50); // 0.5%
  const [step, setStep] = useState<TxStep>("idle");
  const [status, setStatus] = useState<string | undefined>();
  const [txHash, setTxHash] = useState<Hash | undefined>();

  const tokenInMeta = tokens.find((t) => t.address === tokenIn);
  const tokenOutMeta = tokens.find((t) => t.address === tokenOut);

  const parsedAmountIn = useMemo(() => {
    if (!tokenInMeta || !amountIn) {
      return null;
    }

    try {
      return parseUnits(amountIn, tokenInMeta.decimals);
    } catch {
      return null;
    }
  }, [amountIn, tokenInMeta]);

  const amountOut = useMemo(() => {
    if (!parsedAmountIn || !tokenIn || !tokenOut) {
      return 0n;
    }

    const reserveIn = reserveOf(tokenIn);
    const reserveOut = reserveOf(tokenOut);
    return getAmountOut(parsedAmountIn, reserveIn, reserveOut);
  }, [parsedAmountIn, reserveOf, tokenIn, tokenOut]);

  const amountOutMin = applySlippage(amountOut, slippageBps);
  const balanceIn = tokenIn ? balances[tokenIn.toLowerCase()] ?? 0n : 0n;
  const allowanceIn = tokenIn ? allowances[tokenIn.toLowerCase()] ?? 0n : 0n;
  const needsApproval =
    parsedAmountIn !== null && allowanceIn < parsedAmountIn;

  const flipTokens = () => {
    setTokenIn(tokenOut);
    setTokenOut(tokenIn);
    setAmountIn(
      tokenOutMeta && amountOut > 0n
        ? formatUnits(amountOut, tokenOutMeta.decimals)
        : "",
    );
  };

  const setMax = () => {
    if (!tokenInMeta) {
      return;
    }

    setAmountIn(formatUnits(balanceIn, tokenInMeta.decimals));
  };

  const execute = async () => {
    if (
      !walletClient ||
      !publicClient ||
      !address ||
      !routerAddress ||
      !tokenIn ||
      !tokenOut ||
      !parsedAmountIn ||
      parsedAmountIn <= 0n
    ) {
      return;
    }

    setTxHash(undefined);

    try {
      if (needsApproval) {
        setStep("approving");
        setStatus("等待钱包确认 Token 授权...");

        const approveHash = await walletClient.writeContract({
          address: tokenIn,
          abi: erc20Abi,
          functionName: "approve",
          args: [routerAddress, parsedAmountIn],
          account: address,
          chain: walletClient.chain,
        });

        await publicClient.waitForTransactionReceipt({ hash: approveHash });
        await refreshBalances();
      }

      setStep("pending");
      setStatus("等待钱包确认 Swap...");

      const hash = await walletClient.writeContract({
        address: routerAddress,
        abi: routerAbi,
        functionName: "swapExactTokensForTokens",
        args: [
          parsedAmountIn,
          amountOutMin,
          [tokenIn, tokenOut],
          address,
          deadlineFromNow(),
        ],
        account: address,
        chain: walletClient.chain,
      });

      setTxHash(hash);
      setStatus("交易已提交，等待链上确认...");
      await publicClient.waitForTransactionReceipt({ hash });

      setStep("success");
      setStatus("Swap 成功。");
      await Promise.all([refreshBalances(), refreshPool()]);
    } catch (error) {
      setStep("error");
      setStatus(parseFriendlyError(error));
    }
  };

  return {
    isConnected,
    chainId,
    configured: configured && isConfigured() && getTokenOptions().length === 2,
    pool,
    tokens,
    tokenIn,
    tokenOut,
    setTokenIn,
    setTokenOut,
    amountIn,
    setAmountIn,
    amountOut,
    amountOutMin,
    slippageBps,
    setSlippageBps,
    tokenInMeta,
    tokenOutMeta,
    balanceIn,
    needsApproval,
    step,
    status,
    txHash,
    explorerUrl: txHash ? explorerTxUrl(txHash) : undefined,
    flipTokens,
    setMax,
    execute,
    isBusy: step === "approving" || step === "pending",
    reset: () => {
      setStep("idle");
      setStatus(undefined);
      setTxHash(undefined);
    },
  };
}
