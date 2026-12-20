# Base Loom

**An offline EIP-1559 fee simulator. See exactly when a fee cap starts squeezing the tip.**

Base Loom steps through a synthetic Ethereum block timeline. Change any block's gas use, compare two EIP-1559 fee caps, and inspect the exact per-gas price, base fee burned, priority fee, and example charge. It runs from a single HTML file without an account, wallet, chain connection, or installation.

![Demand surge chart: the 40 gwei cap clips the tip at block 6, then drops below the next block’s base fee.](demo/demand-surge.svg)

## Try the demand surge

1. Open [BaseLoom.html](dist/BaseLoom.html) on GitHub, choose **Download raw file**, then open the downloaded HTML in a browser.
2. Start at block **06**. The synthetic base fee is **38.443359375 gwei**. Profile A's **40 gwei** max fee leaves **1.556640625 gwei** for its requested **4 gwei** tip. Profile B keeps its full **2 gwei** tip.
3. Select block **07**. Its base fee is **43.248779296 gwei**, so Profile A is below base and no fee can be quoted for it. An envelope that covers the base fee is not a promise of inclusion.
4. Return to block **06** and set its gas used to **Empty**. The base fee for block 06 stays the same. Block 07 now starts at **33.637939454 gwei**.
5. Try **One-wei steps** to see a minimum upward change even when the percentage-derived change rounds to zero. **Quiet spell** gives the opposite demand pattern.

Use the block buttons with a mouse, touch, or the keyboard (left/right, Home/End). The exact all-block table sits below the workbench. The **Save scenario** JSON carries all inputs, and **Export trace CSV** provides an auditable row per block with exact integer wei fields. Opening malformed JSON leaves the current scenario intact.

## What the numbers mean

- EIP-1559 uses the **parent** block's gas usage and target to compute the next block's base fee. The first displayed block is seeded; its gas use affects the second block. In this model, every block uses the same gas limit and the target is its floor-divided half.
- Updates use integer wei arithmetic. Above-target increases use at least one wei; a below-target decrease can round to zero. Inputs in gwei allow up to nine fractional digits.
- When a cap covers base, the effective tip is the smaller of the maximum priority fee and the remaining headroom. The effective gas price is base plus tip. The two fee profiles are independent what-if examples on each row, not competing transactions or instructions to send one.
- The hypothetical burn and reward use the entered gas used, not the example's gas limit. **Gas limit × cap** is a separate maximum gas authorization, not the amount paid. Changing example gas does not change the block's scripted utilization.
- Source: [EIP-1559, Specification](https://eips.ethereum.org/EIPS/eip-1559#specification).

The lab does not estimate real fees or inclusion, check balances, forecast demand, read a mempool, or handle blobs, rollup fees or the original fork transition. It cannot construct or submit transactions. Use synthetic inputs. The file makes no network requests during operation; only the documentation link intentionally leaves the file if clicked.

## Build and test

```sh
npm run build
npm test
```

The build is dependency-free (Node.js 20+). For the browser suite, install [Playwright for Python](https://playwright.dev/python/docs/intro), its Chromium browser, and optionally [axe-core](https://github.com/dequelabs/axe-core). Set `AXE_PATH` to `axe.min.js` to run accessibility checks. Set `CHROMIUM_PATH` if using an existing Chromium binary, and run:

```sh
npm run test:browser
```

See [verification](docs/verification.md) for the tested scope. `node demo/render.cjs` recreates the original demo graphic.
