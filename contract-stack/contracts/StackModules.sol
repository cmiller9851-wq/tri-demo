// SPDX-License-Identifier: CC-BY-4.0
pragma solidity 0.8.28;
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @notice DPoS validator staking in GLX-USD. Rewards only from a pre-funded pool;
/// no mint authority. Unstake after cooldown. Fresh implementation of the
/// globallink DPoSValidator design (stake/unstake/claimRewards).
contract DPoSValidatorGLX is ReentrancyGuard {
    using SafeERC20 for IERC20;
    IERC20 public immutable token; address public immutable admin; // multisig
    uint256 public cooldown; uint256 public rewardRateBps; // per claim period, admin-set
    mapping(address=>uint256) public staked; mapping(address=>uint256) public unstakeAt;
    uint256 public totalStaked; uint256 public rewardPool;
    event Staked(address indexed who,uint256 amt); event Unstaked(address indexed who,uint256 amt);
    event RewardsClaimed(address indexed who,uint256 amt); event PoolFunded(uint256 amt);
    constructor(address _token,address _admin,uint256 _cooldown,uint256 _bps){
        require(_token!=address(0)&&_admin!=address(0),"zero");
        require(_bps<=1000,"bps>1000"); token=IERC20(_token); admin=_admin;
        cooldown=_cooldown; rewardRateBps=_bps;
    }
    function fundPool(uint256 amt) external { token.safeTransferFrom(msg.sender,address(this),amt);
        rewardPool+=amt; emit PoolFunded(amt); }
    function stake(uint256 amt) external nonReentrant { require(amt>0,"zero");
        token.safeTransferFrom(msg.sender,address(this),amt);
        staked[msg.sender]+=amt; totalStaked+=amt; unstakeAt[msg.sender]=0; emit Staked(msg.sender,amt); }
    function requestUnstake() external { require(staked[msg.sender]>0,"no stake");
        unstakeAt[msg.sender]=block.timestamp+cooldown; }
    function unstake(uint256 amt) external nonReentrant {
        require(unstakeAt[msg.sender]!=0 && block.timestamp>=unstakeAt[msg.sender],"cooldown");
        require(amt>0&&amt<=staked[msg.sender],"bad amt");
        staked[msg.sender]-=amt; totalStaked-=amt;
        if(staked[msg.sender]==0) unstakeAt[msg.sender]=0;
        token.safeTransfer(msg.sender,amt); emit Unstaked(msg.sender,amt); }
    function claimRewards() external nonReentrant returns(uint256 amt){
        amt=staked[msg.sender]*rewardRateBps/10000;
        require(amt>0&&amt<=rewardPool,"pool"); rewardPool-=amt;
        token.safeTransfer(msg.sender,amt); emit RewardsClaimed(msg.sender,amt); }
}

/// @notice Billing/settlement escrow in GLX-USD (FrictionlessSettlement +
/// EscrowWith804 design): payer funds, arbiter (multisig) releases or refunds.
contract EscrowGLX is ReentrancyGuard {
    using SafeERC20 for IERC20;
    IERC20 public immutable token; address public immutable arbiter;
    struct Deal{address payer;address payee;uint256 amt;uint8 state;} //0 open 1 released 2 refunded
    Deal[] public deals; event Funded(uint256 indexed id,address payer,address payee,uint256 amt);
    event Released(uint256 indexed id); event Refunded(uint256 indexed id);
    constructor(address _token,address _arbiter){ require(_token!=address(0)&&_arbiter!=address(0),"zero");
        token=IERC20(_token); arbiter=_arbiter; }
    function fund(address payee,uint256 amt) external nonReentrant returns(uint256 id){
        require(payee!=address(0)&&amt>0,"bad"); token.safeTransferFrom(msg.sender,address(this),amt);
        id=deals.length; deals.push(Deal(msg.sender,payee,amt,0)); emit Funded(id,msg.sender,payee,amt); }
    function release(uint256 id) external nonReentrant { require(msg.sender==arbiter,"arbiter");
        Deal storage d=deals[id]; require(d.state==0,"closed"); d.state=1;
        token.safeTransfer(d.payee,d.amt); emit Released(id); }
    function refund(uint256 id) external nonReentrant { require(msg.sender==arbiter,"arbiter");
        Deal storage d=deals[id]; require(d.state==0,"closed"); d.state=2;
        token.safeTransfer(d.payer,d.amt); emit Refunded(id); }
}

/// @notice Treasury: holds GLX-USD, releases only via multisig admin (JungleDAO Treasury design).
contract TreasuryGLX is ReentrancyGuard {
    using SafeERC20 for IERC20;
    IERC20 public immutable token; address public immutable admin;
    event Released(address indexed to,uint256 amt,bytes32 memoHash);
    constructor(address _token,address _admin){ require(_token!=address(0)&&_admin!=address(0),"zero");
        token=IERC20(_token); admin=_admin; }
    function releaseFunds(address to,uint256 amt,bytes32 memoHash) external nonReentrant {
        require(msg.sender==admin,"admin"); require(to!=address(0)&&amt>0,"bad");
        token.safeTransfer(to,amt); emit Released(to,amt,memoHash); }
    function balance() external view returns(uint256){ return token.balanceOf(address(this)); }
}

/// @notice Token-weighted proposals (JungleDAO Proposal+TokenWeightedVoting design).
/// Weight = GLX balance at vote time (documented simplification; snapshot = Phase 2).
contract GovernanceGLX {
    IERC20 public immutable token;
    struct Proposal{bytes32 actionHash;uint256 deadline;uint256 yes;uint256 no;bool executed;}
    Proposal[] public proposals; mapping(uint256=>mapping(address=>bool)) public voted;
    event Created(uint256 indexed id,bytes32 actionHash); event Voted(uint256 indexed id,bool support,uint256 weight);
    constructor(address _token){ require(_token!=address(0),"zero"); token=IERC20(_token); }
    function create(bytes32 actionHash,uint256 duration) external returns(uint256 id){
        id=proposals.length; proposals.push(Proposal(actionHash,block.timestamp+duration,0,0,false));
        emit Created(id,actionHash); }
    function castVote(uint256 id,bool support) external {
        Proposal storage p=proposals[id]; require(block.timestamp<=p.deadline,"closed");
        require(!voted[id][msg.sender],"voted"); voted[id][msg.sender]=true;
        uint256 w=token.balanceOf(msg.sender); require(w>0,"no weight");
        if(support)p.yes+=w; else p.no+=w; emit Voted(id,support,w); }
    function isPassed(uint256 id) external view returns(bool){
        Proposal storage p=proposals[id]; return block.timestamp>p.deadline && p.yes>p.no; }
}

/// @notice Arweave anchor registry (ArweaveEventFilterV1 design): store/verify TXIDs.
contract ArweaveAnchorRegistry {
    address public immutable admin; mapping(bytes32=>bool) public anchored;
    mapping(bytes32=>uint256) public anchoredAt; event Anchored(bytes32 indexed txidHash);
    constructor(address _admin){ require(_admin!=address(0),"zero"); admin=_admin; }
    function storeArweaveTXID(string calldata txid) external {
        require(msg.sender==admin,"admin"); bytes32 h=keccak256(bytes(txid));
        require(!anchored[h],"dup"); anchored[h]=true; anchoredAt[h]=block.timestamp; emit Anchored(h); }
    function verifyArweaveTX(string calldata txid) external view returns(bool){
        return anchored[keccak256(bytes(txid))]; }
}

/// @notice Intent registry (GhostAgent design, seize power removed): declare/verify intents.
contract IntentRegistry {
    struct Intent{address who;bytes32 intentHash;bool verified;}
    Intent[] public intents; address public immutable admin;
    event Declared(uint256 indexed id,address who); event Verified(uint256 indexed id);
    constructor(address _admin){ require(_admin!=address(0),"zero"); admin=_admin; }
    function declare(bytes32 h) external returns(uint256 id){ id=intents.length;
        intents.push(Intent(msg.sender,h,false)); emit Declared(id,msg.sender); }
    function verify(uint256 id) external { require(msg.sender==admin,"admin");
        intents[id].verified=true; emit Verified(id); }
}
