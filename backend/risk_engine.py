import json
import math
from datetime import datetime
from .models import get_db

# Default weights for each signal
SIGNAL_WEIGHTS = {
    "keystroke_cadence": 15,
    "tap_rhythm": 10,
    "nav_speed": 15,
    "device_fingerprint": 20,
    "geo_delta": 25,
    "tx_velocity": 20,
    "form_fill_speed": 15,
    "privileged_access": 15
}

# Default population baseline for new users
DEFAULT_BASELINE = {
    "keystroke_cadence": {"mean": 150.0, "std": 30.0}, # ms between keys
    "tap_rhythm": {"mean": 200.0, "std": 40.0},        # ms between taps
    "nav_speed": {"mean": 3000.0, "std": 1000.0},      # ms between pages
    "form_fill_speed": {"mean": 8000.0, "std": 2000.0},# ms to fill form
    "tx_velocity": {"mean": 500.0, "std": 150.0},      # transaction amount
    "devices": [],                                      # list of known device hashes
    "ips": []                                          # list of known IPs
}

def get_user_baseline(user_id: str) -> dict:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT signal_baselines FROM user_baselines WHERE user_id = ?", (user_id,))
    row = cursor.fetchone()
    conn.close()
    
    if row:
        return json.loads(row["signal_baselines"])
    return DEFAULT_BASELINE.copy()

def save_user_baseline(user_id: str, baseline: dict):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO user_baselines (user_id, signal_baselines, session_count, last_updated)
        VALUES (?, ?, 1, ?)
        ON CONFLICT(user_id) DO UPDATE SET
            signal_baselines = excluded.signal_baselines,
            session_count = session_count + 1,
            last_updated = excluded.last_updated
    """, (user_id, json.dumps(baseline), datetime.utcnow().isoformat()))
    conn.commit()
    conn.close()

def calculate_z_score_severity(value: float, mean: float, std: float) -> float:
    if std <= 0:
        return 0.0
    z = abs(value - mean) / std
    # Map Z-score to 0-1 severity. Z <= 1.5 -> 0, Z >= 3.0 -> 1.0, linear in between
    if z <= 1.5:
        return 0.0
    elif z >= 3.0:
        return 1.0
    else:
        return (z - 1.5) / 1.5

def evaluate_signals(user_id: str, event_type: str, payload: dict, current_session: dict) -> dict:
    """
    Evaluates an event payload against user baseline and returns the trust score and breakdown.
    """
    baseline = get_user_baseline(user_id)
    
    # Store dynamic signal metrics inside current session logic
    # Initialize all signals to baseline
    signal_results = {}
    
    # 1. Device Fingerprint
    dev_hash = payload.get("device_hash") or current_session.get("device_hash")
    if dev_hash:
        known_devices = baseline.get("devices", [])
        if not known_devices:
            # First device, learn it
            baseline["devices"] = [dev_hash]
            save_user_baseline(user_id, baseline)
            signal_results["device_fingerprint"] = {"severity": 0.0, "value": "New User baseline established", "baseline": "None"}
        elif dev_hash not in known_devices:
            signal_results["device_fingerprint"] = {"severity": 1.0, "value": f"Unknown Device ({dev_hash[:8]})", "baseline": f"Known: {[d[:8] for d in known_devices]}"}
        else:
            signal_results["device_fingerprint"] = {"severity": 0.0, "value": "Recognized Device", "baseline": "Recognized"}
    else:
        signal_results["device_fingerprint"] = {"severity": 0.0, "value": "Not provided", "baseline": "N/A"}

    # 2. Geolocation / IP change
    ip = payload.get("ip") or current_session.get("ip")
    if ip:
        known_ips = baseline.get("ips", [])
        if not known_ips:
            baseline["ips"] = [ip]
            save_user_baseline(user_id, baseline)
            signal_results["geo_delta"] = {"severity": 0.0, "value": "IP baseline established", "baseline": "None"}
        elif ip not in known_ips:
            # Simulating location change severity
            # If payload states a simulator flag for geo change
            is_simulated_geo = payload.get("simulate_geo_swap", False)
            severity = 1.0 if is_simulated_geo else 0.5
            signal_results["geo_delta"] = {"severity": severity, "value": f"Unrecognized IP: {ip}", "baseline": f"Known: {known_ips}"}
        else:
            signal_results["geo_delta"] = {"severity": 0.0, "value": "Recognized IP", "baseline": "Recognized"}
    else:
        signal_results["geo_delta"] = {"severity": 0.0, "value": "Not provided", "baseline": "N/A"}

    # 3. Keystroke Cadence
    if event_type == "keystroke" and "speed" in payload:
        val = float(payload["speed"])
        b = baseline.get("keystroke_cadence", DEFAULT_BASELINE["keystroke_cadence"])
        sev = calculate_z_score_severity(val, b["mean"], b["std"])
        signal_results["keystroke_cadence"] = {"severity": sev, "value": f"{val:.1f} ms", "baseline": f"{b['mean']:.1f} ms"}
    else:
        signal_results["keystroke_cadence"] = {"severity": 0.0, "value": "Normal typing", "baseline": "N/A"}

    # 4. Touch/Tap Rhythm
    if event_type == "tap" and "speed" in payload:
        val = float(payload["speed"])
        b = baseline.get("tap_rhythm", DEFAULT_BASELINE["tap_rhythm"])
        sev = calculate_z_score_severity(val, b["mean"], b["std"])
        signal_results["tap_rhythm"] = {"severity": sev, "value": f"{val:.1f} ms", "baseline": f"{b['mean']:.1f} ms"}
    else:
        signal_results["tap_rhythm"] = {"severity": 0.0, "value": "Normal touch", "baseline": "N/A"}

    # 5. Navigation Speed
    if event_type == "navigation" and "speed" in payload:
        val = float(payload["speed"])
        b = baseline.get("nav_speed", DEFAULT_BASELINE["nav_speed"])
        # Bot-like fast speed: if navigation is less than 800ms
        if val < 800:
            sev = 1.0
        else:
            sev = calculate_z_score_severity(val, b["mean"], b["std"])
        signal_results["nav_speed"] = {"severity": sev, "value": f"{val} ms", "baseline": f"{b['mean']} ms"}
    else:
        signal_results["nav_speed"] = {"severity": 0.0, "value": "Normal nav", "baseline": "N/A"}

    # 6. Form fill speed
    if event_type == "form_submit" and "speed" in payload:
        val = float(payload["speed"])
        b = baseline.get("form_fill_speed", DEFAULT_BASELINE["form_fill_speed"])
        if val < 3000: # Filled complete form under 3 seconds
            sev = 1.0
        else:
            sev = calculate_z_score_severity(val, b["mean"], b["std"])
        signal_results["form_fill_speed"] = {"severity": sev, "value": f"{val/1000:.1f}s", "baseline": f"{b['mean']/1000:.1f}s"}
    else:
        signal_results["form_fill_speed"] = {"severity": 0.0, "value": "Normal form entry", "baseline": "N/A"}

    # 7. Transaction Velocity
    if event_type == "transaction" and "amount" in payload:
        val = float(payload["amount"])
        b = baseline.get("tx_velocity", DEFAULT_BASELINE["tx_velocity"])
        sev = calculate_z_score_severity(val, b["mean"], b["std"])
        signal_results["tx_velocity"] = {"severity": sev, "value": f"${val:.2f}", "baseline": f"avg: ${b['mean']:.2f}"}
    else:
        signal_results["tx_velocity"] = {"severity": 0.0, "value": "No transaction", "baseline": "N/A"}

    # 8. Privileged Access Time
    # If the access time is outside standard working hours (e.g. 10 PM to 6 AM)
    current_hour = datetime.now().hour
    is_off_hours = payload.get("simulate_off_hours", False) or (current_hour >= 22 or current_hour < 6)
    if is_off_hours:
        signal_results["privileged_access"] = {"severity": 1.0, "value": f"Off-hours ({current_hour}:00)", "baseline": "9:00 - 18:00"}
    else:
        signal_results["privileged_access"] = {"severity": 0.0, "value": f"Working hours ({current_hour}:00)", "baseline": "9:00 - 18:00"}

    # Calculate final trust score
    total_deduction = 0.0
    for sig, res in signal_results.items():
        weight = SIGNAL_WEIGHTS.get(sig, 0)
        total_deduction += weight * res["severity"]

    trust_score = max(0, min(100, int(100 - total_deduction)))
    
    # Determine Adaptive Response
    if trust_score >= 80:
        action = "ALLOW"
        reason = "Session trust score is high."
    elif trust_score >= 50:
        action = "STEP_UP"
        reason = "Moderate risk. Verification required (OTP / Biometric)."
    elif trust_score >= 25:
        action = "SOFT_BLOCK"
        reason = "High risk activity detected. Transactions restricted."
    else:
        action = "HARD_BLOCK"
        reason = "Critical security alert. Session terminated immediately."

    return {
        "score": trust_score,
        "action": action,
        "reason": reason,
        "signals": signal_results
    }
