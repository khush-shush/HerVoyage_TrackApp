-- QUERY_NAME: 01_trip_alert_type_percentage
-- BUSINESS_QUESTION: What percentage of all trips triggered each alert type?
SELECT
    alert_reason,
    ROUND(100.0 * COUNT(DISTINCT trip_id) / (SELECT COUNT(*) FROM trips), 2) AS trip_percentage
FROM alert_events
GROUP BY alert_reason
ORDER BY trip_percentage DESC;

-- QUERY_NAME: 02_average_time_to_alert_after_route_deviation
-- BUSINESS_QUESTION: How long does it typically take for the system to trigger an alert after route deviation begins?
WITH first_deviation AS (
    SELECT
        trip_id,
        MIN(timestamp) AS first_deviation_timestamp
    FROM location_events
    WHERE deviation_from_route_meters >= 150
    GROUP BY trip_id
),
first_deviation_alert AS (
    SELECT
        trip_id,
        MIN(timestamp) AS first_alert_timestamp
    FROM alert_events
    WHERE alert_reason = 'deviation'
    GROUP BY trip_id
)
SELECT
    ROUND(AVG((julianday(first_alert_timestamp) - julianday(first_deviation_timestamp)) * 24 * 60), 2) AS avg_minutes_to_alert
FROM first_deviation
JOIN first_deviation_alert USING (trip_id);

-- QUERY_NAME: 03_false_verification_rate_by_hour
-- BUSINESS_QUESTION: During which time-of-day windows do false or missed verifications happen most often?
SELECT
    STRFTIME('%H:00', timestamp) AS hour_bucket,
    verification_type,
    COUNT(*) AS total_attempts,
    SUM(CASE WHEN outcome IN ('failed', 'no_response') THEN 1 ELSE 0 END) AS failed_or_missed_attempts,
    ROUND(
        100.0 * SUM(CASE WHEN outcome IN ('failed', 'no_response') THEN 1 ELSE 0 END) / COUNT(*),
        2
    ) AS false_verification_rate_pct
FROM verification_events
GROUP BY hour_bucket, verification_type
ORDER BY hour_bucket, verification_type;

-- QUERY_NAME: 04_most_dangerous_route_corridors
-- BUSINESS_QUESTION: Which origin-destination corridors generate the highest concentration of alerts?
SELECT
    t.origin,
    t.destination,
    COUNT(a.event_id) AS alert_count,
    COUNT(DISTINCT t.trip_id) AS impacted_trips,
    ROUND(1.0 * COUNT(a.event_id) / COUNT(DISTINCT t.trip_id), 2) AS alerts_per_trip
FROM trips t
JOIN alert_events a ON t.trip_id = a.trip_id
GROUP BY t.origin, t.destination
ORDER BY alert_count DESC, alerts_per_trip DESC;

-- QUERY_NAME: 05_stagnation_duration_distribution
-- BUSINESS_QUESTION: How long do users typically remain stagnant before a stagnation alert is fired?
WITH pre_alert_stagnation AS (
    SELECT
        l.trip_id,
        MAX(l.stagnant_duration_seconds) AS max_stagnant_duration_seconds
    FROM location_events l
    JOIN alert_events a
      ON l.trip_id = a.trip_id
     AND a.alert_reason = 'stagnation'
     AND l.timestamp <= a.timestamp
    WHERE l.is_stagnant = 1
    GROUP BY l.trip_id
)
SELECT
    CASE
        WHEN max_stagnant_duration_seconds < 180 THEN '<3 min'
        WHEN max_stagnant_duration_seconds < 360 THEN '3-6 min'
        WHEN max_stagnant_duration_seconds < 600 THEN '6-10 min'
        ELSE '10+ min'
    END AS stagnation_bucket,
    COUNT(*) AS trip_count
FROM pre_alert_stagnation
GROUP BY stagnation_bucket
ORDER BY trip_count DESC;

-- QUERY_NAME: 06_voice_vs_code_failure_rate
-- BUSINESS_QUESTION: Which verification channel fails more often: voice authentication or code verification?
SELECT
    verification_type,
    COUNT(*) AS total_attempts,
    SUM(CASE WHEN outcome IN ('failed', 'no_response') THEN 1 ELSE 0 END) AS failed_attempts,
    ROUND(
        100.0 * SUM(CASE WHEN outcome IN ('failed', 'no_response') THEN 1 ELSE 0 END) / COUNT(*),
        2
    ) AS failure_rate_pct
FROM verification_events
GROUP BY verification_type
ORDER BY failure_rate_pct DESC;

-- QUERY_NAME: 07_alert_resolution_vs_escalation
-- BUSINESS_QUESTION: What percentage of alerts are successfully resolved versus staying escalated?
SELECT
    CASE WHEN resolved = 1 THEN 'resolved' ELSE 'escalated' END AS alert_outcome,
    COUNT(*) AS alert_count,
    ROUND(100.0 * COUNT(*) / (SELECT COUNT(*) FROM alert_events), 2) AS percentage_of_alerts
FROM alert_events
GROUP BY alert_outcome
ORDER BY alert_count DESC;

-- QUERY_NAME: 08_trip_safety_score_by_city
-- BUSINESS_QUESTION: Which cities score best on a composite safety metric that rewards low alerts and strong resolution?
WITH city_trip_stats AS (
    SELECT
        origin AS city,
        COUNT(*) AS total_trips,
        SUM(CASE WHEN trip_status <> 'completed' THEN 1 ELSE 0 END) AS trips_with_alerts
    FROM trips
    GROUP BY origin
),
city_alert_stats AS (
    SELECT
        t.origin AS city,
        COUNT(a.event_id) AS total_alerts,
        SUM(CASE WHEN a.resolved = 1 THEN 1 ELSE 0 END) AS resolved_alerts
    FROM trips t
    LEFT JOIN alert_events a ON t.trip_id = a.trip_id
    GROUP BY t.origin
)
SELECT
    c.city,
    c.total_trips,
    c.trips_with_alerts,
    COALESCE(a.total_alerts, 0) AS total_alerts,
    COALESCE(a.resolved_alerts, 0) AS resolved_alerts,
    ROUND(100.0 * c.trips_with_alerts / c.total_trips, 2) AS alert_rate_pct,
    COALESCE(
        ROUND(100.0 * COALESCE(a.resolved_alerts, 0) / NULLIF(COALESCE(a.total_alerts, 0), 0), 2),
        0
    ) AS alert_resolution_rate_pct,
    ROUND(
        100
        - (100.0 * c.trips_with_alerts / c.total_trips) * 0.6
        + COALESCE(100.0 * a.resolved_alerts / NULLIF(a.total_alerts, 0), 0) * 0.4,
        2
    ) AS composite_safety_score
FROM city_trip_stats c
LEFT JOIN city_alert_stats a ON c.city = a.city
ORDER BY composite_safety_score DESC;
