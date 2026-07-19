"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useConnection, usePublicClient } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import {
  getTokenOptions,
  routerAddress,
  tokenAAddress,
  tokenBAddress,
} from "@/lib/config";

export function useTokenBalances() {
  const { address } = useConnection();
  const publicClient = usePublicClient();
  const tokens = useMemo(() => getTokenOptions(), []);

  const [balances, setBalances] = useState<Record<string, bigint>>({});
  const [allowances, setAllowances] = useState<Record<string, bigint>>({});

  const refresh = useCallback(async () => {
    if (
      !address ||
      !publicClient ||
      !routerAddress ||
      !tokenAAddress ||
      !tokenBAddress
    ) {
      setBalances({});
      setAllowances({});
      return;
    }

    const spender = routerAddress;
    const tokenAddresses = [tokenAAddress, tokenBAddress] as const;
    const nextBalances: Record<string, bigint> = {};
    const nextAllowances: Record<string, bigint> = {};

    await Promise.all(
      tokenAddresses.map(async (tokenAddress) => {
        const [balance, allowance] = await Promise.all([
          publicClient.readContract({
            address: tokenAddress,
            abi: erc20Abi,
            functionName: "balanceOf",
            args: [address],
          }),
          publicClient.readContract({
            address: tokenAddress,
            abi: erc20Abi,
            functionName: "allowance",
            args: [address, spender],
          }),
        ]);

        nextBalances[tokenAddress.toLowerCase()] = balance;
        nextAllowances[tokenAddress.toLowerCase()] = allowance;
      }),
    );

    setBalances(nextBalances);
    setAllowances(nextAllowances);
  }, [address, publicClient]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { tokens, balances, allowances, refresh };
}
