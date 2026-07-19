"use client";

import { useEffect } from "react";
import {
  useConnect,
  useConnection,
  useConnectors,
  useDisconnect,
  useSwitchChain,
} from "wagmi";
import { chain } from "@/lib/config";
import { shortenAddress } from "@/lib/format";

export function ConnectWallet() {
  const { address, isConnected, chainId, isConnecting } = useConnection();
  const connectors = useConnectors();
  const { mutate: connect, isPending: isConnectPending, error: connectError } =
    useConnect();
  const { mutate: disconnect } = useDisconnect();
  const { mutate: switchChain, error: switchError } = useSwitchChain();

  const connector = connectors[0];
  const wrongNetwork = isConnected && chainId !== chain.id;

  useEffect(() => {
    if (wrongNetwork) {
      switchChain({ chainId: chain.id });
    }
  }, [switchChain, wrongNetwork]);

  const errorMessage = (() => {
    if (!connector) return "未检测到 MetaMask 或其他 Web3 钱包";
    if (connectError) return connectError.message;
    if (switchError) return `请切换到 ${chain.name}`;
    return undefined;
  })();

  const isBusy = isConnecting || isConnectPending;

  return (
    <div className="flex flex-col items-end gap-2">
      {errorMessage ? (
        <p className="max-w-xs text-right text-sm text-rose-600">{errorMessage}</p>
      ) : null}

      {isConnected && address ? (
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-teal-50 px-3 py-1 text-sm font-medium text-teal-700 ring-1 ring-teal-200">
            {wrongNetwork ? "Wrong Network" : shortenAddress(address)}
          </span>
          <button
            type="button"
            onClick={() => disconnect()}
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            断开
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => connector && connect({ connector, chainId: chain.id })}
          disabled={isBusy || !connector}
          className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isBusy ? "连接中..." : "连接钱包"}
        </button>
      )}
    </div>
  );
}
