const usable = (r, t) => !r.held && r.expires > t && r.units > 0;
const model = {
  id: "inventory",
  refresh: true,
  start: () => ({ rows: [], issues: [] }),
  options: (s, k) =>
    k === "sku"
      ? [...new Set(s.rows.map((r) => r.sku))]
      : s.rows.map((r) => r.id),
  actions: {
    add: {
      title: "Receive",
      fields: {
        id: "Lot:id",
        sku: "SKU:id",
        units: "Units:int",
        expires: "Expiry:date",
      },
      apply(s, d, at) {
        unique(s.rows, d.id);
        check(
          !s.rows.some((x) => x.barcode === d.id.toUpperCase()),
          "Barcode conflict",
        );
        check(
          d.units > 0 && d.units <= 1000000000 && d.expires > day(at),
          "Use 1 to 1 billion units and a future expiry.",
        );
        s.rows.push({ ...d, held: false, barcode: "", bin: "", operator: "" });
      },
    },
    label: {
      title: "Assign label",
      fields: {
        id: "Lot:ref",
        barcode: "Barcode:id",
        bin: "Storage bin:id",
        operator: "Operator:id",
      },
      apply(s, d) {
        const lot = lookup(s.rows, d.id),
          code = d.barcode.toUpperCase();
        check(
          /^[A-Z0-9-]{3,24}$/.test(code),
          "Use 3 to 24 letters, digits or hyphens",
        );
        check(
          !s.rows.some(
            (x) =>
              x.id !== lot.id &&
              (x.barcode === code || x.id.toUpperCase() === code),
          ),
          "Barcode already assigned",
        );
        check(
          !lot.barcode || lot.barcode === code,
          "Use the existing barcode to move bins",
        );
        Object.assign(lot, {
          barcode: code,
          bin: d.bin.toUpperCase(),
          operator: d.operator,
        });
      },
    },
    hold: {
      title: "Hold or release",
      fields: {
        id: "Lot:ref",
        state: "Action:pick:hold|release",
        reason: "Reason",
      },
      apply(s, d) {
        const r = lookup(s.rows, d.id);
        check(r.held !== (d.state === "hold"), "Already in this state");
        r.held = !r.held;
      },
    },
    issue: {
      title: "Allocate",
      fields: {
        sku: "SKU:ref:sku",
        units: "Units:int",
        order: "Order reference:id",
      },
      apply(s, d, at) {
        check(!s.issues.some((r) => r.order === d.order), "Duplicate order");
        check(d.units > 0, "Enter positive units");
        const lots = s.rows
          .filter((r) => r.sku === d.sku && usable(r, day(at)))
          .sort(
            (a, b) =>
              a.expires.localeCompare(b.expires) || (a.id < b.id ? -1 : 1),
          );
        const gap = d.units - total(lots, "units");
        check(gap <= 0, "Short by " + gap + " units. Nothing allocated.");
        let left = d.units;
        for (const r of lots) {
          let units = Math.min(r.units, left);
          r.units -= units;
          left -= units;
          s.issues.push({ ...d, units, lot: r.id, date: day(at) });
          if (!left) break;
        }
        return "Allocated " + d.units + " units";
      },
    },
  },
  report(s) {
    const now = day(),
      lots = s.rows.map((r) => ({
        ...r,
        available: usable(r, now) ? r.units : 0,
        status: r.held
          ? "held"
          : r.expires <= now
            ? "expired"
            : Date.parse(r.expires) - Date.parse(now) <= 30 * 86400000
              ? "due soon"
              : "current",
      }));
    const summary = group(lots, "sku").map(([sku, rs]) => ({
      sku,
      physical: total(rs, "units"),
      available: total(rs, "available"),
    }));
    return {
      stats: {
        Physical: total(lots, "units"),
        Available: total(lots, "available"),
        Held: total(
          lots.filter((r) => r.held),
          "units",
        ),
        Allocated: total(s.issues, "units"),
      },
      tables: { Lots: lots, Summary: summary, Allocations: s.issues },
      chart: summary.map((r) => [r.sku, r.available]),
    };
  },
  guide:
    "Use fictional inventory. Allocation takes the earliest expiry first and skips held lots and lots expiring today or earlier. Short orders fail in full. Each order needs a unique reference. Educational use only.",
  template: { id: "L1", sku: "BUFFER", units: 20, expires: "2035-03-01" },
  importAction: "add",
  example: () => [
    ["add", model.template],
    ["add", { ...model.template, id: "L2", units: 40, expires: "2035-05-01" }],
    ["hold", { id: "L1", state: "hold", reason: "Packaging review" }],
  ],
};
