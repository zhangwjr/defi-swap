# defi-swap

Uniswap 风格 AMM（\(x \cdot y = k\)）合约工程，基于 **Foundry**，目标网络 **Ethereum Sepolia**。

## 合约模块

| 合约 | 说明 |
|------|------|
| `MockERC20.sol` | 可 mint 的测试 Token（DSWA / DSWB） |
| `AMMPair.sol` | 恒定乘积池 + LP Token，0.3% 手续费 |
| `AMMRouter.sol` | 用户入口：`addLiquidity` / `removeLiquidity` / `swapExactTokensForTokens` |
| `libraries/AMMLibrary.sol` | 报价与储备量辅助函数 |

## 快速开始

```bash
# 编译
forge build

# 测试
forge test -vv

# Gas 报告
forge test --gas-report
```

## 部署到 Sepolia

1. 配置环境变量：

```bash
cp .env.example .env
# 填写 PRIVATE_KEY、SEPOLIA_RPC_URL（可选 ETHERSCAN_API_KEY）
```

2. 确保部署账户有 Sepolia ETH（水龙头）。

3. 部署并播种初始流动性：

```bash
source .env

forge script script/Deploy.s.sol:Deploy \
  --rpc-url $SEPOLIA_RPC_URL \
  --broadcast \
  --verify
```

部署脚本会输出 `TokenA` / `TokenB` / `Pair` / `Router` 地址，供前端使用。

## 核心接口

```solidity
// 加流动性
router.addLiquidity(tokenA, tokenB, amountADesired, amountBDesired, amountAMin, amountBMin, to, deadline)

// 撤流动性
router.removeLiquidity(tokenA, tokenB, liquidity, amountAMin, amountBMin, to, deadline)

// 精确输入 Swap
router.swapExactTokensForTokens(amountIn, amountOutMin, path, to, deadline)

// 读报价（前端也可本地按 getReserves 计算）
router.getAmountOut(amountIn, tokenIn)
router.getReserves()
```

## 报价公式（0.3% fee）

\[
amountOut = \frac{amountIn \times 997 \times reserveOut}{reserveIn \times 1000 + amountIn \times 997}
\]

## 目录结构

```text
defi-swap/
├── src/
│   ├── MockERC20.sol
│   ├── AMMPair.sol
│   ├── AMMRouter.sol
│   ├── interfaces/
│   └── libraries/
├── test/
│   └── AMMRouter.t.sol
├── script/
│   └── Deploy.s.sol
└── foundry.toml
```

## 前端

```bash
cd frontend
cp .env.example .env.local
# 填入 Sepolia 部署后的 Router / Pair / TokenA / TokenB 地址

npm install
npm run dev
```

打开 http://localhost:3000

功能：

- Swap：Token 选择、余额、报价、滑点、approve → `swapExactTokensForTokens`
- Liquidity：Add / Remove，双边数量联动、LP 余额展示
- Pending 展示 Tx Hash（Sepolia Etherscan）；失败解析友好错误

## 下一步

- [ ] 部署到 Sepolia 并写入 `frontend/.env.local`
- [ ] 端到端联调 Swap / Add Liquidity

## License

MIT
