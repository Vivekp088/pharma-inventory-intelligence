# Pharma inventory intelligence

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
