# Pharma inventory intelligence

[Held inventory and rollback · regression guide](CONTRIBUTING.md)

## Repository layout

- `inventory/` — Python implementation.
- `tests/` — Python regression tests.
- `web/` — existing browser experience.
- Root Python launchers preserve the documented CLI commands.


[Launch Lot Ledger](https://vivekp088.github.io/apps/inventory/) · [All applications](https://vivekp088.github.io/apps/)

Reconcile stock, holds and expiry dates before allocating an order across lots.

### Browser workflow

Open the link above or download this repository and open `web/index.html` in a modern browser. No installation or account is required. Start with a blank workspace, import the CSV template with your own non-sensitive records, or open practice data to explore the workflow.

Use fictional inventory. Allocation takes the earliest expiry first and skips held lots and lots expiring today or earlier. Short orders fail in full. Each order needs a unique reference. Educational use only.

Use the table headers to sort, filter the results and export the current selection as CSV. Save a JSON workspace to preserve the full event history. Restoring a workspace replaces the current records after validation. A rejected import leaves the existing records unchanged.

The browser workspace operates independently of the native tools below. Data stays in the local browser profile, without encryption or multi-user controls. File URL persistence varies by browser. Use a single tab and keep backups. The workspace accepts up to 10,000 operations.

Run `node --test web/test.cjs` with Node 22 to verify the browser model and import rules.

---


A SQLite command-line application for reconciling physical stock against units available to allocate. This is an educational model with fictional lot IDs. It is not qualified for regulated use, patient care or dispensing.

## Reproduce a shortage

Use Python 3.12, no external packages. Start with a fresh directory. Replace the example expiry dates with future dates as needed.

```sh
python stock.py receive L2 BUFFER 40 2031-05-01
python stock.py receive L1 BUFFER 20 2031-03-01
python stock.py hold L1 "Packaging review"
python stock.py report
python stock.py issue BUFFER 45 ORDER7
```

The last command exits with a shortage of five. Physical stock is 60 but usable stock is only 40. A transaction rolls back even if one lot was already debited.

```sh
python stock.py release L1 "Review complete"
python stock.py issue BUFFER 45 ORDER7
python stock.py history
python stock.py report
python -m unittest -v
```

Expect L1 −20, L2 −25 and 15 remaining. Replaying ORDER7 fails to prevent a double issue. JSON reports include days to expiry, quarantine, usable stock and a 30-day warning. Group by SKU before adding quantities. The ledger records UTC timestamps. Expiry uses the local calendar and the printed date is the first unusable day under this example policy. Tied expiry dates sort by lot ID.

## Design choices

A write lock spans selection, allocation and ledger updates. Lot IDs are globally unique. Each order covers one SKU. Use `python stock.py --db example.db report` to select a database. No integrations, employee records, real products, credentials, electronic signatures or approval authority are included.

## Scope of the warehouse exercise

This is a local inventory simulation. Allocation, quarantine and release decisions apply to practice records. No warehouse systems are connected. The exercises provide no GMP or clinical validation. Practice barcodes and reports must stay separate from product labeling and release decisions.
