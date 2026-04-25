"""Execute SQL analytics queries and export each result set to CSV files."""

from __future__ import annotations

import re
import sqlite3
from pathlib import Path

import pandas as pd

from analysis_common import ensure_trip_database


BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "trip_logs.db"
SQL_PATH = BASE_DIR / "analysis.sql"
OUTPUT_DIR = BASE_DIR / "analysis_outputs"


def parse_analysis_queries(sql_text: str) -> list[tuple[str, str, str]]:
    """Parse named SQL query blocks from the analysis.sql file."""

    pattern = re.compile(
        r"-- QUERY_NAME:\s*(?P<name>[^\n]+)\n"
        r"-- BUSINESS_QUESTION:\s*(?P<question>[^\n]+)\n"
        r"(?P<query>.*?;)(?=\n-- QUERY_NAME:|\Z)",
        re.DOTALL,
    )
    return [
        (match.group("name").strip(), match.group("question").strip(), match.group("query").strip())
        for match in pattern.finditer(sql_text)
    ]


def ensure_outputs_dir(path: Path) -> None:
    """Create the analysis output directory if it does not already exist."""

    path.mkdir(parents=True, exist_ok=True)


def execute_queries(connection: sqlite3.Connection, queries: list[tuple[str, str, str]]) -> None:
    """Run every parsed query and export the result to a named CSV file."""

    ensure_outputs_dir(OUTPUT_DIR)
    summary_rows = []

    for name, question, query in queries:
        dataframe = pd.read_sql_query(query, connection)
        output_path = OUTPUT_DIR / f"{name}.csv"
        dataframe.to_csv(output_path, index=False)
        summary_rows.append(
            {
                "query_name": name,
                "business_question": question,
                "output_file": str(output_path),
                "row_count": len(dataframe),
            }
        )

    pd.DataFrame(summary_rows).to_csv(OUTPUT_DIR / "analysis_manifest.csv", index=False)


def main() -> None:
    """Run all named analytics queries and write their CSV outputs."""

    generated_database = ensure_trip_database(DB_PATH)
    sql_text = SQL_PATH.read_text(encoding="utf-8")
    queries = parse_analysis_queries(sql_text)
    with sqlite3.connect(DB_PATH) as connection:
        execute_queries(connection, queries)
    if generated_database:
        print(f"trip_logs.db was missing or incomplete, so a fresh synthetic database was created at {DB_PATH.resolve()}")
    print(f"Analysis outputs exported to {OUTPUT_DIR.resolve()}")


if __name__ == "__main__":
    main()
