# Contributing to Lot Ledger

[Setup](README.md) · [Browser checks](web/test.cjs) · [Security](.github/SECURITY.md)

## Held inventory and rollback

Use the README shortage example in a fresh practice database. Hold L1 and request 45 units with just 40 usable.

**Expected result** — The order is five units short. A failed issue must leave both lots unchanged. Release the hold and repeat. The earlier expiry contributes 20 and the later expiry contributes 25, leaving 15.

**Regression to try** — Repeat the completed order ID and verify there is no second debit. Confirm that the practice marking stays visible on warehouse labels.

## Reproduce the checks

Run from the repository root after following the setup in the README.

```sh
node --test web/test.cjs
```

On December 28, 2026, at [b227c8b](https://github.com/Vivekp088/pharma-inventory-intelligence/tree/b227c8b7e10566c32ef7465142fedadb7ade1096), Node 24.24.0 passed 6 checks with no skips in the browser model suite.

The browser tests cover simulated allocation and labeling. Verify SQLite rollback separately using the Python example. Keep practice labels away from real stock.

## Submit a change

Include the smallest synthetic input that demonstrates the problem, the expected and actual outcomes, and a regression test. Record the runtime version and any skipped checks. For UI changes, include a keyboard walkthrough and check the narrow layout. Identify the tested commit separately from the public demo, which may be pinned to an earlier revision.
