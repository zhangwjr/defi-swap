"use client";

import { formatUnits } from "viem";
import { useSwap } from "@/hooks/useSwap";
import { shortenHash } from "@/lib/format";

export function SwapPanel() {
  const swap = useSwap();

  if (!swap.isConnected) {
    return (
      <section className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h2 className="text-lg font-semibold text-zinc-900">Swap</h2>
        <p className="mt-2 text-sm text-zinc-500">请先连接钱包（Sepolia）。</p>
      </section>
    );
  }

  if (!swap.configured) {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-8">
        <h2 className="text-lg font-semibold text-amber-900">合约未配置</h2>
        <p className="mt-2 text-sm text-amber-800">
          请在 <code className="rounded bg-amber-100 px-1">frontend/.env.local</code>{" "}
          填写 Router / Token / Pair 地址。
        </p>
      </section>
    );
  }

  const parsedOk = swap.amountOut > 0n && Number(swap.amountIn) > 0;

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-zinc-900">Swap</h2>
          <p className="mt-1 text-sm text-zinc-500">精确输入兑换 · 0.3% 手续费</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-zinc-600">
          滑点
          <select
            value={swap.slippageBps}
            onChange={(e) => swap.setSlippageBps(Number(e.target.value))}
            className="rounded-lg border border-zinc-200 px-2 py-1"
          >
            <option value={10}>0.1%</option>
            <option value={50}>0.5%</option>
            <option value={100}>1%</option>
            <option value={300}>3%</option>
          </select>
        </label>
      </div>

      <div className="space-y-3">
        <TokenBox
          label="支付"
          tokens={swap.tokens}
          selected={swap.tokenIn}
          onSelect={(addr) => {
            if (addr === swap.tokenOut) {
              swap.flipTokens();
            } else {
              swap.setTokenIn(addr);
            }
          }}
          amount={swap.amountIn}
          onAmountChange={swap.setAmountIn}
          balance={
            swap.tokenInMeta
              ? formatUnits(swap.balanceIn, swap.tokenInMeta.decimals)
              : "0"
          }
          onMax={swap.setMax}
        />

        <div className="flex justify-center">
          <button
            type="button"
            onClick={swap.flipTokens}
            className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-sm text-zinc-700 transition hover:bg-zinc-100"
          >
            ↕
          </button>
        </div>

        <TokenBox
          label="得到（预估）"
          tokens={swap.tokens}
          selected={swap.tokenOut}
          onSelect={(addr) => {
            if (addr === swap.tokenIn) {
              swap.flipTokens();
            } else {
              swap.setTokenOut(addr);
            }
          }}
          amount={
            swap.tokenOutMeta && swap.amountOut > 0n
              ? formatUnits(swap.amountOut, swap.tokenOutMeta.decimals)
              : ""
          }
          onAmountChange={() => undefined}
          readOnly
          balance={undefined}
        />
      </div>

      {swap.amountOut > 0n && swap.tokenOutMeta ? (
        <p className="mt-4 text-sm text-zinc-500">
          最少得到（滑点后）：{" "}
          {formatUnits(swap.amountOutMin, swap.tokenOutMeta.decimals)}{" "}
          {swap.tokenOutMeta.symbol}
        </p>
      ) : null}

      {swap.status ? (
        <p
          className={`mt-4 rounded-xl px-4 py-3 text-sm ${
            swap.step === "error"
              ? "bg-rose-50 text-rose-700"
              : swap.step === "success"
                ? "bg-teal-50 text-teal-700"
                : "bg-sky-50 text-sky-700"
          }`}
        >
          {swap.status}
        </p>
      ) : null}

      {swap.txHash && swap.explorerUrl ? (
        <p className="mt-3 text-sm text-zinc-600">
          Tx：{" "}
          <a
            href={swap.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-teal-700 hover:underline"
          >
            {shortenHash(swap.txHash)}
          </a>
        </p>
      ) : null}

      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={() => void swap.execute()}
          disabled={!parsedOk || swap.isBusy}
          className="flex-1 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {swap.isBusy
            ? swap.step === "approving"
              ? "授权中..."
              : "交易中..."
            : swap.needsApproval
              ? "授权并 Swap"
              : "Swap"}
        </button>

        {swap.step === "success" || swap.step === "error" ? (
          <button
            type="button"
            onClick={swap.reset}
            className="rounded-xl border border-zinc-200 px-4 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            继续
          </button>
        ) : null}
      </div>

    </section>
  );
}

function TokenBox({
  label,
  tokens,
  selected,
  onSelect,
  amount,
  onAmountChange,
  balance,
  onMax,
  readOnly,
}: {
  label: string;
  tokens: { address: `0x${string}`; symbol: string }[];
  selected?: `0x${string}`;
  onSelect: (address: `0x${string}`) => void;
  amount: string;
  onAmountChange: (value: string) => void;
  balance?: string;
  onMax?: () => void;
  readOnly?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-zinc-100 bg-zinc-50 p-4">
      <div className="mb-2 flex items-center justify-between text-sm text-zinc-500">
        <span>{label}</span>
        {balance !== undefined ? (
          <button
            type="button"
            onClick={onMax}
            className="hover:text-zinc-800"
          >
            余额 {Number(balance).toLocaleString(undefined, { maximumFractionDigits: 6 })}
            {onMax ? " · MAX" : ""}
          </button>
        ) : null}
      </div>
      <div className="flex items-center gap-3">
        <input
          type="text"
          inputMode="decimal"
          value={amount}
          readOnly={readOnly}
          onChange={(e) => onAmountChange(e.target.value)}
          placeholder="0.0"
          className="w-full bg-transparent text-2xl font-medium text-zinc-900 outline-none placeholder:text-zinc-300"
        />
        <select
          value={selected}
          onChange={(e) => onSelect(e.target.value as `0x${string}`)}
          className="rounded-full border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-800"
        >
          {tokens.map((token) => (
            <option key={token.address} value={token.address}>
              {token.symbol}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
