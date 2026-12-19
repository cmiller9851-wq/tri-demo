// Fails if the Solidity source of record still contains Markdown span formatting tokens.
const fs = require("fs");
const path = require("path");
const file = path.join(__dirname, "..", "GLX_USD_Token.sol");
const src = fs.readFileSync(file, "utf8");
const hits = src.match(/\[span_\d+\]\((start|end)_span\)/g) || [];
if (hits.length) {
  console.error(`FAIL: ${hits.length} span token(s) remain in GLX_USD_Token.sol`);
  process.exit(1);
}
console.log("OK: no [span_n](start_span)/[span_n](end_span) tokens in GLX_USD_Token.sol");
