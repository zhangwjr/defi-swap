"use client";

import { formatUnits } from "viem";
import { useLiquidity } from "@/hooks/useLiquidity";
import { shortenHash } from "@/lib/format";

export function LiquidityPanel() {
  const liq = useLiquidity();

  if (!liq.isConnected) {
    return (
      <section className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h2 className="text-lg font-semibold text-zinc-900">Liquidity</h2>
        <p className="mt-2 text-sm text-zinc-500">请先连接钱包（Sepolia）。</p>
      </section>
    );
  }

  if (!liq.configured) {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-8">
        <h2 className="text-lg font-semibold text-amber-900">合约未配置</h2>
        <p className="mt-2 text-sm text-amber-800">
          请先部署合约并填写 <code className="rounded bg-amber-100 px-1">.env.local</code>。
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-zinc-900">Liquidity</h2>
          <p className="mt-1 text-sm text-zinc-500">添加 / 移除流动性</p>
        </div>
        <div className="flex rounded-full bg-zinc-100 p-1 text-sm">
          <button
            type="button"
            onClick={() => liq.setMode("add")}
            className={`rounded-full px-3 py-1 ${
              liq.mode === "add" ? "bg-white font-medium text-zinc-900 shadow-sm" : "text-zinc-500"
            }`}
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => liq.setMode("remove")}
            className={`rounded-full px-3 py-1 ${
              liq.mode === "remove" ? "bg-white font-medium text-zinc-900 shadow-sm" : "text-zinc-500"
            }`}
          >
            Remove
          </button>
        </div>
      </div>

      {liq.pool ? (
        <div className="mb-4 grid gap-2 rounded-xl bg-zinc-50 p-4 text-sm text-zinc-600 sm:grid-cols-2">
          <p>
            Reserve0: {formatUnits(liq.pool.reserve0, 18)}
          </p>
          <p>
            Reserve1: {formatUnits(liq.pool.reserve1, 18)}
          </p>
          <p>
            你的 LP: {formatUnits(liq.pool.lpBalance, 18)}
          </p>
          <p>
            LP 总量: {formatUnits(liq.pool.lpTotalSupply, 18)}
          </p>
        </div>
      ) : null}

      {liq.mode === "add" ? (
        <div className="space-y-3">
          <AmountInput
            label={liq.tokenA?.symbol ?? "Token A"}
            value={liq.amountA}
            onChange={(v) => liq.syncCounterpart("A", v)}
            balance={
              liq.tokenA
                ? formatUnits(
                    liq.balances[liq.tokenA.address.toLowerCase()] ?? 0n,
                    liq.tokenA.decimals,
                  )
                : "0"
            }
          />
          <AmountInput
            label={liq.tokenB?.symbol ?? "Token B"}
            value={liq.amountB}
            onChange={(v) => liq.syncCounterpart("B", v)}
            balance={
              liq.tokenB
                ? formatUnits(
                    liq.balances[liq.tokenB.address.toLowerCase()] ?? 0n,
                    liq.tokenB.decimals,
                  )
                : "0"
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          <AmountInput
            label="LP Token"
            value={liq.lpAmount}
            onChange={liq.setLpAmount}
            balance={liq.pool ? formatUnits(liq.pool.lpBalance, 18) : "0"}
            onMax={liq.setMaxLp}
          />
        </div>
      )}

      <label className="mt-4 flex items-center gap-2 text-sm text-zinc-600">
        滑点
        <select
          value={liq.slippageBps}
          onChange={(e) => liq.setSlippageBps(Number(e.target.value))}
          className="rounded-lg border border-zinc-200 px-2 py-1"
        >
          <option value={10}>0.1%</option>
          <option value={50}>0.5%</option>
          <option value={100}>1%</option>
        </select>
      </label>

      {liq.status ? (
        <p
          className={`mt-4 rounded-xl px-4 py-3 text-sm ${
            liq.step === "error"
              ? "bg-rose-50 text-rose-700"
              : liq.step === "success"
                ? "bg-teal-50 text-teal-700"
                : "bg-sky-50 text-sky-700"
          }`}
        >
          {liq.status}
        </p>
      ) : null}

      {liq.txHash && liq.explorerUrl ? (
        <p className="mt-3 text-sm text-zinc-600">
          Tx：{" "}
          <a
            href={liq.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-teal-700 hover:underline"
          >
            {shortenHash(liq.txHash)}
          </a>
        </p>
      ) : null}

      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={() =>
            void (liq.mode === "add" ? liq.addLiquidity() : liq.removeLiquidity())
          }
          disabled={liq.isBusy}
          className="flex-1 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {liq.isBusy
            ? liq.step === "approving"
              ? "授权中..."
              : "交易中..."
            : liq.mode === "add"
              ? "添加流动性"
              : "移除流动性"}
        </button>

        {liq.step === "success" || liq.step === "error" ? (
          <button
            type="button"
            onClick={liq.reset}
            className="rounded-xl border border-zinc-200 px-4 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            继续
          </button>
        ) : null}
      </div>
    </section>
  );
}

function AmountInput({
  label,
  value,
  onChange,
  balance,
  onMax,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  balance: string;
  onMax?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-zinc-100 bg-zinc-50 p-4">
      <div className="mb-2 flex items-center justify-between text-sm text-zinc-500">
        <span>{label}</span>
        <button type="button" onClick={onMax} className="hover:text-zinc-800">
          余额 {Number(balance).toLocaleString(undefined, { maximumFractionDigits: 6 })}
          {onMax ? " · MAX" : ""}
        </button>
      </div>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="0.0"
        className="w-full bg-transparent text-2xl font-medium text-zinc-900 outline-none placeholder:text-zinc-300"
      />
    </div>
  );
}
