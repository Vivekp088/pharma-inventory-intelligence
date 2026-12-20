"""Compatibility entry point for inventory.stock."""
if __name__ == "__main__":
    from runpy import run_module

    run_module("inventory.stock", run_name="__main__")
else:
    from inventory.stock import connect, execute, date

    __all__ = ["connect","execute","date"]
