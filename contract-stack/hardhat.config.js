require("@nomicfoundation/hardhat-chai-matchers");
require("@nomicfoundation/hardhat-ethers");
module.exports={solidity:{version:"0.8.28",settings:{optimizer:{enabled:true,runs:200}}},networks:{hardhat:{chainId:31337},sepolia:{url:process.env.SEPOLIA_RPC_URL||"",accounts:[],chainId:11155111}}};
