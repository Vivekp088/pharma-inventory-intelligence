(() => {
  const f = $("#assignLabel"),
    a = f.elements;
  function note(t) {
    $("#stockNote").textContent = t;
    $("#stockNote").scrollIntoView({ block: "nearest" });
  }
  function draw(id) {
    const lots = model
        .report(current.state)
        .tables.Lots.sort((x, y) => x.expires.localeCompare(y.expires)),
      r = lots.find((x) => x.id === id) || lots[0];
    a.id.replaceChildren(...lots.map((x) => new Option(x.id, x.id)));
    $("#bins").replaceChildren(
      ...lots.map((x) =>
        button(
          [
            x.sku,
            x.id,
            x.expires,
            x.status,
            x.available + " of " + x.units + " available",
            x.bin || "No bin",
          ].join(" · "),
          () => draw(x.id),
          x === r,
        ),
      ),
    );
    if (!r)
      $("#bins").append(
        element("p", "Receive stock or open practice lots to start."),
      );
    for (const field of f.elements) field.disabled = !r;
    for (const k of ["id", "barcode", "operator", "bin"])
      a[k].value = r?.[k] || "";
    a.barcode.readOnly = !!r?.barcode;
    $("#generate").disabled = !r || !!r.barcode;
    $("#sticker").hidden =
      $("#printLabel").disabled =
      $("#downloadLabel").disabled =
        !r?.barcode;
    if (r?.barcode) {
      $("#lotText").textContent = r.sku + " / " + r.id;
      $("#lotInfo").textContent = "Exp " + r.expires + " · Bin " + r.bin;
      JsBarcode("#barcode", r.barcode, {
        format: "CODE128",
        height: 72,
        margin: 24,
        text: "PRACTICE / " + r.barcode,
        fontSize: 12,
      });
    }
  }
  a.id.onchange = () => draw(a.id.value);
  $("#generate").onclick = () =>
    (a.barcode.value =
      "VP" +
      crypto
        .getRandomValues(new Uint32Array(1))[0]
        .toString()
        .padStart(10, "0"));
  f.onsubmit = (e) => {
    e.preventDefault();
    try {
      const data = Object.fromEntries(new FormData(f));
      commit([stamp("label", data)]);
      draw(data.id);
      note("Label assigned to " + data.id + " in " + data.bin.toUpperCase());
    } catch (err) {
      note(err.message);
    }
  };
  $("#scan").onsubmit = (e) => {
    e.preventDefault();
    const v = e.target.elements.code.value.trim(),
      x =
        current.state.rows.find(
          (r) => r.barcode && r.barcode === v.toUpperCase(),
        ) || current.state.rows.find((r) => r.id === v);
    if (!x) return note("No matching lot");
    draw(x.id);
    note(
      x.sku +
        " / " +
        x.id +
        " · " +
        (x.bin || "Unassigned") +
        " · " +
        x.units +
        " on hand",
    );
  };
  $("#downloadLabel").onclick = () =>
    saveFile("practice-label.svg", new XMLSerializer().serializeToString($("#barcode")));
  $("#printLabel").onclick = () => {
    document.body.classList.add("labelPrint");
    print();
  };
  window.onafterprint = () => document.body.classList.remove("labelPrint");
  $("#demoStock").onclick = () => $("#example").click();
  for (const [id, k] of [
    ["receive", "add"],
    ["allocate", "issue"],
    ["holdLot", "hold"],
  ])
    $("#" + id).onclick = () => {
      action = k;
      form();
      const entry = $("#entry");
      if (k === "hold") entry.elements.id.value = a.id.value;
      if (k === "issue")
        entry.elements.sku.value =
          current.state.rows.find((x) => x.id === a.id.value)?.sku || "";
      entry.elements[0].focus();
    };
  new MutationObserver(() => draw(a.id.value)).observe($("#stats"), {
    childList: true,
  });
  draw();
})();
