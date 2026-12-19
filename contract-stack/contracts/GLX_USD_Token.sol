// SPDX-License-Identifier: CC-BY-4.0
pragma solidity 0.8.28;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title GLX_USD_Token
 * @dev Universal bridge asset for the GlobalLink Network.
 * This contract enforces centralized controller oversight for mint/burn operations.
 *
 * Roles (kept strictly separate):
 *  - `centralController`: the only address that can call `mint` and `burn`.
 *  - `owner()` (OpenZeppelin Ownable): governance. Can rotate the controller via
 *    `updateCentralController`, pause/unpause the token, and set an optional max supply.
 *    The owner cannot mint or burn unless it is also the controller.
 *
 * Governance boundary: supply is uncapped unless the owner sets a non-zero `maxSupply`.
 * `burn(from, amount)` burns from any holder without an allowance (unchanged from the
 * original design); this is a centralized controller capability.
 */
contract GLX_USD_Token is ERC20, Ownable, Pausable {
    address public centralController;

    /// @notice Optional supply cap in base units. 0 means no on-chain cap.
    uint256 public maxSupply;

    event TokensMinted(address indexed to, uint256 amount);
    event TokensBurned(address indexed from, uint256 amount);
    event CentralControllerUpdated(address indexed oldController, address indexed newController);
    event MaxSupplyUpdated(uint256 oldMaxSupply, uint256 newMaxSupply);

    modifier onlyCentralController() {
        require(msg.sender == centralController, "Only the Central Controller can perform this action");
        _;
    }

    /// @param _centralController Address authorized to mint and burn. Must be non-zero.
    /// The deployer becomes the initial Ownable owner (governance), separate from the controller.
    constructor(address _centralController)
        ERC20("GlobalLink Settlement Unit", "GLX-USD")
        Ownable(msg.sender)
    {
        require(_centralController != address(0), "Controller address cannot be zero");
        centralController = _centralController;
    }

    function mint(address to, uint256 amount) external onlyCentralController whenNotPaused {
        require(to != address(0), "Mint recipient cannot be zero");
        if (maxSupply != 0) {
            require(totalSupply() + amount <= maxSupply, "Max supply exceeded");
        }
        _mint(to, amount);
        emit TokensMinted(to, amount);
    }

    function burn(address from, uint256 amount) external onlyCentralController whenNotPaused {
        require(from != address(0), "Burn source cannot be zero");
        _burn(from, amount);
        emit TokensBurned(from, amount);
    }

    /// @notice Owner-only rotation/recovery of the central controller (e.g. lost controller key).
    function updateCentralController(address newController) external onlyOwner {
        require(newController != address(0), "Controller address cannot be zero");
        address oldController = centralController;
        centralController = newController;
        emit CentralControllerUpdated(oldController, newController);
    }

    /// @notice Owner-only emergency pause. Halts mint, burn, and all token transfers.
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Owner-only resume after a pause.
    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice Owner-only optional supply cap. 0 removes the cap. Cannot be set below current supply.
    function setMaxSupply(uint256 newMaxSupply) external onlyOwner {
        require(newMaxSupply == 0 || newMaxSupply >= totalSupply(), "Max supply below current supply");
        uint256 oldMaxSupply = maxSupply;
        maxSupply = newMaxSupply;
        emit MaxSupplyUpdated(oldMaxSupply, newMaxSupply);
    }

    /// @dev Single hook for transfers, mints and burns in OpenZeppelin v5; enforces the pause.
    function _update(address from, address to, uint256 value) internal override whenNotPaused {
        super._update(from, to, value);
    }
}
