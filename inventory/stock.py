"""Lot allocation in whole units. Expiry is an exclusive boundary."""

import argparse, sqlite3, json
from datetime import date
from contextlib import closing


def connect(path):
    db = sqlite3.connect(path, isolation_level=None)
    db.row_factory = sqlite3.Row
    db.executescript("""
 CREATE TABLE IF NOT EXISTS lots(lot TEXT PRIMARY KEY,sku TEXT,expires TEXT,units INTEGER CHECK(units>=0),held INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS movements(seq INTEGER PRIMARY KEY,at TEXT DEFAULT CURRENT_TIMESTAMP,action TEXT,lot TEXT,delta INTEGER,reference TEXT);
 """)
    return db


def execute(db, action, key="", units=0, sku="", expires="", reference="", today=None):
    day = (today or date.today()).isoformat()
    if action == "report":
        return [
            dict(row)
            for row in db.execute(
                """SELECT *, CAST(julianday(expires)-julianday(?) AS INT) AS days_left,
  CASE WHEN held THEN 'held' WHEN expires<=? THEN 'expired' WHEN julianday(expires)-julianday(?)<=30 THEN 'due soon' ELSE 'available' END AS status,
  CASE WHEN held=0 AND expires>? THEN units ELSE 0 END AS usable FROM lots ORDER BY expires,lot""",
                (day,) * 4,
            )
        ]
    if action == "history":
        return [dict(r) for r in db.execute("SELECT * FROM movements ORDER BY seq")]
    key = key.strip()
    reference = reference.strip()
    if not key:
        raise ValueError("Missing identifier")
    if action in ("receive", "issue") and (
        type(units) != int or not 0 < units <= 10**9
    ):
        raise ValueError("Use positive whole units up to one billion")
    changes = []
    with db:
        db.execute("BEGIN IMMEDIATE")
        if action == "receive":
            exp = date.fromisoformat(expires).isoformat()
            if exp <= day or not sku.strip():
                raise ValueError("Check expiry and SKU")
            db.execute(
                "INSERT INTO lots(lot,sku,expires,units) VALUES(?,?,?,?)",
                (key, sku.strip(), exp, units),
            )
            changes.append((key, units))
        elif action in ("hold", "release"):
            flag = int(action == "hold")
            if (
                not reference
                or not db.execute(
                    "UPDATE lots SET held=? WHERE lot=? AND held!=?", (flag, key, flag)
                ).rowcount
            ):
                raise ValueError("Supply a reason and a valid transition")
            changes.append((key, 0))
        elif action == "issue":
            if (
                not reference
                or db.execute(
                    "SELECT 1 FROM movements WHERE action='issue' AND reference=?",
                    (reference,),
                ).fetchone()
            ):
                raise ValueError("Use a new order reference")
            for row in db.execute(
                "SELECT * FROM lots WHERE sku=? AND held=0 AND expires>? AND units>0 ORDER BY expires,lot",
                (key, day),
            ).fetchall():
                taken = min(row["units"], units)
                db.execute(
                    "UPDATE lots SET units=units-? WHERE lot=?", (taken, row["lot"])
                )
                changes.append((row["lot"], -taken))
                units -= taken
                if not units:
                    break
            if units:
                raise ValueError(f"Short by {units} usable units. No changes saved.")
        else:
            raise ValueError("Unknown action")
        db.executemany(
            "INSERT INTO movements(action,lot,delta,reference) VALUES(?,?,?,?)",
            [(action, k, d, reference) for k, d in changes],
        )
    return changes


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--db", default="inventory.db")
    sub = p.add_subparsers(dest="action", required=True)
    for action, fields in dict(
        receive="key sku units expires",
        hold="key reference",
        release="key reference",
        issue="key units reference",
        report="",
        history="",
    ).items():
        s = sub.add_parser(action)
        for f in fields.split():
            s.add_argument(f, type=int if f == "units" else str)
    args = vars(p.parse_args())
    path = args.pop("db")
    try:
        with closing(connect(path)) as db:
            print(json.dumps(execute(db, **args), indent=2))
    except (ValueError, sqlite3.Error) as e:
        p.error(str(e))
