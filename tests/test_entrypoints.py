import subprocess
import sys
import unittest


class EntryPointTests(unittest.TestCase):
    def test_cli_0(self):
        result = subprocess.run([sys.executable, "stock.py", "--help"], capture_output=True, text=True, check=True)
        self.assertIn("usage:", result.stdout)
