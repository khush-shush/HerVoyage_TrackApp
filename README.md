# HerVoyage

HerVoyage is a travel safety project that combines live trip monitoring, timed verification checks, offline voice authentication research, SQL analytics, and Power BI-friendly exports.

## Frontend

- `index.html`
- `styles.css`
- `app.js`
- `assets/alarm.wav`

Open `index.html` in a browser.

## Backend

Files:

- `backend/app.py`
- `backend/requirements.txt`
- `backend/.env.example`

Setup:

1. Copy `backend/.env.example` to `backend/.env`
2. Replace `TWILIO_AUTH_TOKEN` with your real token
3. Install requirements with your local Python
4. Run `python app.py`

If `python` is not on PATH, use your Anaconda Python executable instead.

## Data Analysis & Insights

### Trip Log Schema

The analytics pipeline generates a synthetic SQLite database `trip_logs.db` with four tables:

- `trips`: one row per journey with route plan, actual distance, and final trip status
- `location_events`: GPS-style event stream with route deviation and stagnation markers
- `verification_events`: code and voice verification attempts with outcomes and response times
- `alert_events`: alerts triggered by stagnation, deviation, failed verification, or voice-auth failure

### Business Questions Answered

- `% of trips that triggered each alert type`: most trips complete safely, while deviation and failed-verification alerts are the most common escalations in the seeded baseline.
- `Average time-to-alert after route deviation`: deviation alerts are designed to fire a few minutes after sustained off-route behavior rather than immediately on a single noisy point.
- `False verification rate by hour bucket`: overnight and late-evening windows tend to have worse response behavior in the synthetic baseline.
- `Most dangerous route corridors`: long inter-city corridors produce more alert-heavy journeys than shorter metro hops.
- `Stagnation duration before alert`: stagnation alerts tend to cluster after several minutes of inactivity, not after trivial pauses.
- `Voice failure vs code failure`: voice verification is modeled as slightly more failure-prone than code entry, reflecting noisier real-world conditions.
- `% resolved vs escalated`: most alerts are resolved, but failed-verification events are more likely to stay escalated.
- `Trip safety score by city`: cities with lower alert exposure and stronger alert resolution rates rise to the top of the scorecard.

### Voice Authentication in Plain English

The offline voice module uses a GMM-based speaker verification flow. Instead of retraining a deep learning model for every trip, it builds a user-specific voice profile from multiple enrollment samples, then compares a fresh recording against that stored profile and against a background model.

The module intentionally works from recorded audio files so it stays within the lightweight offline dependency set. Those recordings can come from the HerVoyage frontend recorder or any local WAV capture workflow.

- `FAR` means impostors were incorrectly accepted.
- `FRR` means genuine users were incorrectly rejected.
- `EER` is the threshold point where both error types are balanced.

In a safety system, FRR matters a lot because falsely rejecting a real user can trigger alarms and emergency workflows even when the user is actually safe.

### Running Analysis

1. Install dependencies from `requirements_analysis.txt`
2. Generate the database:

```powershell
python generate_trip_data.py
```

3. Run the SQL export pack:

```powershell
python run_analysis.py
```

If `trip_logs.db` is missing or blank, the script now rebuilds the seeded synthetic database automatically before running the queries.

4. Export Power BI CSVs:

```powershell
python export_for_powerbi.py
```

If the database has not been generated yet, this export script also bootstraps `trip_logs.db` automatically.

5. Run voice-auth evaluation:

```powershell
python voice_auth/evaluate_authenticator.py
```

### Outputs

- SQL query CSVs are written to `analysis_outputs/`
- Power BI CSVs are written to the project root
- Voice-auth evaluation saves `voice_auth/eer_curve.png`
