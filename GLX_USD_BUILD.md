# GLX-USD local build and tests

Local build/test tooling for `GLX_USD_Token.sol` (GlobalLink Settlement Unit, `GLX-USD`), plus a Sepolia-only (testnet) deployment setup described in `GLX_SEPOLIA_DEPLOY.md`. No mainnet network is configured, and nothing in this repository has been deployed to a public network.

## Pinned versions

| Component | Version |
| --- | --- |
| Solidity pragma | `pragma solidity 0.8.28;` (exact) |
| Hardhat compiler | `0.8.28` |
| `@openzeppelin/contracts` | `5.4.0` |
| `hardhat` | `2.29.2` |
| `@nomicfoundation/hardhat-toolbox` | `5.0.0` |

Exact dependency versions are locked in `package-lock.json`.

The canonical source stays at the repository root (`GLX_USD_Token.sol`) so `tri-installer.sh`, which moves that root file, keeps working. `contracts/GLX_USD_Token.sol` is an identical copy of it so Hardhat can compile it without scanning `node_modules`; keep the two files in sync when editing.

## Commands

```bash
npm ci
npm run check:spans   # fails if Markdown [span_n](start_span)/[span_n](end_span) tokens are present
npm run compile
npm test              # runs on the in-process Hardhat network (chainId 31337)
```

Sepolia deployment (testnet only, decisions required first): see `GLX_SEPOLIA_DEPLOY.md`. `npm run deploy:sepolia` refuses every network except Sepolia.

## Roles and governance boundary

- `centralController` is the only address that can `mint` and `burn`. It stays separate from the OpenZeppelin `owner()`.
- The deployer is the initial owner (`Ownable(msg.sender)`). The constructor signature is unchanged: `constructor(address _centralController)`.
- The owner can call `updateCentralController(address)` (zero address rejected, emits `CentralControllerUpdated`) to recover from a lost controller key.
- The owner can call `pause()` / `unpause()`. While paused, mint, burn, transfers, and transferFrom revert.
- Supply is uncapped by default (`maxSupply == 0`), matching the original design. The owner may set a non-zero `maxSupply`; it cannot be set below the current total supply, and setting it back to 0 removes the cap.
- `burn(from, amount)` still burns any holder's balance without an allowance, as in the original design. That centralized controller capability is unchanged.
- `contracts/GLXController.sol` is the mint/burn controller intended to sit in `centralController`, administered by a multisig (Safe). The Sepolia deploy sequence rotates `centralController` to it and `owner()` to the Safe, leaving the deployer with no power.
