const tripForm = document.getElementById("trip-form");
const startTripButton = document.getElementById("start-trip-btn");
const stopTripButton = document.getElementById("stop-trip-btn");
const submitCheckButton = document.getElementById("submit-check-btn");
const submitStopButton = document.getElementById("submit-stop-btn");
const recordVoiceButton = document.getElementById("record-voice-btn");
const stopVoiceButton = document.getElementById("stop-voice-btn");
const verifyVoiceButton = document.getElementById("verify-voice-btn");
const enrollVoiceButton = document.getElementById("enroll-voice-btn");
const startTrackingButton = document.getElementById("start-tracking-btn");
const simulateButton = document.getElementById("simulate-btn");
const alarmButton = document.getElementById("alarm-btn");
const prepareAlertButton = document.getElementById("prepare-alert-btn");
const sendAlertButton = document.getElementById("send-alert-btn");
const modal = document.getElementById("verification-modal");
const modalTimer = document.getElementById("modal-timer");
const modalCopy = document.getElementById("modal-copy");
const modalFocusButton = document.getElementById("modal-focus-btn");

const travelerName = document.getElementById("traveler-name");
const destination = document.getElementById("destination");
const emergencyContacts = document.getElementById("emergency-contacts");
const checkinInterval = document.getElementById("checkin-interval");
const setupSafetyCode = document.getElementById("setup-safety-code");
const setupStopCode = document.getElementById("setup-stop-code");
const journeyCodeEntry = document.getElementById("journey-code-entry");
const stopCodeEntry = document.getElementById("stop-code-entry");
const journeyState = document.getElementById("journey-state");
const codeStatus = document.getElementById("code-status");
const voiceStatus = document.getElementById("voice-status");
const phoneStatus = document.getElementById("phone-status");

const tripStatusNote = document.getElementById("trip-status-note");
const checkResult = document.getElementById("check-result");
const voiceStatusText = document.getElementById("voice-status-text");
const voicePlayback = document.getElementById("voice-playback");
const enrollStatus = document.getElementById("enroll-status");
const enrollCount = document.getElementById("enroll-count");
const alarmAudio = document.getElementById("alarm-audio");
const twilioFrom = document.getElementById("twilio-from");
const twilioTo = document.getElementById("twilio-to");
const alertPreview = document.getElementById("alert-preview");
const backendStatus = document.getElementById("backend-status");

const riskBanner = document.getElementById("risk-banner");
const riskTitle = document.getElementById("risk-title");
const riskCopy = document.getElementById("risk-copy");
const routeOutput = document.getElementById("route-output");
const identityOutput = document.getElementById("identity-output");
const actionOutput = document.getElementById("action-output");
const timelineList = document.getElementById("timeline-list");
const commandList = document.getElementById("command-list");
const travelerOutput = document.getElementById("traveler-output");
const destinationOutput = document.getElementById("destination-output");
const latitudeOutput = document.getElementById("latitude-output");
const longitudeOutput = document.getElementById("longitude-output");
const accuracyOutput = document.getElementById("accuracy-output");
const updatedOutput = document.getElementById("updated-output");
const mapMode = document.getElementById("map-mode");

const userTrail = document.getElementById("user-trail");
const userMarker = document.getElementById("user-marker");
const destinationDot = document.getElementById("destination-dot");
const analysisTabs = document.querySelectorAll("[data-analysis-view]");
const analysisStageTitle = document.getElementById("analysis-stage-title");
const analysisStageBadge = document.getElementById("analysis-stage-badge");
const analysisStageCopy = document.getElementById("analysis-stage-copy");
const analysisStagePurpose = document.getElementById("analysis-stage-purpose");
const analysisCommand = document.getElementById("analysis-command");
const analysisOutputList = document.getElementById("analysis-output-list");
const analysisCheckList = document.getElementById("analysis-check-list");
const analysisCopyButton = document.getElementById("copy-analysis-command");
const analysisCopyStatus = document.getElementById("analysis-copy-status");
const analysisQuestionGrid = document.getElementById("analysis-question-grid");
const analysisExportGrid = document.getElementById("analysis-export-grid");

const GRAPHHOPPER_API_KEY = "0dda774a-d9af-4c81-84f0-b1b866609dbc";
const ANALYSIS_ROOT = "C:\\Users\\Khushi\\OneDrive\\Documents\\New project\\HerVoyage";

const scenarios = {
  safe: {
    bannerClass: "safe",
    title: "Monitoring safely",
    copy: "Trip is active and the latest signals look safe. HerVoyage keeps tracking and waits for the next code-and-voice check-in.",
    action: "Continue monitoring",
  },
  verify: {
    bannerClass: "verify",
    title: "Verification required",
    copy: "HerVoyage needs a fresh in-journey confirmation. Enter the safety code and record a voice sample to keep the trip active.",
    action: "Request code and voice verification",
  },
  alert: {
    bannerClass: "alert",
    title: "Emergency alert triggered",
    copy: "Risk conditions crossed the escalation threshold. HerVoyage preserves the last trusted coordinates and prepares emergency outreach.",
    action: "Dispatch emergency alerts",
  },
};

const tripState = {
  active: false,
  startedAt: null,
  nextCheckAt: null,
  safetyCode: "",
  stopCode: "",
  intervalTimer: null,
  recorder: null,
  chunks: [],
  voiceReady: false,
  voiceBlob: null,
  enrollmentBlobs: [],
  voiceEnrolled: false,
  destinationCoords: null,
  activePrompt: false,
  failedCodeAttempts: 0,
  promptTimer: null,
  promptDeadline: null,
};

const mapState = {
  watcherId: null,
  simulationId: null,
  currentMode: "idle",
  points: [],
  plannedRoute: [],
  simulatedRoute: [
    { latitude: 22.5726, longitude: 88.3639, accuracy: 14 },
    { latitude: 22.5738, longitude: 88.3661, accuracy: 13 },
    { latitude: 22.5751, longitude: 88.3692, accuracy: 12 },
    { latitude: 22.5768, longitude: 88.3734, accuracy: 12 },
    { latitude: 22.5784, longitude: 88.3771, accuracy: 10 },
    { latitude: 22.5802, longitude: 88.3816, accuracy: 10 },
    { latitude: 22.5824, longitude: 88.3863, accuracy: 9 },
    { latitude: 22.5848, longitude: 88.3911, accuracy: 9 },
  ],
};

const analysisViews = {
  dependencies: {
    badge: "Step 1",
    title: "Install analysis stack",
    copy: "Prepare the lightweight analysis environment before generating synthetic trips, exports, and voice-auth metrics.",
    purpose: "This installs only the libraries used by the new analytics pipeline: SQLite-backed data generation, CSV exports, classic GMM voice verification, and FAR/FRR/EER plotting.",
    command: `cd "${ANALYSIS_ROOT}"
python -m pip install -r requirements_analysis.txt`,
    outputs: [
      "Installs pandas, numpy, librosa, scikit-learn, matplotlib, and scipy from requirements_analysis.txt.",
      "Keeps the analytics workflow separate from the live trip frontend and backend runtime.",
    ],
    checks: [
      "If python is missing, run the same command with your Anaconda Python executable.",
      "You only need this once per machine or environment unless the packages are removed.",
    ],
  },
  generate: {
    badge: "Step 2",
    title: "Generate synthetic trip data",
    copy: "Build the reproducible SQLite database that powers the SQL questions, Power BI exports, and safety scorecards.",
    purpose: "This stage creates 500 realistic synthetic trips with safe journeys, route deviations, stagnation cases, and verification failures across Hyderabad, Bengaluru, Chennai, Mumbai, and Delhi.",
    command: `cd "${ANALYSIS_ROOT}"
python generate_trip_data.py`,
    outputs: [
      "Creates trip_logs.db with trips, location_events, verification_events, and alert_events tables.",
      "Uses a fixed random seed so the synthetic distribution stays reproducible across runs.",
    ],
    checks: [
      "Look for the success message showing the absolute path to trip_logs.db.",
      "Re-running the script refreshes the database from scratch using the same seeded baseline.",
    ],
  },
  sql: {
    badge: "Step 3",
    title: "Run SQL analysis pack",
    copy: "Execute the eight business queries and export each result into analysis_outputs for quick review.",
    purpose: "This stage turns the trip database into decision-ready CSV outputs covering alert types, time-to-alert, verification failure windows, route corridors, stagnation distributions, and city safety scores.",
    command: `cd "${ANALYSIS_ROOT}"
python run_analysis.py`,
    outputs: [
      "Creates analysis_outputs/ with one CSV per SQL query plus analysis_manifest.csv.",
      "Produces flat outputs that can be reviewed directly or fed into other reporting layers.",
    ],
    checks: [
      "Confirm that analysis_outputs contains eight query CSVs and the manifest file.",
      "If trip_logs.db is missing or blank, the script will generate a fresh seeded database first.",
      "The manifest helps you track which business question maps to each exported result file.",
    ],
  },
  powerbi: {
    badge: "Step 4",
    title: "Export Power BI datasets",
    copy: "Flatten the synthetic database into clean, import-ready CSV tables for dashboards and scorecards.",
    purpose: "This stage creates reporting tables with snake_case columns, formatted timestamps, and filled defaults so Power BI can ingest the data without extra cleanup.",
    command: `cd "${ANALYSIS_ROOT}"
python export_for_powerbi.py`,
    outputs: [
      "Creates powerbi_trip_summary.csv, powerbi_alerts_timeline.csv, powerbi_verification_performance.csv, and powerbi_city_safety_scorecard.csv.",
      "Ensures clean datetime formatting and no null gaps in the exported datasets.",
    ],
    checks: [
      "Import the four CSV files directly into Power BI as flat tables.",
      "If trip_logs.db does not exist yet, the export script will create it automatically before writing CSVs.",
      "Use the city safety scorecard for high-level reporting and the alerts timeline for drill-down analysis.",
    ],
  },
  voice: {
    badge: "Step 5",
    title: "Evaluate offline voice authentication",
    copy: "Run the lightweight GMM speaker-verification evaluator and inspect the FAR, FRR, and EER trade-off.",
    purpose: "This stage simulates five users with genuine and impostor attempts, sweeps thresholds, and shows where the offline verifier best balances convenience and safety risk.",
    command: `cd "${ANALYSIS_ROOT}"
python voice_auth/evaluate_authenticator.py`,
    outputs: [
      "Prints FAR, FRR, EER, and the recommended threshold to the terminal.",
      "Saves voice_auth/eer_curve.png so you can inspect the threshold trade-off visually.",
    ],
    checks: [
      "The evaluator uses temporary synthetic profiles so it does not overwrite real saved voice profiles.",
      "Choose a lower-FRR threshold when you want fewer genuine users rejected during safety checks.",
    ],
  },
};

const analysisQuestions = [
  {
    title: "Alert type share",
    detail: "What percentage of trips trigger each alert reason so the team knows which failure modes dominate the safety workload.",
  },
  {
    title: "Deviation time-to-alert",
    detail: "How quickly the platform escalates after a route drifts far enough from the planned journey.",
  },
  {
    title: "Verification failures by hour",
    detail: "Which hour buckets show the highest missed or failed code and voice responses.",
  },
  {
    title: "Dangerous route corridors",
    detail: "Which origin-destination pairs generate the highest concentration of alert-heavy trips.",
  },
  {
    title: "Stagnation distribution",
    detail: "How long users tend to remain stationary before a stagnation alert is triggered.",
  },
  {
    title: "Voice vs code failure rate",
    detail: "Whether voice authentication or code verification fails more often in the synthetic baseline.",
  },
  {
    title: "Resolved vs escalated alerts",
    detail: "What share of alerts are resolved cleanly versus remaining in escalation status.",
  },
  {
    title: "City safety score",
    detail: "Which cities perform best when combining lower alert exposure with stronger alert resolution.",
  },
];

const analysisExports = [
  {
    name: "analysis_outputs/*.csv",
    detail: "One CSV per SQL question, plus a manifest that maps each file to its business question.",
    format: "SQL query outputs",
  },
  {
    name: "powerbi_trip_summary.csv",
    detail: "One row per trip with route, alert, response, and stagnation metrics.",
    format: "Power BI flat table",
  },
  {
    name: "powerbi_alerts_timeline.csv",
    detail: "Alert events with time, alert type, city context, and resolution status.",
    format: "Timeline dataset",
  },
  {
    name: "powerbi_verification_performance.csv",
    detail: "Verification results grouped by type, hour bucket, city, and trip state.",
    format: "Performance dataset",
  },
  {
    name: "powerbi_city_safety_scorecard.csv",
    detail: "Aggregated city-level safety metrics for dashboard scorecards.",
    format: "Scorecard dataset",
  },
  {
    name: "voice_auth/eer_curve.png",
    detail: "FAR versus FRR curve showing the recommended operating threshold for the offline voice verifier.",
    format: "Evaluation chart",
  },
];

tripForm.addEventListener("submit", (event) => {
  event.preventDefault();
  renderDecision();
});

startTripButton.addEventListener("click", startTrip);
stopTripButton.addEventListener("click", softStopTrip);
submitCheckButton.addEventListener("click", submitJourneyCheck);
submitStopButton.addEventListener("click", confirmStopTrip);
recordVoiceButton.addEventListener("click", startVoiceRecording);
stopVoiceButton.addEventListener("click", stopVoiceRecording);
verifyVoiceButton.addEventListener("click", verifyRecordedVoice);
enrollVoiceButton.addEventListener("click", enrollRecordedVoice);
startTrackingButton.addEventListener("click", startRealTracking);
simulateButton.addEventListener("click", startSimulation);
prepareAlertButton.addEventListener("click", prepareAlertPreview);
sendAlertButton.addEventListener("click", sendRealAlert);
modalFocusButton.addEventListener("click", () => {
  modal.classList.add("hidden");
  journeyCodeEntry.scrollIntoView({ behavior: "smooth", block: "center" });
  window.setTimeout(() => {
    journeyCodeEntry.focus();
  }, 150);
});

alarmButton.addEventListener("click", async () => {
  alarmAudio.currentTime = 0;
  try {
    await alarmAudio.play();
  } catch (error) {
    console.error("Audio preview could not start:", error);
  }
});

document.querySelectorAll(".feature-card, .stack-card, .monitor-section, #analysis-console .analysis-console-panel, #analysis-console .info-panel").forEach((item) => {
  item.classList.add("reveal");
});

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
    }
  });
}, { threshold: 0.18 });

document.querySelectorAll(".reveal").forEach((item) => observer.observe(item));

renderTripMeta();
renderDecision();
updateTrackingOutputs(null);
updateMapVisuals();
prepareAlertPreview();
renderAnalysisConsole("dependencies");
renderAnalysisQuestions();
renderAnalysisExports();

analysisTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    renderAnalysisConsole(tab.dataset.analysisView);
  });
});

analysisCopyButton?.addEventListener("click", copyAnalysisCommand);

function startTrip() {
  const safetyCode = setupSafetyCode.value.trim();
  const stopCode = setupStopCode.value.trim();

  if (!safetyCode || !stopCode) {
    tripStatusNote.textContent = "Create both the safety check code and the stop trip code before starting.";
    return;
  }

  tripState.active = true;
  tripState.startedAt = Date.now();
  tripState.safetyCode = safetyCode;
  tripState.stopCode = stopCode;
  tripState.voiceReady = false;
  tripState.voiceBlob = null;
  tripState.enrollmentBlobs = [];
  tripState.activePrompt = false;
  tripState.failedCodeAttempts = 0;
  clearPromptTimer();
  voicePlayback.removeAttribute("src");
  voicePlayback.load();
  voiceStatus.value = "unavailable";
  codeStatus.value = "missed";
  scheduleNextCheck();
  requestNotificationPermission();
  loadRouteForDestination();
  tripStatusNote.textContent = `Trip started for ${travelerName.value || "the traveler"}. First secure check-in is scheduled now.`;
  checkResult.textContent = "Trip active. Record a voice sample and use the journey code field during check-ins.";
  renderDecision();
}

function softStopTrip() {
  stopCodeEntry.focus();
  checkResult.textContent = "Enter the stop trip code in the field below, then press Confirm stop trip.";
}

function confirmStopTrip() {
  if (!tripState.active) {
    checkResult.textContent = "Trip is not active.";
    return;
  }

  if (stopCodeEntry.value.trim() !== tripState.stopCode) {
    checkResult.textContent = "Stop code did not match. Trip remains active.";
    return;
  }

  resetTripState("Trip stopped securely. Monitoring and check timers have ended.");
}

function submitJourneyCheck() {
  if (!tripState.active) {
    checkResult.textContent = "Start the trip first before submitting a check-in.";
    return;
  }

  if (!tripState.activePrompt) {
    checkResult.textContent = "No check-in is due yet. Wait for the next prompt.";
    return;
  }

  const codeMatches = journeyCodeEntry.value.trim() === tripState.safetyCode;
  const voiceMatches = tripState.voiceReady;

  codeStatus.value = codeMatches ? "valid" : journeyCodeEntry.value.trim() ? "invalid" : "missed";
  voiceStatus.value = voiceMatches ? "verified" : "unavailable";

  if (codeMatches) {
    tripState.failedCodeAttempts = 0;
    tripState.activePrompt = false;
    closeVerificationModal();
    checkResult.textContent = voiceMatches
      ? "Check-in accepted. Code matched and voice sample is available."
      : "Code accepted but voice verification is missing. Alarm triggered.";

    if (voiceMatches) {
      scheduleNextCheck();
    } else {
      triggerSafetyPrompt();
    }
  } else {
    tripState.failedCodeAttempts += 1;
    checkResult.textContent = `Incorrect code attempt ${tripState.failedCodeAttempts} of 3.`;

    if (tripState.failedCodeAttempts >= 3) {
      codeStatus.value = "invalid";
      tripState.activePrompt = false;
      closeVerificationModal();
      checkResult.textContent = "Code failed 3 times. Alarm triggered and emergency mode activated.";
      triggerSafetyPrompt();
    }
  }

  renderDecision();
}

async function startVoiceRecording() {
  if (!("MediaRecorder" in window) || !navigator.mediaDevices?.getUserMedia) {
    voiceStatusText.textContent = "Voice recording is not supported in this browser.";
    return;
  }

  if (tripState.recorder && tripState.recorder.state === "recording") {
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    tripState.chunks = [];
    tripState.recorder = new MediaRecorder(stream);

    tripState.recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) {
        tripState.chunks.push(event.data);
      }
    });

    tripState.recorder.addEventListener("stop", () => {
      const blob = new Blob(tripState.chunks, { type: tripState.recorder.mimeType || "audio/webm" });
      const audioUrl = URL.createObjectURL(blob);
      voicePlayback.src = audioUrl;
      tripState.voiceBlob = blob;
      tripState.voiceReady = false;
      voiceStatus.value = "unavailable";
      voiceStatusText.textContent = "Voice sample recorded. Now enroll it before the trip or verify it during the trip.";
      tripState.enrollmentBlobs.push(blob);
      enrollCount.textContent = `Enrollment samples captured: ${tripState.enrollmentBlobs.length}`;
      tripState.recorder.stream.getTracks().forEach((track) => track.stop());
      renderDecision();
    });

    tripState.recorder.start();
    voiceStatusText.textContent = "Recording voice sample...";
  } catch (error) {
    voiceStatusText.textContent = "Microphone permission was denied or unavailable.";
  }
}

function stopVoiceRecording() {
  if (!tripState.recorder || tripState.recorder.state !== "recording") {
    voiceStatusText.textContent = "No active recording to stop.";
    return;
  }

  tripState.recorder.stop();
}

function scheduleNextCheck() {
  if (tripState.intervalTimer) {
    window.clearInterval(tripState.intervalTimer);
  }

  const intervalMs = Number(checkinInterval.value) * 60 * 1000;
  tripState.nextCheckAt = Date.now() + intervalMs;
  tripState.intervalTimer = window.setInterval(updateCheckCountdown, 1000);
  updateCheckCountdown();
}

function updateCheckCountdown() {
  if (!tripState.active || !tripState.nextCheckAt) {
    return;
  }

  const remainingMs = tripState.nextCheckAt - Date.now();
  if (remainingMs <= 0) {
    window.clearInterval(tripState.intervalTimer);
    tripState.intervalTimer = null;
    codeStatus.value = "missed";
    voiceStatus.value = tripState.voiceReady ? "verified" : "unavailable";
    tripState.activePrompt = true;
    tripState.failedCodeAttempts = 0;
    tripState.promptDeadline = Date.now() + 10000;
    tripStatusNote.textContent = "Check-in due now. Enter your safety code. Alarm will sound only after 3 failed attempts.";
    checkResult.textContent = "Verification window is active. Attempt 1 of 3 is ready.";
    openVerificationModal();
    renderDecision();
    return;
  }

  tripStatusNote.textContent = `Trip active. Next secure check-in in ${formatRemaining(remainingMs)}.`;
}

function resetTripState(message) {
  if (tripState.intervalTimer) {
    window.clearInterval(tripState.intervalTimer);
    tripState.intervalTimer = null;
  }

  tripState.active = false;
  tripState.startedAt = null;
  tripState.nextCheckAt = null;
  tripState.safetyCode = "";
  tripState.stopCode = "";
  tripState.voiceReady = false;
  tripState.activePrompt = false;
  tripState.destinationCoords = null;
  tripState.failedCodeAttempts = 0;
  clearPromptTimer();
  closeVerificationModal();
  journeyCodeEntry.value = "";
  stopCodeEntry.value = "";
  codeStatus.value = "missed";
  voiceStatus.value = "unavailable";
  tripStatusNote.textContent = message;
  checkResult.textContent = message;
  renderDecision();
}

function renderDecision() {
  const state = journeyState.value;
  const code = codeStatus.value;
  const voice = voiceStatus.value;
  const phone = phoneStatus.value;

  const decision = resolveScenario(state, code, voice, phone);
  riskBanner.className = `monitor-banner ${decision.bannerClass}`;
  riskTitle.textContent = decision.title;
  riskCopy.textContent = decision.copy;
  routeOutput.textContent = describeRoute(state);
  identityOutput.textContent = describeIdentity(code, voice, phone);
  actionOutput.textContent = tripState.active ? decision.action : "Trip has not started";
  timelineList.innerHTML = buildTimeline(state, code, voice, phone, decision.key)
    .map((item) => `<li>${item}</li>`)
    .join("");
  renderTripMeta();
  renderCommands(decision.key);
  prepareAlertPreview();
}

function resolveScenario(state, code, voice, phone) {
  if (!tripState.active) {
    return { key: "safe", ...scenarios.safe };
  }

  if (phone === "offline") {
    return { key: "alert", ...scenarios.alert };
  }

  const routeRisk = state === "route-deviation" || state === "stationary";
  const identityRisk = code !== "valid" || voice !== "verified";

  if (routeRisk && identityRisk) {
    return { key: "alert", ...scenarios.alert };
  }

  if (routeRisk || identityRisk) {
    return { key: "verify", ...scenarios.verify };
  }

  return { key: "safe", ...scenarios.safe };
}

function describeRoute(state) {
  if (!tripState.active) return "Waiting for trip start";
  if (state === "route-deviation") return "Live route differs from the expected journey";
  if (state === "stationary") return "Traveler has remained stationary beyond the threshold";
  return "Position updates match active route progress";
}

function describeIdentity(code, voice, phone) {
  if (!tripState.active) return "Codes and voice will activate after trip start";
  if (phone === "offline") return "Phone unavailable, using last trusted state";
  if (code === "valid" && voice === "verified") return "Safety code and voice sample accepted";
  if (tripState.activePrompt && tripState.failedCodeAttempts > 0) {
    return `Awaiting correct code. Failed attempts: ${tripState.failedCodeAttempts}/3`;
  }
  if (code === "missed" && voice === "unavailable") return "Awaiting both code and voice sample";
  if (code !== "valid" && voice !== "verified") return "Both safety checks are unresolved";
  if (code !== "valid") return "Safety code is unresolved";
  return "Voice sample still needed";
}

function buildTimeline(state, code, voice, phone, decisionKey) {
  const steps = [
    `${travelerName.value || "Traveler"} is preparing or completing a monitored journey to ${destination.value || "the destination"}.`,
    `Emergency outreach is configured for ${emergencyContacts.value || "saved emergency contacts"} with a ${checkinInterval.value}-minute verification interval.`,
  ];

  if (tripState.active) {
    steps.push("Live GPS, code entry, and voice recording are available from the frontend during the active trip.");
  } else {
    steps.push("Trip has not started yet. Set the codes and start the trip to activate live protection.");
    return steps;
  }

  if (state === "route-deviation") {
    steps.push("Route deviation is flagged, increasing verification urgency.");
  }

  if (state === "stationary") {
    steps.push("Stationary behavior crossed the configured threshold, so the system requests a fresh check-in.");
  }

  if (phone === "offline") {
    steps.push("Phone state is offline, so HerVoyage relies on the last trusted location and escalates.");
    return steps;
  }

  steps.push(`Code status: ${humanize(code)}. Voice status: ${humanize(voice)}.`);
  if (tripState.activePrompt) {
    steps.push(`Verification prompt is open. Failed code attempts so far: ${tripState.failedCodeAttempts}/3.`);
  }

  if (decisionKey === "alert") {
    steps.push("Risk remains unresolved, so the frontend is now in emergency escalation mode.");
    steps.push(`Prepared alert route: ${twilioFrom.value || "Twilio number"} -> ${twilioTo.value || "emergency number"}.`);
  } else if (decisionKey === "verify") {
    steps.push("The user can still resolve the trip from this screen by entering the code and recording voice.");
  } else {
    steps.push("Latest verification is healthy, so background monitoring continues.");
  }

  return steps;
}

function renderTripMeta() {
  travelerOutput.textContent = travelerName.value || "Traveler";
  destinationOutput.textContent = destination.value || "Destination not set";
}

function renderCommands(decisionKey) {
  const modeCopy = {
    idle: "Tracking has not started yet. Start live tracking or run the demo route.",
    live: "Browser geolocation is active and the map marker follows your movement.",
    simulated: "Demo route is active and the marker is moving through the mock journey.",
  };

  const commands = [
    {
      title: "Trip state",
      body: tripState.active ? "Trip is active. Check-ins, stop code, and live monitoring are enabled." : "Trip is inactive. Set both codes and start the trip.",
    },
    {
      title: "Map behavior",
      body: modeCopy[mapState.currentMode] || modeCopy.idle,
    },
    {
      title: "Route source",
      body: tripState.destinationCoords
        ? `GraphHopper route loaded for ${destination.value || "destination"} at ${tripState.destinationCoords.latitude.toFixed(4)}, ${tripState.destinationCoords.longitude.toFixed(4)}.`
        : "Route not loaded yet. Start trip to fetch destination coordinates and route.",
    },
    {
      title: "Emergency routing",
      body: decisionKey === "alert"
        ? `Emergency escalation is active for ${emergencyContacts.value || "saved emergency contacts"}.`
        : `Emergency contacts remain on standby: ${emergencyContacts.value || "none entered"}.`,
    },
  ];

  commandList.innerHTML = commands
    .map((item) => `<div class="command-item"><strong>${item.title}</strong><p>${item.body}</p></div>`)
    .join("");
}

function renderAnalysisConsole(viewKey) {
  const view = analysisViews[viewKey] || analysisViews.dependencies;

  analysisTabs.forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.analysisView === viewKey);
  });

  if (!analysisStageTitle) {
    return;
  }

  analysisStageBadge.textContent = view.badge;
  analysisStageTitle.textContent = view.title;
  analysisStageCopy.textContent = view.copy;
  analysisStagePurpose.textContent = view.purpose;
  analysisCommand.textContent = view.command;
  analysisOutputList.innerHTML = view.outputs.map((item) => `<li>${item}</li>`).join("");
  analysisCheckList.innerHTML = view.checks.map((item) => `<li>${item}</li>`).join("");
  analysisCopyStatus.textContent = "Commands here run locally in PowerShell from the HerVoyage folder.";
  analysisCopyButton.dataset.command = view.command;
}

function renderAnalysisQuestions() {
  if (!analysisQuestionGrid) {
    return;
  }

  analysisQuestionGrid.innerHTML = analysisQuestions
    .map(
      (item) => `
        <article class="analysis-question-card">
          <strong>${item.title}</strong>
          <p>${item.detail}</p>
        </article>
      `
    )
    .join("");
}

function renderAnalysisExports() {
  if (!analysisExportGrid) {
    return;
  }

  analysisExportGrid.innerHTML = analysisExports
    .map(
      (item) => `
        <article class="analysis-export-card">
          <strong>${item.name}</strong>
          <p>${item.detail}</p>
          <span>${item.format}</span>
        </article>
      `
    )
    .join("");
}

async function copyAnalysisCommand() {
  const command = analysisCopyButton?.dataset.command || "";
  if (!command) {
    return;
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(command);
      analysisCopyStatus.textContent = "Command copied. Paste it into PowerShell from the HerVoyage folder.";
      return;
    }
  } catch (error) {
    console.error("Clipboard write failed:", error);
  }

  window.prompt("Copy this command for PowerShell:", command);
  analysisCopyStatus.textContent = "Clipboard access was unavailable, so the command was opened for manual copy.";
}

function startRealTracking() {
  stopSimulation();

  if (!("geolocation" in navigator)) {
    mapMode.textContent = "Geolocation unavailable";
    accuracyOutput.textContent = "Browser does not support GPS";
    return;
  }

  if (mapState.watcherId !== null) {
    navigator.geolocation.clearWatch(mapState.watcherId);
  }

  mapState.currentMode = "live";
  mapState.points = [];
  mapMode.textContent = "Live GPS tracking";
  renderCommands(resolveScenario(journeyState.value, codeStatus.value, voiceStatus.value, phoneStatus.value).key);

  mapState.watcherId = navigator.geolocation.watchPosition(
    (position) => {
      applyPosition({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
      });
    },
    (error) => {
      mapMode.textContent = "GPS permission needed";
      accuracyOutput.textContent = error.message;
    },
    {
      enableHighAccuracy: true,
      maximumAge: 1000,
      timeout: 15000,
    }
  );
}

function startSimulation() {
  stopSimulation();

  if (mapState.watcherId !== null) {
    navigator.geolocation.clearWatch(mapState.watcherId);
    mapState.watcherId = null;
  }

  mapState.currentMode = "simulated";
  mapState.points = [];
  mapMode.textContent = "Demo route running";
  renderCommands(resolveScenario(journeyState.value, codeStatus.value, voiceStatus.value, phoneStatus.value).key);

  let index = 0;
  applyPosition(mapState.simulatedRoute[index]);

  mapState.simulationId = window.setInterval(() => {
    index += 1;
    if (index >= mapState.simulatedRoute.length) {
      stopSimulation();
      mapMode.textContent = "Demo route complete";
      return;
    }
    applyPosition(mapState.simulatedRoute[index]);
  }, 1200);
}

function stopSimulation() {
  if (mapState.simulationId !== null) {
    window.clearInterval(mapState.simulationId);
    mapState.simulationId = null;
  }
}

function applyPosition(point) {
  mapState.points.push(point);
  if (mapState.points.length > 30) {
    mapState.points.shift();
  }

  updateTrackingOutputs(point);
  updateMapVisuals();
  prepareAlertPreview();
}

function updateTrackingOutputs(point) {
  if (!point) {
    latitudeOutput.textContent = "--";
    longitudeOutput.textContent = "--";
    accuracyOutput.textContent = "Waiting for GPS";
    updatedOutput.textContent = "Not started";
    return;
  }

  latitudeOutput.textContent = point.latitude.toFixed(5);
  longitudeOutput.textContent = point.longitude.toFixed(5);
  accuracyOutput.textContent = `${Math.round(point.accuracy)} m radius`;
  updatedOutput.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function updateMapVisuals() {
  const points = mapState.points.length > 0 ? mapState.points : [{ latitude: 22.5726, longitude: 88.3639 }];
  const routePoints = mapState.plannedRoute.length > 0 ? mapState.plannedRoute : [];
  const allPoints = [...points, ...routePoints];
  const lats = allPoints.map((point) => point.latitude);
  const lngs = allPoints.map((point) => point.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const padLat = Math.max((maxLat - minLat) * 0.35, 0.003);
  const padLng = Math.max((maxLng - minLng) * 0.35, 0.003);
  const bounds = {
    minLat: minLat - padLat,
    maxLat: maxLat + padLat,
    minLng: minLng - padLng,
    maxLng: maxLng + padLng,
  };

  const mappedPoints = points.map((point) => mapToSvg(point, bounds));
  userTrail.setAttribute("points", mappedPoints.map((point) => `${point.x},${point.y}`).join(" "));

  const currentPoint = mappedPoints[mappedPoints.length - 1];
  userMarker.setAttribute("transform", `translate(${currentPoint.x} ${currentPoint.y})`);

  const destinationPoint = tripState.destinationCoords || {
    latitude: bounds.maxLat - (bounds.maxLat - bounds.minLat) * 0.12,
    longitude: bounds.maxLng - (bounds.maxLng - bounds.minLng) * 0.1,
  };
  const mappedDestination = mapToSvg(destinationPoint, bounds);
  destinationDot.setAttribute("cx", mappedDestination.x);
  destinationDot.setAttribute("cy", mappedDestination.y);

  const plannedPath = document.getElementById("planned-path");
  const mappedRoute = routePoints.map((point) => mapToSvg(point, bounds));
  if (mappedRoute.length > 1) {
    plannedPath.setAttribute("points", mappedRoute.map((point) => `${point.x},${point.y}`).join(" "));
  }
}

function mapToSvg(point, bounds) {
  const x = 8 + ((point.longitude - bounds.minLng) / (bounds.maxLng - bounds.minLng || 1)) * 84;
  const y = 92 - ((point.latitude - bounds.minLat) / (bounds.maxLat - bounds.minLat || 1)) * 84;
  return {
    x: clamp(x, 8, 92).toFixed(2),
    y: clamp(y, 8, 92).toFixed(2),
  };
}

function formatRemaining(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function humanize(value) {
  return value.replace("-", " ");
}

function prepareAlertPreview() {
  const latestLat = latitudeOutput.textContent;
  const latestLng = longitudeOutput.textContent;
  const hasCoordinates = latestLat !== "--" && latestLng !== "--";
  const locationLine = hasCoordinates
    ? `Last known location: ${latestLat}, ${latestLng}`
    : "Last known location: Location not available";

  const message = `DANGER! Verification failed. Immediate action required. ${locationLine}`;
  alertPreview.textContent = `Prepared alert from ${twilioFrom.value || "Twilio number"} to ${twilioTo.value || "emergency number"}: ${message}`;
  return message;
}

function triggerSafetyPrompt() {
  alarmAudio.currentTime = 0;
  alarmAudio.play().catch(() => {});

  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("HerVoyage check-in due", {
      body: "Enter your safety code and record your voice sample now.",
    });
  }

  sendRealAlert();
}

async function enrollRecordedVoice() {
  if (tripState.enrollmentBlobs.length === 0) {
    enrollStatus.textContent = "Record at least one voice sample first, then enroll it.";
    return;
  }

  enrollStatus.textContent = `Uploading ${tripState.enrollmentBlobs.length} enrollment sample(s)...`;

  try {
    const form = new FormData();
    tripState.enrollmentBlobs.forEach((blob, index) => {
      form.append("voice", blob, `enroll_${index + 1}.webm`);
    });
    const response = await fetch("http://127.0.0.1:5000/enroll-voice", {
      method: "POST",
      body: form,
    });
    const data = await response.json();
    if (!response.ok || !data.ok) {
      enrollStatus.textContent = `Voice enrollment failed: ${data.error || "Unknown error"}`;
      return;
    }

    tripState.voiceEnrolled = true;
    enrollStatus.textContent = data.message || "Voice enrolled successfully for this device.";
  } catch (error) {
    enrollStatus.textContent = "Voice enrollment backend unavailable.";
  }
}

async function verifyRecordedVoice() {
  if (!tripState.voiceBlob) {
    voiceStatusText.textContent = "Record a voice sample first.";
    return;
  }

  if (!tripState.voiceEnrolled) {
    voiceStatusText.textContent = "Enroll your voice before trip start first.";
    return;
  }

  voiceStatusText.textContent = "Verifying voice sample with backend model...";

  try {
    const form = new FormData();
    form.append("voice", tripState.voiceBlob, "verify.webm");
    const response = await fetch("http://127.0.0.1:5000/verify-voice", {
      method: "POST",
      body: form,
    });
    const data = await response.json();
    if (!response.ok || !data.ok) {
      voiceStatus.value = "failed";
      voiceStatusText.textContent = `Voice verification failed: ${data.error || "Unknown error"}`;
      renderDecision();
      return;
    }

    tripState.voiceReady = Boolean(data.verified);
    voiceStatus.value = data.verified ? "verified" : "failed";
    voiceStatusText.textContent = data.verified
      ? `Voice verified. Similarity: ${Number(data.similarity).toFixed(3)}`
      : `Voice mismatch. Similarity: ${Number(data.similarity).toFixed(3)}`;
    renderDecision();
  } catch (error) {
    voiceStatus.value = "failed";
    voiceStatusText.textContent = "Voice verification backend unavailable.";
    renderDecision();
  }
}

function requestNotificationPermission() {
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission().catch(() => {});
  }
}

async function loadRouteForDestination() {
  try {
    const destinationCoords = await geocodeDestination(destination.value.trim());
    if (!destinationCoords) {
      tripStatusNote.textContent = "Destination could not be geocoded. Tracking still works, but route guidance is unavailable.";
      return;
    }

    tripState.destinationCoords = destinationCoords;

    const currentPoint = mapState.points[mapState.points.length - 1];
    if (!currentPoint) {
      updateMapVisuals();
      renderCommands(resolveScenario(journeyState.value, codeStatus.value, voiceStatus.value, phoneStatus.value).key);
      return;
    }

    const route = await fetchGraphhopperRoute(currentPoint, destinationCoords);
    if (route.length > 1) {
      mapState.plannedRoute = route;
      updateMapVisuals();
    }

    renderCommands(resolveScenario(journeyState.value, codeStatus.value, voiceStatus.value, phoneStatus.value).key);
  } catch (error) {
    tripStatusNote.textContent = "GraphHopper route lookup failed. Live tracking still continues.";
  }
}

async function geocodeDestination(query) {
  if (!query) {
    return null;
  }

  const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}`);
  const results = await response.json();
  const match = results[0];
  if (!match) {
    return null;
  }

  return {
    latitude: Number(match.lat),
    longitude: Number(match.lon),
  };
}

async function fetchGraphhopperRoute(start, end) {
  const url = `https://graphhopper.com/api/1/route?point=${start.latitude},${start.longitude}&point=${end.latitude},${end.longitude}&vehicle=car&points_encoded=false&key=${GRAPHHOPPER_API_KEY}`;
  const response = await fetch(url);
  const data = await response.json();
  const coordinates = data.paths?.[0]?.points?.coordinates || [];
  return coordinates.map((pair) => ({
    latitude: pair[1],
    longitude: pair[0],
  }));
}

async function sendRealAlert() {
  const message = prepareAlertPreview();
  backendStatus.textContent = "Sending alert through backend...";

  try {
    const response = await fetch("http://127.0.0.1:5000/send-alert", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message,
        from_number: twilioFrom.value.trim(),
        to_number: twilioTo.value.trim(),
      }),
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
      backendStatus.textContent = `Alert failed: ${data.error || "Unknown error"}`;
      return;
    }

    backendStatus.textContent = `Alert sent successfully. SID: ${data.sid}`;
  } catch (error) {
    backendStatus.textContent = "Backend unavailable. Start backend/app.py locally first.";
  }
}

function openVerificationModal() {
  modal.classList.remove("hidden");
  modalCopy.textContent = "Enter your code within 10 seconds and complete voice verification.";
  updateModalTimer();
  clearPromptTimer();
  tripState.promptTimer = window.setInterval(updateModalTimer, 1000);
}

function closeVerificationModal() {
  modal.classList.add("hidden");
  clearPromptTimer();
}

function clearPromptTimer() {
  if (tripState.promptTimer) {
    window.clearInterval(tripState.promptTimer);
    tripState.promptTimer = null;
  }
}

function updateModalTimer() {
  if (!tripState.activePrompt || !tripState.promptDeadline) {
    modalTimer.textContent = "Verification inactive";
    return;
  }

  const remainingMs = tripState.promptDeadline - Date.now();
  if (remainingMs <= 0) {
    modalTimer.textContent = "0 seconds remaining";
    tripState.activePrompt = false;
    closeVerificationModal();
    checkResult.textContent = "No code entered within 10 seconds. Alarm triggered and SMS backend called.";
    codeStatus.value = "missed";
    triggerSafetyPrompt();
    renderDecision();
    return;
  }

  modalTimer.textContent = `${Math.ceil(remainingMs / 1000)} seconds remaining`;
}
