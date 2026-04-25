"""Shared helpers for analytics scripts that depend on the synthetic trip database."""

from __future__ import annotations

import sqlite3
from pathlib import Path

from generate_trip_data import RANDOM_SEED, create_schema, populate_database


REQUIRED_TABLES = {
    "trips",
    "location_events",
    "verification_events",
    "alert_events",
}


def has_required_schema(connection: sqlite3.Connection) -> bool:
    """Return True when the SQLite database already contains the analytics tables."""

    query = """
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
    """
    table_names = {row[0] for row in connection.execute(query)}
    return REQUIRED_TABLES.issubset(table_names)


def ensure_trip_database(db_path: str | Path, trip_count: int = 500) -> bool:
    """Create and populate the synthetic trip database if it is missing or incomplete."""

    db_path = Path(db_path)
    db_path.parent.mkdir(parents=True, exist_ok=True)

    with sqlite3.connect(db_path) as connection:
        if has_required_schema(connection):
            return False

        create_schema(connection)
        populate_database(connection, trip_count=trip_count, seed=RANDOM_SEED)

    return True
