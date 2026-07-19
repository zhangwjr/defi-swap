// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

import {MockERC20} from "../src/MockERC20.sol";
import {AMMPair} from "../src/AMMPair.sol";
import {AMMRouter} from "../src/AMMRouter.sol";
import {AMMLibrary} from "../src/libraries/AMMLibrary.sol";

contract AMMRouterTest is Test {
    MockERC20 internal tokenA;
    MockERC20 internal tokenB;
    AMMPair internal pair;
    AMMRouter internal router;

    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");

    uint256 internal constant INITIAL_MINT = 1_000_000 ether;

    function setUp() public {
        tokenA = new MockERC20("Token A", "TKA", 18);
        tokenB = new MockERC20("Token B", "TKB", 18);
        pair = new AMMPair(address(tokenA), address(tokenB));
        router = new AMMRouter(address(pair));

        tokenA.mint(alice, INITIAL_MINT);
        tokenB.mint(alice, INITIAL_MINT);
        tokenA.mint(bob, INITIAL_MINT);
        tokenB.mint(bob, INITIAL_MINT);

        vm.startPrank(alice);
        tokenA.approve(address(router), type(uint256).max);
        tokenB.approve(address(router), type(uint256).max);
        IERC20(address(pair)).approve(address(router), type(uint256).max);
        vm.stopPrank();

        vm.startPrank(bob);
        tokenA.approve(address(router), type(uint256).max);
        tokenB.approve(address(router), type(uint256).max);
        vm.stopPrank();
    }

    function test_addLiquidity_and_getReserves() public {
        vm.prank(alice);
        (uint256 amountA, uint256 amountB, uint256 liquidity) = router.addLiquidity(
            address(tokenA),
            address(tokenB),
            100 ether,
            200 ether,
            0,
            0,
            alice,
            block.timestamp + 1 hours
        );

        assertEq(amountA, 100 ether);
        assertEq(amountB, 200 ether);
        assertGt(liquidity, 0);

        (uint112 r0, uint112 r1,) = router.getReserves();
        assertEq(uint256(r0) + uint256(r1), 300 ether);
        assertEq(pair.balanceOf(alice), liquidity);
    }

    function test_swapExactTokensForTokens() public {
        _seedLiquidity();

        uint256 amountIn = 10 ether;
        uint256 expectedOut = router.getAmountOut(amountIn, address(tokenA));
        assertGt(expectedOut, 0);

        uint256 bobBBefore = tokenB.balanceOf(bob);

        address[] memory path = new address[](2);
        path[0] = address(tokenA);
        path[1] = address(tokenB);

        vm.prank(bob);
        uint256[] memory amounts = router.swapExactTokensForTokens(
            amountIn, expectedOut, path, bob, block.timestamp + 1 hours
        );

        assertEq(amounts[0], amountIn);
        assertEq(amounts[1], expectedOut);
        assertEq(tokenB.balanceOf(bob), bobBBefore + expectedOut);
    }

    function test_swap_reverts_on_slippage() public {
        _seedLiquidity();

        address[] memory path = new address[](2);
        path[0] = address(tokenA);
        path[1] = address(tokenB);

        uint256 amountIn = 10 ether;
        uint256 expectedOut = router.getAmountOut(amountIn, address(tokenA));

        vm.prank(bob);
        vm.expectRevert(AMMRouter.InsufficientOutputAmount.selector);
        router.swapExactTokensForTokens(
            amountIn, expectedOut + 1, path, bob, block.timestamp + 1 hours
        );
    }

    function test_removeLiquidity() public {
        vm.prank(alice);
        (,, uint256 liquidity) = router.addLiquidity(
            address(tokenA),
            address(tokenB),
            100 ether,
            100 ether,
            0,
            0,
            alice,
            block.timestamp + 1 hours
        );

        uint256 aliceABefore = tokenA.balanceOf(alice);
        uint256 aliceBBefore = tokenB.balanceOf(alice);

        vm.prank(alice);
        (uint256 amountA, uint256 amountB) = router.removeLiquidity(
            address(tokenA),
            address(tokenB),
            liquidity,
            0,
            0,
            alice,
            block.timestamp + 1 hours
        );

        assertGt(amountA, 0);
        assertGt(amountB, 0);
        assertEq(tokenA.balanceOf(alice), aliceABefore + amountA);
        assertEq(tokenB.balanceOf(alice), aliceBBefore + amountB);
        assertEq(pair.balanceOf(alice), 0);
    }

    function test_quote_matches_reserves_ratio() public {
        _seedLiquidity();

        uint256 amountA = 50 ether;
        uint256 amountB = router.quote(amountA, address(tokenA));

        (uint256 reserveA, uint256 reserveB) =
            AMMLibrary.getReserves(address(pair), address(tokenA), address(tokenB));
        assertEq(amountB, (amountA * reserveB) / reserveA);
    }

    function test_expired_deadline_reverts() public {
        vm.prank(alice);
        vm.expectRevert(AMMRouter.Expired.selector);
        router.addLiquidity(
            address(tokenA),
            address(tokenB),
            1 ether,
            1 ether,
            0,
            0,
            alice,
            block.timestamp - 1
        );
    }

    function _seedLiquidity() internal {
        vm.prank(alice);
        router.addLiquidity(
            address(tokenA),
            address(tokenB),
            1_000 ether,
            1_000 ether,
            0,
            0,
            alice,
            block.timestamp + 1 hours
        );
    }
}
