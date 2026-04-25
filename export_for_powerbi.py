"""Export clean flat CSV datasets from trip_logs.db for Power BI ingestion."""

from __future__ import annotations

import sqlite3
from pathlib import Path

import pandas as pd

from analysis_common import ensure_trip_database


BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "trip_logs.db"


def clean_dataframe(dataframe: pd.DataFrame) -> pd.DataFrame:
    """Normalize datetime strings, column names, and missing values for BI tools."""

    dataframe.columns = [column.strip().lower().replace(" ", "_") for column in dataframe.columns]
    for column in dataframe.columns:
        if dataframe[column].dtype == "object" and "time" in column:
            dataframe[column] = pd.to_datetime(dataframe[column], errors="coerce").dt.strftime("%Y-%m-%d %H:%M:%S")
    for column in dataframe.columns:
        if dataframe[column].dtype == "object":
            dataframe[column] = dataframe[column].fillna("none")
        else:
            dataframe[column] = dataframe[column].fillna(0)
    return dataframe


def export_trip_summary(connection: sqlite3.Connection) -> pd.DataFrame:
    """Export one flat row per trip with route and alert metrics."""

    query = """
    SELECT
        t.trip_id,
        t.user_id,
        t.start_time,
        t.end_time,
        t.origin,
        t.destination,
        t.planned_route_distance_km,
        t.actual_route_distance_km,
        t.trip_status,
        COUNT(DISTINCT a.event_id) AS alert_count,
        COALESCE(MAX(a.alert_reason), 'none') AS latest_alert_reason,
        COALESCE(SUM(CASE WHEN a.resolved = 1 THEN 1 ELSE 0 END), 0) AS resolved_alert_count,
        COALESCE(AVG(v.response_time_seconds), 0) AS avg_verification_response_seconds,
        COALESCE(MAX(l.deviation_from_route_meters), 0) AS max_deviation_from_route_meters,
        COALESCE(MAX(l.stagnant_duration_seconds), 0) AS max_stagnant_duration_seconds
    FROM trips t
    LEFT JOIN alert_events a ON t.trip_id = a.trip_id
    LEFT JOIN verification_events v ON t.trip_id = v.trip_id
    LEFT JOIN location_events l ON t.trip_id = l.trip_id
    GROUP BY t.trip_id
    ORDER BY t.trip_id
    """
    return pd.read_sql_query(query, connection)


def export_alerts_timeline(connection: sqlite3.Connection) -> pd.DataFrame:
    """Export alert events with trip and city context."""

    query = """
    SELECT
        a.event_id,
        a.trip_id,
        a.timestamp AS alert_time,
        a.alert_reason,
        a.alert_sent_to,
        a.resolved,
        t.origin AS city,
        t.destination,
        t.trip_status
    FROM alert_events a
    JOIN trips t ON a.trip_id = t.trip_id
    ORDER BY a.timestamp
    """
    return pd.read_sql_query(query, connection)


def export_verification_performance(connection: sqlite3.Connection) -> pd.DataFrame:
    """Export verification outcomes by trip, city, and hour of day."""

    query = """
    SELECT
        v.event_id,
        v.trip_id,
        v.timestamp AS verification_time,
        STRFTIME('%H:00', v.timestamp) AS hour_bucket,
        v.verification_type,
        v.outcome,
        v.response_time_seconds,
        t.origin AS city,
        t.destination,
        t.trip_status
    FROM verification_events v
    JOIN trips t ON v.trip_id = t.trip_id
    ORDER BY v.timestamp
    """
    return pd.read_sql_query(query, connection)


def export_city_safety_scorecard(connection: sqlite3.Connection) -> pd.DataFrame:
    """Export aggregated city safety metrics for scorecard dashboards."""

    query = """
    WITH trip_counts AS (
        SELECT
            origin AS city,
            COUNT(*) AS total_trips,
            SUM(CASE WHEN trip_status <> 'completed' THEN 1 ELSE 0 END) AS trips_with_alerts
        FROM trips
        GROUP BY origin
    ),
    alert_counts AS (
        SELECT
            t.origin AS city,
            COUNT(a.event_id) AS total_alerts,
            SUM(CASE WHEN a.resolved = 1 THEN 1 ELSE 0 END) AS resolved_alerts
        FROM trips t
        LEFT JOIN alert_events a ON t.trip_id = a.trip_id
        GROUP BY t.origin
    )
    SELECT
        tc.city,
        tc.total_trips,
        tc.trips_with_alerts,
        COALESCE(ac.total_alerts, 0) AS total_alerts,
        COALESCE(ac.resolved_alerts, 0) AS resolved_alerts,
        ROUND(100.0 * tc.trips_with_alerts / tc.total_trips, 2) AS alert_rate_pct,
        ROUND(100.0 * COALESCE(ac.resolved_alerts, 0) / NULLIF(COALESCE(ac.total_alerts, 0), 0), 2) AS resolution_rate_pct,
        ROUND(
            100
            - (100.0 * tc.trips_with_alerts / tc.total_trips) * 0.6
            + COALESCE(100.0 * ac.resolved_alerts / NULLIF(ac.total_alerts, 0), 0) * 0.4,
            2
        ) AS city_safety_score
    FROM trip_counts tc
    LEFT JOIN alert_counts ac ON tc.city = ac.city
    ORDER BY city_safety_score DESC
    """
    return pd.read_sql_query(query, connection)


def main() -> None:
    """Write all Power BI-ready flat exports to the project root."""

    generated_database = ensure_trip_database(DB_PATH)
    with sqlite3.connect(DB_PATH) as connection:
        clean_dataframe(export_trip_summary(connection)).to_csv(BASE_DIR / "powerbi_trip_summary.csv", index=False)
        clean_dataframe(export_alerts_timeline(connection)).to_csv(BASE_DIR / "powerbi_alerts_timeline.csv", index=False)
        clean_dataframe(export_verification_performance(connection)).to_csv(BASE_DIR / "powerbi_verification_performance.csv", index=False)
        clean_dataframe(export_city_safety_scorecard(connection)).to_csv(BASE_DIR / "powerbi_city_safety_scorecard.csv", index=False)
    if generated_database:
        print(f"trip_logs.db was missing or incomplete, so a fresh synthetic database was created at {DB_PATH.resolve()}")
    print("Power BI exports created successfully.")


if __name__ == "__main__":
    main()
