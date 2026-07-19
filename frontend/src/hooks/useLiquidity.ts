"use client";

import { useMemo, useState } from "react";
import { formatUnits, parseUnits, type Hash } from "viem";
import {
  useConnection,
  usePublicClient,
  useWalletClient,
} from "wagmi";
import { erc20Abi, pairAbi, routerAbi } from "@/lib/abi";
import {
  explorerTxUrl,
  isConfigured,
  pairAddress,
  routerAddress,
  tokenAAddress,
  tokenBAddress,
} from "@/lib/config";
import { parseFriendlyError } from "@/lib/format";
import { applySlippage, deadlineFromNow, quote } from "@/lib/quote";
import { usePool } from "@/hooks/usePool";
import { useTokenBalances } from "@/hooks/useTokenBalances";

export type LiquidityMode = "add" | "remove";

export function useLiquidity() {
  const { address, isConnected } = useConnection();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  const { pool, reserveOf, refresh: refreshPool, configured } = usePool();
  const { tokens, balances, allowances, refresh: refreshBalances } =
    useTokenBalances();

  const [mode, setMode] = useState<LiquidityMode>("add");
  const [amountA, setAmountA] = useState("");
  const [amountB, setAmountB] = useState("");
  const [lpAmount, setLpAmount] = useState("");
  const [slippageBps, setSlippageBps] = useState(50);
  const [step, setStep] = useState<"idle" | "approving" | "pending" | "success" | "error">("idle");
  const [status, setStatus] = useState<string | undefined>();
  const [txHash, setTxHash] = useState<Hash | undefined>();
  const tokenA = tokens[0];
  const tokenB = tokens[1];

  const parsedA = useMemo(() => {
    if (!tokenA || !amountA) return null;
    try {
      return parseUnits(amountA, tokenA.decimals);
    } catch {
      return null;
    }
  }, [amountA, tokenA]);

  const parsedB = useMemo(() => {
    if (!tokenB || !amountB) return null;
    try {
      return parseUnits(amountB, tokenB.decimals);
    } catch {
      return null;
    }
  }, [amountB, tokenB]);

  const parsedLp = useMemo(() => {
    if (!lpAmount) return null;
    try {
      return parseUnits(lpAmount, 18);
    } catch {
      return null;
    }
  }, [lpAmount]);

  const syncCounterpart = (side: "A" | "B", value: string) => {
    if (!tokenA || !tokenB || !tokenAAddress || !tokenBAddress) {
      return;
    }

    if (side === "A") {
      setAmountA(value);
      try {
        const amt = parseUnits(value || "0", tokenA.decimals);
        const reserveA = reserveOf(tokenAAddress);
        const reserveB = reserveOf(tokenBAddress);
        if (reserveA > 0n && reserveB > 0n && amt > 0n) {
          setAmountB(formatUnits(quote(amt, reserveA, reserveB), tokenB.decimals));
        }
      } catch {
        // ignore invalid input while typing
      }
    } else {
      setAmountB(value);
      try {
        const amt = parseUnits(value || "0", tokenB.decimals);
        const reserveA = reserveOf(tokenAAddress);
        const reserveB = reserveOf(tokenBAddress);
        if (reserveA > 0n && reserveB > 0n && amt > 0n) {
          setAmountA(formatUnits(quote(amt, reserveB, reserveA), tokenA.decimals));
        }
      } catch {
        // ignore invalid input while typing
      }
    }
  };

  const approveIfNeeded = async (
    token: `0x${string}`,
    amount: bigint,
  ) => {
    if (!walletClient || !publicClient || !address || !routerAddress) {
      return;
    }

    const current = allowances[token.toLowerCase()] ?? 0n;
    if (current >= amount) {
      return;
    }

    setStep("approving");
    setStatus(`等待钱包确认 ${token.slice(0, 6)}... 授权...`);

    const hash = await walletClient.writeContract({
      address: token,
      abi: erc20Abi,
      functionName: "approve",
      args: [routerAddress, amount],
      account: address,
      chain: walletClient.chain,
    });

    await publicClient.waitForTransactionReceipt({ hash });
    await refreshBalances();
  };

  const addLiquidity = async () => {
    if (
      !walletClient ||
      !publicClient ||
      !address ||
      !routerAddress ||
      !tokenAAddress ||
      !tokenBAddress ||
      !parsedA ||
      !parsedB ||
      parsedA <= 0n ||
      parsedB <= 0n
    ) {
      return;
    }

    setTxHash(undefined);

    try {
      await approveIfNeeded(tokenAAddress, parsedA);
      await approveIfNeeded(tokenBAddress, parsedB);

      setStep("pending");
      setStatus("等待钱包确认添加流动性...");

      const hash = await walletClient.writeContract({
        address: routerAddress,
        abi: routerAbi,
        functionName: "addLiquidity",
        args: [
          tokenAAddress,
          tokenBAddress,
          parsedA,
          parsedB,
          applySlippage(parsedA, slippageBps),
          applySlippage(parsedB, slippageBps),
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
      setStatus("添加流动性成功。");
      await Promise.all([refreshBalances(), refreshPool()]);
    } catch (error) {
      setStep("error");
      setStatus(parseFriendlyError(error));
    }
  };

  const removeLiquidity = async () => {
    if (
      !walletClient ||
      !publicClient ||
      !address ||
      !routerAddress ||
      !pairAddress ||
      !tokenAAddress ||
      !tokenBAddress ||
      !parsedLp ||
      parsedLp <= 0n
    ) {
      return;
    }

    setTxHash(undefined);

    try {
      const lpAllowance = await publicClient.readContract({
        address: pairAddress,
        abi: pairAbi,
        functionName: "allowance",
        args: [address, routerAddress],
      });

      if (lpAllowance < parsedLp) {
        setStep("approving");
        setStatus("等待钱包确认 LP Token 授权...");

        const approveHash = await walletClient.writeContract({
          address: pairAddress,
          abi: pairAbi,
          functionName: "approve",
          args: [routerAddress, parsedLp],
          account: address,
          chain: walletClient.chain,
        });

        await publicClient.waitForTransactionReceipt({ hash: approveHash });
      }

      setStep("pending");
      setStatus("等待钱包确认移除流动性...");

      const hash = await walletClient.writeContract({
        address: routerAddress,
        abi: routerAbi,
        functionName: "removeLiquidity",
        args: [
          tokenAAddress,
          tokenBAddress,
          parsedLp,
          0n,
          0n,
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
      setStatus("移除流动性成功。");
      await Promise.all([refreshBalances(), refreshPool()]);
    } catch (error) {
      setStep("error");
      setStatus(parseFriendlyError(error));
    }
  };

  return {
    isConnected,
    configured: configured && isConfigured(),
    mode,
    setMode,
    tokenA,
    tokenB,
    amountA,
    amountB,
    lpAmount,
    setLpAmount,
    syncCounterpart,
    balances,
    pool,
    slippageBps,
    setSlippageBps,
    step,
    status,
    txHash,
    explorerUrl: txHash ? explorerTxUrl(txHash) : undefined,
    addLiquidity,
    removeLiquidity,
    setMaxLp: () => {
      if (!pool) return;
      setLpAmount(formatUnits(pool.lpBalance, 18));
    },
    isBusy: step === "approving" || step === "pending",
    reset: () => {
      setStep("idle");
      setStatus(undefined);
      setTxHash(undefined);
    },
  };
}
