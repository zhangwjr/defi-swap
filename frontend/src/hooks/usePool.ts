"use client";

import { useCallback, useEffect, useState } from "react";
import { useConnection, usePublicClient } from "wagmi";
import { pairAbi, routerAbi } from "@/lib/abi";
import {
  isConfigured,
  pairAddress,
  routerAddress,
  tokenAAddress,
  tokenBAddress,
} from "@/lib/config";

export type PoolState = {
  token0: `0x${string}`;
  token1: `0x${string}`;
  reserve0: bigint;
  reserve1: bigint;
  lpTotalSupply: bigint;
  lpBalance: bigint;
};

export function usePool() {
  const { address } = useConnection();
  const publicClient = usePublicClient();
  const [pool, setPool] = useState<PoolState | null>(null);
  const [error, setError] = useState<string | undefined>();
  const configured = isConfigured();

  const refresh = useCallback(async () => {
    if (!configured || !publicClient || !routerAddress || !pairAddress) {
      setPool(null);
      return;
    }

    try {
      const [token0, token1, reserves, lpTotalSupply, lpBalance] =
        await Promise.all([
          publicClient.readContract({
            address: routerAddress,
            abi: routerAbi,
            functionName: "token0",
          }),
          publicClient.readContract({
            address: routerAddress,
            abi: routerAbi,
            functionName: "token1",
          }),
          publicClient.readContract({
            address: routerAddress,
            abi: routerAbi,
            functionName: "getReserves",
          }),
          publicClient.readContract({
            address: pairAddress,
            abi: pairAbi,
            functionName: "totalSupply",
          }),
          address
            ? publicClient.readContract({
                address: pairAddress,
                abi: pairAbi,
                functionName: "balanceOf",
                args: [address],
              })
            : Promise.resolve(0n),
        ]);

      setPool({
        token0,
        token1,
        reserve0: reserves[0],
        reserve1: reserves[1],
        lpTotalSupply,
        lpBalance,
      });
      setError(undefined);
    } catch (err) {
      setPool(null);
      setError(
        err instanceof Error
          ? `读取池子失败：${err.message}`
          : "读取池子失败，请检查合约地址与网络。",
      );
    }
  }, [address, configured, publicClient]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const reserveOf = useCallback(
    (token: `0x${string}` | undefined) => {
      if (!pool || !token) {
        return 0n;
      }

      if (token.toLowerCase() === pool.token0.toLowerCase()) {
        return pool.reserve0;
      }

      if (token.toLowerCase() === pool.token1.toLowerCase()) {
        return pool.reserve1;
      }

      return 0n;
    },
    [pool],
  );

  return {
    configured,
    pool,
    error,
    refresh,
    reserveOf,
    tokenAAddress,
    tokenBAddress,
  };
}
