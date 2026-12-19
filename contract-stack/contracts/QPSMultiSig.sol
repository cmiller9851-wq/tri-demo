// SPDX-License-Identifier: CC-BY-4.0
pragma solidity 0.8.28;
/// @notice m-of-n multisig: token governance owner + GLXController admin.
/// Fresh local implementation of the MultiSigWallet design (2-of-3 default use).
contract QPSMultiSig {
    address[] public owners; mapping(address=>bool) public isOwner;
    uint256 public threshold;
    struct Tx { address to; uint256 value; bytes data; bool executed; uint256 confirmations; }
    Tx[] public txs; mapping(uint256=>mapping(address=>bool)) public confirmed;
    event Submitted(uint256 indexed id, address indexed to);
    event Confirmed(uint256 indexed id, address indexed owner);
    event Executed(uint256 indexed id);
    modifier onlyOwner(){ require(isOwner[msg.sender],"not owner"); _; }
    constructor(address[] memory _owners, uint256 _threshold){
        require(_owners.length>0 && _threshold>0 && _threshold<=_owners.length,"bad threshold");
        for(uint i=0;i<_owners.length;i++){ require(_owners[i]!=address(0)&&!isOwner[_owners[i]],"bad owner");
            isOwner[_owners[i]]=true; owners.push(_owners[i]); }
        threshold=_threshold;
    }
    receive() external payable {}
    function ownersCount() external view returns(uint256){ return owners.length; }
    function txCount() external view returns(uint256){ return txs.length; }
    function submit(address to,uint256 value,bytes calldata data) external onlyOwner returns(uint256 id){
        require(to!=address(0),"zero to"); id=txs.length;
        txs.push(Tx(to,value,data,false,0)); emit Submitted(id,to); _confirm(id);
    }
    function confirm(uint256 id) external onlyOwner { _confirm(id); }
    function _confirm(uint256 id) internal {
        require(id<txs.length && !txs[id].executed,"bad tx");
        require(!confirmed[id][msg.sender],"already confirmed");
        confirmed[id][msg.sender]=true; txs[id].confirmations++; emit Confirmed(id,msg.sender);
    }
    function execute(uint256 id) external onlyOwner {
        Tx storage t=txs[id]; require(!t.executed,"executed");
        require(t.confirmations>=threshold,"below threshold");
        t.executed=true;
        (bool ok,bytes memory ret)=t.to.call{value:t.value}(t.data);
        if(!ok){ t.executed=false; assembly{ revert(add(ret,32),mload(ret)) } }
        emit Executed(id);
    }
}
