import unittest, sqlite3
from inventory.stock import execute, connect, date


class Lots(unittest.TestCase):
    def setUp(self):
        self.db = connect(":memory:")
        self.addCleanup(self.db.close)
        for lot, m in [("B", 2), ("A", 1), ("C", 2)]:
            self.op("receive", lot, 5, "S", f"2027-0{m}-01")

    def op(self, *a, **kw):
        return execute(self.db, *a, today=kw.pop("today", date(2026, 12, 1)), **kw)

    def test_order(self):
        self.assertEqual(
            self.op("issue", "S", 7, reference="r"), [("A", -5), ("B", -2)]
        )

    def test_rollback(self):
        with self.assertRaises(ValueError):
            self.op("issue", "S", 16, reference="r")
        self.assertEqual(sum(i["units"] for i in self.op("report")), 15)
        self.assertEqual(len(self.op("history")), 3)

    def test_expiry(self):
        self.assertEqual(self.op("report", today=date(2027, 1, 1))[0]["usable"], 0)
        self.assertEqual(
            self.op("report", today=date(2026, 12, 2))[0]["status"], "due soon"
        )

    def test_quarantine(self):
        self.op("hold", "A", reference="QA")
        self.assertEqual(self.op("issue", "S", 1, reference="r"), [("B", -1)])
        self.op("release", "A", reference="review")
        with self.assertRaises(ValueError):
            self.op("issue", "S", 1, reference="r")

    def test_invalid(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.op("receive", "A", 1, "S", "2029-02-01")
        for qty in [-1, 0, 1.5]:
            with self.assertRaises(ValueError):
                self.op("issue", "S", qty, reference="r")
