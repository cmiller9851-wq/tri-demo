# GLX-USD Sepolia deployment setup (testnet only)

This adds a Sepolia-only deployment path for `GLX_USD_Token`
(GlobalLink Settlement Unit, `GLX-USD`). **Nothing has been deployed.**
There is no mainnet network configured anywhere in this repository, and
the deploy script refuses every network except Sepolia (chainId 11155111),
including the local Hardhat network. No keys, RPC URLs, or addresses are
stored in this repository; all of them come from environment variables.

## Decisions needed before any deploy

Do not run the deploy until each of these is decided and recorded:

1. **Multisig signers and threshold** — the Safe that becomes token
   `owner()` (pause/unpause, controller rotation, cap changes) and
   `GLXController` admin (mint/burn). Who are the signers, what threshold,
   and who holds the testnet-only deployer key?
2. **Decimals** — the token currently uses the ERC20 default of 18
   decimals (no override in `GLX_USD_Token.sol`). Keep 18, or change to a
   USD-style 6 before deploying? This changes every amount, including the cap.
3. **Supply cap** — `GLX_MAX_SUPPLY` in base units. The deploy script
   rejects 0, so an uncapped deploy cannot happen by accident. Note the
   owner (Safe) can later change or remove the cap on-chain; the cap is a
   governance setting, not an immutable guarantee.

Also disclose/govern the centralized capabilities before any real use:
the controller can `burn(from, amount)` from any holder without an
allowance, and the owner can pause all transfers/mint/burn.

## What the deploy does

`scripts/deploy-sepolia.js`, in one run, with the deployer only as a
temporary controller/owner:

1. Deploy `GLX_USD_Token` with `centralController` = deployer (temporary).
2. `setMaxSupply(GLX_MAX_SUPPLY)` while the deployer is still owner.
3. Deploy `GLXController(token, admin = GLX_SAFE_ADDRESS)`.
4. `updateCentralController(GLXController)` — mint/burn move to the Controller.
5. `transferOwnership(GLX_SAFE_ADDRESS)` — governance moves to the Safe.
6. Read back `owner`, `centralController`, controller `admin`, cap, total
   supply (must be 0; no initial mint), name/symbol/decimals, and paused
   state; the script fails if any value differs from the intended end state.

After a successful run the deployer holds no mint, burn, pause, or
governance power.

## How to run (only after the decisions above)

```bash
npm ci
npm test                    # local Hardhat network only
cp .env.example .env        # fill in locally; .env is gitignored
# export SEPOLIA_RPC_URL, DEPLOYER_PRIVATE_KEY (testnet only),
#        GLX_SAFE_ADDRESS, GLX_MAX_SUPPLY
npm run deploy:sepolia
```

Never commit `.env` or a private key, and never reuse a mainnet key as
the deployer. Verify the printed readback addresses on a Sepolia explorer
and record them with the deployment transaction hashes before announcing
anything. A Sepolia deployment is a test artifact; it is not a mainnet
launch and creates no redeemable supply.
