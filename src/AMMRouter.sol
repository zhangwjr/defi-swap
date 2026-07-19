// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

import {AMMPair} from "./AMMPair.sol";
import {AMMLibrary} from "./libraries/AMMLibrary.sol";
import {IAMMPair} from "./interfaces/IAMMPair.sol";

/// @title AMMRouter
/// @notice User-facing entry for add/remove liquidity and token swaps
contract AMMRouter {
    address public immutable pair;
    address public immutable token0;
    address public immutable token1;

    event LiquidityAdded(address indexed provider, uint256 amountA, uint256 amountB, uint256 liquidity);
    event LiquidityRemoved(address indexed provider, uint256 amountA, uint256 amountB, uint256 liquidity);
    event SwapExactTokensForTokens(
        address indexed sender, address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut
    );

    error Expired();
    error InsufficientAAmount();
    error InsufficientBAmount();
    error InsufficientOutputAmount();
    error InvalidPath();
    error TransferFailed();

    constructor(address pair_) {
        pair = pair_;
        token0 = IAMMPair(pair_).token0();
        token1 = IAMMPair(pair_).token1();
    }

    modifier ensure(uint256 deadline) {
        if (deadline < block.timestamp) revert Expired();
        _;
    }

    function getReserves() external view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast) {
        return IAMMPair(pair).getReserves();
    }

    function getAmountOut(uint256 amountIn, address tokenIn) external view returns (uint256 amountOut) {
        (uint256 reserveIn, uint256 reserveOut) = _reserves(tokenIn);
        amountOut = AMMLibrary.getAmountOut(amountIn, reserveIn, reserveOut);
    }

    function quote(uint256 amountA, address tokenA) external view returns (uint256 amountB) {
        (uint256 reserveA, uint256 reserveB) = AMMLibrary.getReserves(pair, tokenA, _other(tokenA));
        amountB = AMMLibrary.quote(amountA, reserveA, reserveB);
    }

    function addLiquidity(
        address tokenA,
        address tokenB,
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin,
        address to,
        uint256 deadline
    ) external ensure(deadline) returns (uint256 amountA, uint256 amountB, uint256 liquidity) {
        _validatePair(tokenA, tokenB);
        (amountA, amountB) = _computeLiquidityAmounts(tokenA, amountADesired, amountBDesired, amountAMin, amountBMin);

        _pull(tokenA, pair, amountA);
        _pull(tokenB, pair, amountB);
        liquidity = AMMPair(pair).mint(to);

        emit LiquidityAdded(msg.sender, amountA, amountB, liquidity);
    }

    function removeLiquidity(
        address tokenA,
        address tokenB,
        uint256 liquidity,
        uint256 amountAMin,
        uint256 amountBMin,
        address to,
        uint256 deadline
    ) external ensure(deadline) returns (uint256 amountA, uint256 amountB) {
        _validatePair(tokenA, tokenB);

        _pull(pair, pair, liquidity);
        (amountA, amountB) = _burnLiquidity(tokenA, to);

        if (amountA < amountAMin) revert InsufficientAAmount();
        if (amountB < amountBMin) revert InsufficientBAmount();

        emit LiquidityRemoved(msg.sender, amountA, amountB, liquidity);
    }

    function swapExactTokensForTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external ensure(deadline) returns (uint256[] memory amounts) {
        if (path.length != 2) revert InvalidPath();
        _validatePair(path[0], path[1]);

        uint256 amountOut = _quoteOut(amountIn, path[0]);
        if (amountOut < amountOutMin) revert InsufficientOutputAmount();

        amounts = new uint256[](2);
        amounts[0] = amountIn;
        amounts[1] = amountOut;

        _pull(path[0], pair, amountIn);
        _swap(path[0], amountOut, to);

        emit SwapExactTokensForTokens(msg.sender, path[0], path[1], amountIn, amountOut);
    }

    function _quoteOut(uint256 amountIn, address tokenIn) private view returns (uint256) {
        (uint256 reserveIn, uint256 reserveOut) = _reserves(tokenIn);
        return AMMLibrary.getAmountOut(amountIn, reserveIn, reserveOut);
    }

    function _computeLiquidityAmounts(
        address tokenA,
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin
    ) private view returns (uint256 amountA, uint256 amountB) {
        (uint256 reserveA, uint256 reserveB) = AMMLibrary.getReserves(pair, tokenA, _other(tokenA));

        if (reserveA == 0 && reserveB == 0) {
            return (amountADesired, amountBDesired);
        }

        uint256 amountBOptimal = AMMLibrary.quote(amountADesired, reserveA, reserveB);
        if (amountBOptimal <= amountBDesired) {
            if (amountBOptimal < amountBMin) revert InsufficientBAmount();
            return (amountADesired, amountBOptimal);
        }

        uint256 amountAOptimal = AMMLibrary.quote(amountBDesired, reserveB, reserveA);
        if (amountAOptimal > amountADesired || amountAOptimal < amountAMin) revert InsufficientAAmount();
        return (amountAOptimal, amountBDesired);
    }

    function _burnLiquidity(address tokenA, address to) private returns (uint256 amountA, uint256 amountB) {
        (uint256 amount0, uint256 amount1) = AMMPair(pair).burn(to);
        (amountA, amountB) = tokenA == token0 ? (amount0, amount1) : (amount1, amount0);
    }

    function _swap(address tokenIn, uint256 amountOut, address to) private {
        if (tokenIn == token0) {
            AMMPair(pair).swap(0, amountOut, to);
        } else {
            AMMPair(pair).swap(amountOut, 0, to);
        }
    }

    function _reserves(address tokenIn) private view returns (uint256 reserveIn, uint256 reserveOut) {
        return AMMLibrary.getReserves(pair, tokenIn, _other(tokenIn));
    }

    function _other(address token) private view returns (address) {
        if (token == token0) return token1;
        if (token == token1) return token0;
        revert InvalidPath();
    }

    function _validatePair(address tokenA, address tokenB) private view {
        (address sorted0, address sorted1) = AMMLibrary.sortTokens(tokenA, tokenB);
        if (sorted0 != token0 || sorted1 != token1) revert InvalidPath();
    }

    function _pull(address token, address to, uint256 amount) private {
        bool ok = IERC20(token).transferFrom(msg.sender, to, amount);
        if (!ok) revert TransferFailed();
    }
}
