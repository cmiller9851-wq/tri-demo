// SPDX-License-Identifier: CC-BY-4.0
pragma solidity 0.8.28;
import "./GLX_USD_Token.sol";
/// @notice Mint/burn controller. Admin must be a multisig (Safe) in production.
/// Local/test contract reconciling globallink-dpos-llp-mvp Controller design
/// with GLX_USD_Token.centralController (not Ownable owner).
contract GLXController {
    GLX_USD_Token public immutable token;
    address public admin;
    event AdminUpdated(address indexed oldAdmin, address indexed newAdmin);
    modifier onlyAdmin(){ require(msg.sender==admin,"only admin"); _; }
    constructor(address _token, address _admin){
        require(_token!=address(0)&&_admin!=address(0),"zero address");
        token=GLX_USD_Token(_token); admin=_admin;
    }
    function mint(address to,uint256 amount) external onlyAdmin { token.mint(to,amount); }
    function burn(address from,uint256 amount) external onlyAdmin { token.burn(from,amount); }
    function setAdmin(address a) external onlyAdmin { require(a!=address(0),"zero"); emit AdminUpdated(admin,a); admin=a; }
}
