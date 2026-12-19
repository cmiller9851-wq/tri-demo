# QPS Contract Stack — wired locally (Dec 19, 2026)

Coherent local system integrating Cory's substantive contracts. **No live
deployment, no keys, no funds.** Local Hardhat (31337) only; Sepolia path
remains the tri-demo PR #2 script, gated on Cory's signer/decimals/cap decisions.

## Wiring / authority
- `QPSMultiSig` (2-of-3) — token governance `owner()` AND `GLXController.admin`
  AND admin/arbiter for validator, escrow, treasury, anchor, intents.
- `GLX_USD_Token` (GLX-USD) — `centralController` = `GLXController`; cap set
  before handover; deployer locked out after sequence.
- `GLXController` — only mint/burn path; admin is the multisig.
- `DPoSValidatorGLX` — stake/unstake (cooldown)/claimRewards from pre-funded
  pool only; no mint authority. (globallink DPoSValidator design)
- `EscrowGLX` — payer funds, multisig arbiter releases/refunds.
  (FrictionlessSettlement + EscrowWith804 design)
- `TreasuryGLX` — releases only via multisig. (JungleDAO Treasury design)
- `GovernanceGLX` — token-weighted proposals/votes.
  (JungleDAO Proposal + TokenWeightedVoting; weight at vote time, snapshot Phase 2)
- `ArweaveAnchorRegistry` — store/verify Arweave TXIDs. (ArweaveEventFilterV1 design)
- `IntentRegistry` — declare/verify intents, no seize power. (GhostAgent design)

Excluded deliberately: stubs (V3-DA-Oracle), mention-only contracts,
SovereignOverride/DominanceGavel override powers (multisig pause is the
governed override), MaliciousAttack/TargetContract (test fixtures).

## Verified
`npx hardhat test` — end-to-end: multisig mint (single owner cannot execute),
stake/rewards/cooldown unstake, escrow release+refund, treasury release,
governance pass, Arweave anchor verify, intent verify, multisig pause/unpause,
cap enforcement, bad-config rejection. Atlas `/api/stack/status` carries a
`contract_stack` section (local worker edit, not yet deployed live).

## Boundaries
Deployed address UNKNOWN. Mainnet only after Sepolia drills, independent
audit, and counsel on fiat-backing/stablecoin licensing with reserves and
redemption live before first mint. Burn-from-any-holder + pause are
centralized powers, multisig-governed and disclosed.
