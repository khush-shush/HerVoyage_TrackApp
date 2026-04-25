"""Generate reproducible synthetic trip data for the HerVoyage analytics workflow."""

from __future__ import annotations

import math
import random
import sqlite3
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path
from typing import Iterable

import numpy as np


BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "trip_logs.db"
RANDOM_SEED = 42
BASE_TIME = datetime(2026, 1, 1, 6, 0, 0)
CITY_COORDS = {
    "Hyderabad": (17.3850, 78.4867),
    "Bengaluru": (12.9716, 77.5946),
    "Chennai": (13.0827, 80.2707),
    "Mumbai": (19.0760, 72.8777),
    "Delhi": (28.6139, 77.2090),
}
TRIP_OUTCOME_WEIGHTS = {
    "safe": 0.62,
    "stagnation": 0.14,
    "deviation": 0.13,
    "failed_verification": 0.11,
}


@dataclass
class TripContext:
    """Carry synthetic trip attributes across event generators."""

    trip_id: int
    user_id: int
    origin: str
    destination: str
    start_time: datetime
    end_time: datetime
    planned_distance_km: float
    actual_distance_km: float
    trip_status: str
    outcome: str
    resolved: bool
    deviation_alert_at: datetime | None
    stagnation_alert_at: datetime | None
    failed_verification_alert_at: datetime | None


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Return the great-circle distance in kilometers between two coordinates."""

    radius_km = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lon / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return radius_km * c


def meters_to_degree_offsets(meters_north: float, meters_east: float, latitude: float) -> tuple[float, float]:
    """Convert meter offsets to approximate latitude and longitude offsets."""

    lat_offset = meters_north / 111_320.0
    lon_offset = meters_east / (111_320.0 * max(math.cos(math.radians(latitude)), 0.2))
    return lat_offset, lon_offset


def interpolate_coordinates(
    start_lat: float,
    start_lon: float,
    end_lat: float,
    end_lon: float,
    progress: float,
) -> tuple[float, float]:
    """Linearly interpolate a coordinate along an origin-destination path."""

    latitude = start_lat + (end_lat - start_lat) * progress
    longitude = start_lon + (end_lon - start_lon) * progress
    return latitude, longitude


def create_schema(connection: sqlite3.Connection) -> None:
    """Create the synthetic analytics schema from scratch."""

    cursor = connection.cursor()
    cursor.executescript(
        """
        DROP TABLE IF EXISTS alert_events;
        DROP TABLE IF EXISTS verification_events;
        DROP TABLE IF EXISTS location_events;
        DROP TABLE IF EXISTS trips;

        CREATE TABLE trips (
            trip_id INTEGER PRIMARY KEY,
            user_id INTEGER NOT NULL,
            start_time TEXT NOT NULL,
            end_time TEXT NOT NULL,
            origin TEXT NOT NULL,
            destination TEXT NOT NULL,
            planned_route_distance_km REAL NOT NULL,
            actual_route_distance_km REAL NOT NULL,
            trip_status TEXT NOT NULL
        );

        CREATE TABLE location_events (
            event_id INTEGER PRIMARY KEY,
            trip_id INTEGER NOT NULL,
            timestamp TEXT NOT NULL,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            deviation_from_route_meters REAL NOT NULL,
            is_stagnant INTEGER NOT NULL,
            stagnant_duration_seconds INTEGER NOT NULL,
            FOREIGN KEY (trip_id) REFERENCES trips(trip_id)
        );

        CREATE TABLE verification_events (
            event_id INTEGER PRIMARY KEY,
            trip_id INTEGER NOT NULL,
            timestamp TEXT NOT NULL,
            verification_type TEXT NOT NULL,
            outcome TEXT NOT NULL,
            response_time_seconds REAL NOT NULL,
            FOREIGN KEY (trip_id) REFERENCES trips(trip_id)
        );

        CREATE TABLE alert_events (
            event_id INTEGER PRIMARY KEY,
            trip_id INTEGER NOT NULL,
            timestamp TEXT NOT NULL,
            alert_reason TEXT NOT NULL,
            alert_sent_to TEXT NOT NULL,
            resolved INTEGER NOT NULL,
            FOREIGN KEY (trip_id) REFERENCES trips(trip_id)
        );
        """
    )
    connection.commit()


def choose_trip_outcome(rng: random.Random) -> str:
    """Sample a trip outcome from the configured synthetic distribution."""

    outcomes = list(TRIP_OUTCOME_WEIGHTS.keys())
    weights = list(TRIP_OUTCOME_WEIGHTS.values())
    return rng.choices(outcomes, weights=weights, k=1)[0]


def generate_trip_contexts(count: int, rng: random.Random) -> list[TripContext]:
    """Generate trip-level rows with realistic city pairs and durations."""

    cities = list(CITY_COORDS.keys())
    contexts: list[TripContext] = []

    for trip_id in range(1, count + 1):
        origin, destination = rng.sample(cities, 2)
        origin_lat, origin_lon = CITY_COORDS[origin]
        destination_lat, destination_lon = CITY_COORDS[destination]

        start_time = BASE_TIME + timedelta(
            days=rng.randint(0, 119),
            minutes=rng.randint(0, 18 * 60),
        )

        direct_distance_km = haversine_km(origin_lat, origin_lon, destination_lat, destination_lon)
        planned_distance_km = direct_distance_km * rng.uniform(1.05, 1.18)
        outcome = choose_trip_outcome(rng)
        resolved = rng.random() < {"safe": 1.0, "stagnation": 0.78, "deviation": 0.72, "failed_verification": 0.58}[outcome]
        actual_multiplier = {
            "safe": rng.uniform(0.98, 1.07),
            "stagnation": rng.uniform(1.00, 1.10),
            "deviation": rng.uniform(1.15, 1.42),
            "failed_verification": rng.uniform(1.00, 1.12),
        }[outcome]
        actual_distance_km = planned_distance_km * actual_multiplier

        speed_kmph = rng.uniform(28, 42)
        duration_hours = actual_distance_km / speed_kmph
        end_time = start_time + timedelta(minutes=max(18, int(duration_hours * 60)))

        trip_status = "completed" if outcome == "safe" else ("alert_triggered" if resolved else "abandoned")

        contexts.append(
            TripContext(
                trip_id=trip_id,
                user_id=1000 + rng.randint(1, 180),
                origin=origin,
                destination=destination,
                start_time=start_time,
                end_time=end_time,
                planned_distance_km=round(planned_distance_km, 2),
                actual_distance_km=round(actual_distance_km, 2),
                trip_status=trip_status,
                outcome=outcome,
                resolved=resolved,
                deviation_alert_at=None,
                stagnation_alert_at=None,
                failed_verification_alert_at=None,
            )
        )

    return contexts


def build_location_events(context: TripContext, rng: random.Random) -> list[tuple]:
    """Create a trajectory of location events for one synthetic trip."""

    origin_lat, origin_lon = CITY_COORDS[context.origin]
    destination_lat, destination_lon = CITY_COORDS[context.destination]
    total_seconds = int((context.end_time - context.start_time).total_seconds())
    event_count = max(8, min(30, total_seconds // 180))
    event_spacing = total_seconds / max(event_count - 1, 1)

    stagnation_start = rng.randint(max(2, event_count // 4), max(3, event_count // 2))
    stagnation_length = rng.randint(3, 6)
    deviation_start = rng.randint(max(2, event_count // 3), max(3, (2 * event_count) // 3))
    perpendicular_angle = math.atan2(destination_lon - origin_lon, destination_lat - origin_lat) + math.pi / 2

    events: list[tuple] = []
    stagnant_duration = 0
    fixed_stagnant_point: tuple[float, float] | None = None

    for index in range(event_count):
        timestamp = context.start_time + timedelta(seconds=index * event_spacing)
        progress = index / max(event_count - 1, 1)
        latitude, longitude = interpolate_coordinates(origin_lat, origin_lon, destination_lat, destination_lon, progress)

        base_noise_north = rng.uniform(-35, 35)
        base_noise_east = rng.uniform(-35, 35)
        lat_noise, lon_noise = meters_to_degree_offsets(base_noise_north, base_noise_east, latitude)
        latitude += lat_noise
        longitude += lon_noise

        deviation_meters = abs(rng.gauss(40, 18))
        is_stagnant = 0
        stagnant_duration = 0 if index == 0 else stagnant_duration

        if context.outcome == "stagnation" and stagnation_start <= index < stagnation_start + stagnation_length:
            if fixed_stagnant_point is None:
                fixed_stagnant_point = (latitude, longitude)
            latitude, longitude = fixed_stagnant_point
            is_stagnant = 1
            stagnant_duration += int(event_spacing)
            deviation_meters = abs(rng.gauss(55, 20))
            if index == stagnation_start + stagnation_length - 1:
                context.stagnation_alert_at = timestamp + timedelta(seconds=rng.randint(90, 240))
        else:
            stagnant_duration = 0

        if context.outcome == "deviation" and index >= deviation_start:
            deviation_meters = rng.uniform(180, 850)
            north_offset = math.cos(perpendicular_angle) * deviation_meters
            east_offset = math.sin(perpendicular_angle) * deviation_meters
            lat_offset, lon_offset = meters_to_degree_offsets(north_offset, east_offset, latitude)
            latitude += lat_offset
            longitude += lon_offset
            if context.deviation_alert_at is None:
                context.deviation_alert_at = timestamp + timedelta(seconds=rng.randint(120, 480))

        if context.outcome == "failed_verification":
            deviation_meters = abs(rng.gauss(60, 25))

        events.append(
            (
                context.trip_id,
                timestamp.isoformat(sep=" "),
                round(latitude, 6),
                round(longitude, 6),
                round(deviation_meters, 2),
                is_stagnant,
                stagnant_duration,
            )
        )

    return events


def build_verification_events(context: TripContext, rng: random.Random) -> list[tuple]:
    """Create code and voice verification attempts for a trip."""

    duration_seconds = int((context.end_time - context.start_time).total_seconds())
    checkins = max(2, min(4, duration_seconds // 1800))
    verification_rows: list[tuple] = []

    for check_index in range(checkins):
        check_time = context.start_time + timedelta(
            seconds=((check_index + 1) * duration_seconds) / (checkins + 1)
        )
        code_outcome = "passed"
        voice_outcome = "passed"
        code_response = rng.uniform(4, 18)
        voice_response = rng.uniform(5, 22)

        if context.outcome == "failed_verification" and check_index >= checkins - 1:
            code_outcome = rng.choices(["failed", "no_response"], weights=[0.55, 0.45], k=1)[0]
            voice_outcome = rng.choices(["failed", "no_response"], weights=[0.65, 0.35], k=1)[0]
            code_response = 0.0 if code_outcome == "no_response" else rng.uniform(18, 45)
            voice_response = 0.0 if voice_outcome == "no_response" else rng.uniform(20, 50)
            context.failed_verification_alert_at = check_time + timedelta(seconds=rng.randint(30, 180))
        elif context.outcome in {"stagnation", "deviation"} and rng.random() < 0.25:
            code_outcome = rng.choices(["passed", "failed"], weights=[0.7, 0.3], k=1)[0]
            voice_outcome = rng.choices(["passed", "failed"], weights=[0.78, 0.22], k=1)[0]
            code_response = rng.uniform(8, 28)
            voice_response = rng.uniform(8, 30)

        verification_rows.extend(
            [
                (
                    context.trip_id,
                    check_time.isoformat(sep=" "),
                    "code",
                    code_outcome,
                    round(code_response, 2),
                ),
                (
                    context.trip_id,
                    (check_time + timedelta(seconds=10)).isoformat(sep=" "),
                    "voice",
                    voice_outcome,
                    round(voice_response, 2),
                ),
            ]
        )

    return verification_rows


def build_alert_events(context: TripContext, rng: random.Random) -> list[tuple]:
    """Create alert records for risky trips."""

    rows: list[tuple] = []

    if context.outcome == "stagnation" and context.stagnation_alert_at:
        rows.append(
            (
                context.trip_id,
                context.stagnation_alert_at.isoformat(sep=" "),
                "stagnation",
                rng.choices(["emergency_contact", "authorities", "both"], weights=[0.32, 0.18, 0.50], k=1)[0],
                int(context.resolved),
            )
        )

    if context.outcome == "deviation" and context.deviation_alert_at:
        rows.append(
            (
                context.trip_id,
                context.deviation_alert_at.isoformat(sep=" "),
                "deviation",
                rng.choices(["emergency_contact", "authorities", "both"], weights=[0.35, 0.22, 0.43], k=1)[0],
                int(context.resolved),
            )
        )

    if context.outcome == "failed_verification" and context.failed_verification_alert_at:
        rows.append(
            (
                context.trip_id,
                context.failed_verification_alert_at.isoformat(sep=" "),
                rng.choices(["failed_verification", "voice_auth_failure"], weights=[0.55, 0.45], k=1)[0],
                rng.choices(["emergency_contact", "authorities", "both"], weights=[0.18, 0.22, 0.60], k=1)[0],
                int(context.resolved),
            )
        )

    return rows


def insert_many(connection: sqlite3.Connection, query: str, rows: Iterable[tuple]) -> None:
    """Execute an executemany insert for a sequence of rows."""

    connection.executemany(query, rows)
    connection.commit()


def populate_database(connection: sqlite3.Connection, trip_count: int, seed: int) -> None:
    """Populate the SQLite database with fully synthetic trip, event, and alert data."""

    rng = random.Random(seed)
    np.random.seed(seed)
    contexts = generate_trip_contexts(trip_count, rng)

    trip_rows = [
        (
            context.trip_id,
            context.user_id,
            context.start_time.isoformat(sep=" "),
            context.end_time.isoformat(sep=" "),
            context.origin,
            context.destination,
            context.planned_distance_km,
            context.actual_distance_km,
            context.trip_status,
        )
        for context in contexts
    ]
    insert_many(
        connection,
        """
        INSERT INTO trips (
            trip_id, user_id, start_time, end_time, origin, destination,
            planned_route_distance_km, actual_route_distance_km, trip_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        trip_rows,
    )

    location_rows: list[tuple] = []
    verification_rows: list[tuple] = []
    alert_rows: list[tuple] = []

    for context in contexts:
        location_rows.extend(build_location_events(context, rng))
        verification_rows.extend(build_verification_events(context, rng))
        alert_rows.extend(build_alert_events(context, rng))

    insert_many(
        connection,
        """
        INSERT INTO location_events (
            trip_id, timestamp, latitude, longitude,
            deviation_from_route_meters, is_stagnant, stagnant_duration_seconds
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        location_rows,
    )
    insert_many(
        connection,
        """
        INSERT INTO verification_events (
            trip_id, timestamp, verification_type, outcome, response_time_seconds
        ) VALUES (?, ?, ?, ?, ?)
        """,
        verification_rows,
    )
    insert_many(
        connection,
        """
        INSERT INTO alert_events (
            trip_id, timestamp, alert_reason, alert_sent_to, resolved
        ) VALUES (?, ?, ?, ?, ?)
        """,
        alert_rows,
    )


def main() -> None:
    """Generate the trip logs SQLite database with a reproducible random seed."""

    connection = sqlite3.connect(DB_PATH)
    try:
        create_schema(connection)
        populate_database(connection, trip_count=500, seed=RANDOM_SEED)
    finally:
        connection.close()
    print(f"Synthetic trip database created at {DB_PATH.resolve()}")


if __name__ == "__main__":
    main()
