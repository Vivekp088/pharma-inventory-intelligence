const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
const env = { crypto: require("node:crypto").webcrypto };
vm.runInNewContext(
  ["runtime.js", "model.js"].map((f) => fs.readFileSync(__dirname + "/" + f, "utf8")).join("\n") +
    "\nthis.m=model;",
  env,
);
const { m, batch, parse, csv } = env;
const run = (list = m.example(), prev = []) =>
  batch(
    m,
    prev,
    list.map(([action, data]) => ({ action, data, at: Date.now() })),
  );
const sample = run();
test("round trip and report", () => {
  const restored = batch(m, [], JSON.parse(JSON.stringify(sample.events)));
  assert.equal(JSON.stringify(m.report(restored.state)), JSON.stringify(m.report(sample.state)));
  assert.ok(sample.events.length);
});
test("template import", () => {
  const data = parse(csv([m.template]))[0];
  run([[m.importAction, m.adapt ? m.adapt(data) : data]]);
  assert.match(csv([{ formula: "=1" }]), /'=1/);
});
test("invalid batch leaves history untouched", () => {
  const before = JSON.stringify(sample.events);
  assert.throws(() => run([["constructor", {}]], sample.events));
  assert.equal(JSON.stringify(sample.events), before);
});
const next = (...rows) => run(rows, sample.events).state;
const issue = ["issue", { sku: "BUFFER", units: 45, order: "O1" }],
  release = ["hold", { id: "L1", state: "release", reason: "Passed" }];
test("blocked shortage", () => assert.throws(() => next(issue), /Short by 5/));
test("earliest first", () => {
  const rows = next(release, issue).rows;
  assert.equal(rows[0].units, 0);
  assert.equal(rows[1].units, 15);
  assert.throws(() => next(release, issue, issue), /Duplicate/);
});

test("warehouse and label views identify the practice boundary", () => {
  const html = fs.readFileSync(__dirname + "/index.html", "utf8");
  assert.match(html, /no GMP or clinical validation/);
  assert.match(html, /Practice only · No product release/);
  assert.match(fs.readFileSync(__dirname + "/surface.js", "utf8"), /PRACTICE \/ /);
});
