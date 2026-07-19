// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";

import {MockERC20} from "../src/MockERC20.sol";
import {AMMPair} from "../src/AMMPair.sol";
import {AMMRouter} from "../src/AMMRouter.sol";

/// @title Deploy
/// @notice Deploy TokenA/TokenB + Pair + Router to Sepolia and seed initial liquidity
/// @dev forge script script/Deploy.s.sol:Deploy --rpc-url $SEPOLIA_RPC_URL --account <keystore> --broadcast --verify
contract Deploy is Script {
    uint256 internal constant FAUCET_AMOUNT = 1_000_000 ether;
    uint256 internal constant SEED_LIQUIDITY = 10_000 ether;

    function run() external {
        // Signer comes from CLI: --account <name> (Foundry keystore)
        // msg.sender stays Foundry DefaultSender; readCallers() returns the real broadcaster.
        vm.startBroadcast();
        (, address deployer,) = vm.readCallers();

        MockERC20 tokenA = new MockERC20("DeFi Swap Token A", "DSWA", 18);
        MockERC20 tokenB = new MockERC20("DeFi Swap Token B", "DSWB", 18);

        AMMPair pair = new AMMPair(address(tokenA), address(tokenB));
        AMMRouter router = new AMMRouter(address(pair));

        tokenA.mint(deployer, FAUCET_AMOUNT);
        tokenB.mint(deployer, FAUCET_AMOUNT);

        tokenA.approve(address(router), SEED_LIQUIDITY);
        tokenB.approve(address(router), SEED_LIQUIDITY);

        router.addLiquidity(
            address(tokenA),
            address(tokenB),
            SEED_LIQUIDITY,
            SEED_LIQUIDITY,
            0,
            0,
            deployer,
            block.timestamp + 1 hours
        );

        vm.stopBroadcast();

        console2.log("Network: Sepolia");
        console2.log("Deployer:", deployer);
        console2.log("TokenA:", address(tokenA));
        console2.log("TokenB:", address(tokenB));
        console2.log("Pair:", address(pair));
        console2.log("Router:", address(router));
        console2.log("Seed liquidity:", SEED_LIQUIDITY);
    }
}
