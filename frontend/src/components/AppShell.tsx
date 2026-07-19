"use client";

import { useState } from "react";
import { ConnectWallet } from "@/components/ConnectWallet";
import { LiquidityPanel } from "@/components/LiquidityPanel";
import { SwapPanel } from "@/components/SwapPanel";
import { Providers } from "@/lib/providers";
import {
  explorerAddressUrl,
  pairAddress,
  routerAddress,
  tokenAAddress,
  tokenBAddress,
} from "@/lib/config";

type Tab = "swap" | "liquidity";

export function AppShell() {
  const [tab, setTab] = useState<Tab>("swap");

  return (
    <Providers>
      <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#d9f3ef_0%,_#f4f4f5_45%,_#fafafa_100%)]">
        <header className="border-b border-zinc-200/80 bg-white/80 backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-col gap-4 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-teal-700">defi-swap</p>
              <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
                Swap Dashboard
              </h1>
              <p className="mt-1 text-sm text-zinc-500">
                Sepolia · Uniswap 风格 AMM
              </p>
            </div>
            <ConnectWallet />
          </div>
        </header>

        <main className="mx-auto grid max-w-5xl gap-6 px-6 py-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="space-y-4">
            <div className="flex gap-2">
              <TabButton active={tab === "swap"} onClick={() => setTab("swap")}>
                Swap
              </TabButton>
              <TabButton
                active={tab === "liquidity"}
                onClick={() => setTab("liquidity")}
              >
                Liquidity
              </TabButton>
            </div>

            {tab === "swap" ? <SwapPanel /> : <LiquidityPanel />}
          </div>

          <aside className="space-y-4">
            <section className="rounded-2xl border border-zinc-200 bg-white/90 p-6 shadow-sm">
              <h3 className="text-sm font-semibold text-zinc-900">使用说明</h3>
              <ol className="mt-3 space-y-2 text-sm text-zinc-600">
                <li>1. 连接 MetaMask，网络切换到 Sepolia</li>
                <li>2. 如无测试币，可对 MockERC20 调用 mint（部署账户）</li>
                <li>3. Swap：输入数量 → approve → swapExactTokensForTokens</li>
                <li>4. Liquidity：双边注入或按比例输入，领取 LP</li>
              </ol>
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white/90 p-6 shadow-sm">
              <h3 className="text-sm font-semibold text-zinc-900">合约地址</h3>
              <div className="mt-3 space-y-2 text-sm text-zinc-600">
                <AddressRow label="Router" address={routerAddress} />
                <AddressRow label="Pair" address={pairAddress} />
                <AddressRow label="Token A" address={tokenAAddress} />
                <AddressRow label="Token B" address={tokenBAddress} />
              </div>
            </section>
          </aside>
        </main>
      </div>
    </Providers>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-4 py-2 text-sm font-medium transition ${
        active
          ? "bg-teal-700 text-white"
          : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
      }`}
    >
      {children}
    </button>
  );
}

function AddressRow({
  label,
  address,
}: {
  label: string;
  address?: `0x${string}`;
}) {
  if (!address || address === "0x0000000000000000000000000000000000000000") {
    return (
      <p>
        <span className="font-medium text-zinc-800">{label}:</span> 未配置
      </p>
    );
  }

  return (
    <p className="break-all">
      <span className="font-medium text-zinc-800">{label}:</span>{" "}
      <a
        href={explorerAddressUrl(address)}
        target="_blank"
        rel="noreferrer"
        className="text-teal-700 hover:underline"
      >
        {address}
      </a>
    </p>
  );
}
