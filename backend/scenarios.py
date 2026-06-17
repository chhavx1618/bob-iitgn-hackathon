import asyncio
from datetime import datetime
import json
from .risk_engine import evaluate_signals
from .ws_manager import manager
from .models import get_db

async def run_sim_swap(session_id: str, user_id: str):
    """
    Simulates: New device fingerprint + Geolocation/IP swap.
    Expected: Score drops from clean to low (~22), triggering STEP_UP or HARD_BLOCK.
    """
    # Event 1: Start with high trust session details, then suddenly ingest a new device
    events = [
        {
            "type": "device_connection",
            "payload": {
                "device_hash": "device_unknown_mac_9921",
                "ip": "185.220.101.5",  # Known VPN/foreign IP
                "simulate_geo_swap": True
            },
            "delay": 1.0
        },
        {
            "type": "keystroke",
            "payload": {
                "speed": 60.0  # Extremely fast, machine-like typing
            },
            "delay": 1.5
        },
        {
            "type": "transaction",
            "payload": {
                "amount": 9500.0  # Large transfer attempt
            },
            "delay": 1.0
        }
    ]
    
    await execute_scenario_events(session_id, user_id, events, "SIM Swap & New Device Attack")

async def run_onboarding_fraud(session_id: str, user_id: str):
    """
    Simulates: Automated bot form fill + hyper navigation.
    Expected: Score drops (~18), triggering SOFT_BLOCK.
    """
    events = [
        {
            "type": "navigation",
            "payload": {
                "speed": 250.0  # Navigation within 250ms
            },
            "delay": 1.0
        },
        {
            "type": "form_submit",
            "payload": {
                "speed": 850.0  # Completed standard form in 850ms
            },
            "delay": 1.5
        },
        {
            "type": "tap",
            "payload": {
                "speed": 50.0  # Touch rhythmic cadence is identical and rapid
            },
            "delay": 1.0
        }
    ]
    
    await execute_scenario_events(session_id, user_id, events, "Automated Onboarding / KYC Fraud")

async def run_insider_misuse(session_id: str, user_id: str):
    """
    Simulates: Privileged access outside normal hours + data collection.
    Expected: Score drops (~31), triggering ALERT / SOFT_BLOCK.
    """
    events = [
        {
            "type": "privileged_access",
            "payload": {
                "simulate_off_hours": True
            },
            "delay": 1.0
        },
        {
            "type": "navigation",
            "payload": {
                "speed": 950.0,
                "path": "/admin/audit-logs/export-all"
            },
            "delay": 1.5
        },
        {
            "type": "transaction",
            "payload": {
                "amount": 4900.0
            },
            "delay": 1.0
        }
    ]
    
    await execute_scenario_events(session_id, user_id, events, "Insider Misuse (Off-hours Access)")

async def execute_scenario_events(session_id: str, user_id: str, events: list, scenario_name: str):
    conn = get_db()
    cursor = conn.cursor()
    
    # Ensure session exists
    cursor.execute("SELECT * FROM sessions WHERE session_id = ?", (session_id,))
    session = cursor.fetchone()
    if not session:
        cursor.execute("""
            INSERT INTO sessions (session_id, user_id, device_hash, ip, started_at, flagged)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (session_id, user_id, "default_dev", "127.0.0.1", datetime.utcnow().isoformat(), False))
        conn.commit()
        session = {"session_id": session_id, "user_id": user_id, "device_hash": "default_dev", "ip": "127.0.0.1"}
    else:
        session = dict(session)
        
    conn.close()
    
    for event in events:
        await asyncio.sleep(event["delay"])
        
        # Calculate new risk metrics
        eval_result = evaluate_signals(user_id, event["type"], event["payload"], session)
        score = eval_result["score"]
        action = eval_result["action"]
        reason = eval_result["reason"]
        signals = eval_result["signals"]
        
        # Save event to db
        db_conn = get_db()
        db_cursor = db_conn.cursor()
        db_cursor.execute("""
            INSERT INTO events (session_id, event_type, payload, score_at_event, timestamp)
            VALUES (?, ?, ?, ?, ?)
        """, (session_id, event["type"], json.dumps(event["payload"]), score, datetime.utcnow().isoformat()))
        
        # Update session
        db_cursor.execute("""
            UPDATE sessions
            SET final_score = ?, action_taken = ?, flagged = ?
            WHERE session_id = ?
        """, (score, action, score < 50, session_id))
        db_conn.commit()
        db_conn.close()
        
        # Stream over WebSocket to any subscribed clients
        await manager.send_personal_message({
            "session_id": session_id,
            "event_type": event["type"],
            "score": score,
            "action": action,
            "reason": f"[{scenario_name}] {reason}",
            "signals": signals,
            "timestamp": datetime.utcnow().isoformat()
        }, session_id)
