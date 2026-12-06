"""Reset the data to the sample data, or empty it.

python -m accountable.seed
python -m accountable.seed --empty
"""

import argparse

from sqlalchemy import Connection, delete, insert, select

from accountable import clock, db, sample_data

# app_state remembers what the data started from. With nothing there, the database is new.
STARTED_WITH = "started_with"


def _wipe(conn: Connection, started_with: str) -> None:
    for table in reversed(db.metadata.sorted_tables):
        conn.execute(delete(table))
    conn.execute(insert(db.app_state).values(key=STARTED_WITH, value=started_with))


def reset() -> None:
    db.create_all()
    with db.transaction() as conn:
        _wipe(conn, "sample data")
        sample_data.load(conn, clock.today())


def empty() -> None:
    db.create_all()
    with db.transaction() as conn:
        _wipe(conn, "nothing")


def fill_if_new() -> None:
    """Load the sample data the first time the app starts, and never again by itself."""
    with db.transaction() as conn:
        is_new = conn.scalar(select(db.app_state.c.value).where(db.app_state.c.key == STARTED_WITH)) is None
    if is_new:
        reset()


def main() -> None:
    parser = argparse.ArgumentParser(description="Reset Accountable's data to the sample data.")
    parser.add_argument("--empty", action="store_true", help="empty the data instead")
    if parser.parse_args().empty:
        empty()
        print("All data removed. Accountable is empty.")
    else:
        reset()
        print("Data reset to the sample data.")


if __name__ == "__main__":
    main()
