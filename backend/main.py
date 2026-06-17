import uuid
from datetime import datetime
import json
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional

from .models import init_db, get_db
from .ws_manager import manager
from .risk_engine import evaluate_signals, get_user_baseline, save_user_baseline
from .scenarios import run_sim_swap, run_onboarding_fraud, run_insider_misuse

app = FastAPI(title="Identity Trust Engine API", version="1.0.0")

# CORS Setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Startup
@app.on_event("startup")
def startup_event():
    init_db()

# Models
class SessionStartRequest(BaseModel):
    user_id: str
    device_hash: str
    ip: str

class EventRequest(BaseModel):
    session_id: str
    user_id: str
    event_type: str
    payload: dict

# Endpoints
@app.post("/api/session/start")
def start_session(req: SessionStartRequest):
    session_id = str(uuid.uuid4())
    conn = get_db()
    cursor = conn.cursor()
    
    # Store session
    cursor.execute("""
        INSERT INTO sessions (session_id, user_id, device_hash, ip, started_at, final_score, action_taken, flagged)
        VALUES (?, ?, ?, ?, ?, 100, 'ALLOW', 0)
    """, (session_id, req.user_id, req.device_hash, req.ip, datetime.utcnow().isoformat()))
    conn.commit()
    conn.close()
    
    # Make sure baseline learns this initial setup if new
    baseline = get_user_baseline(req.user_id)
    if req.device_hash not in baseline.get("devices", []):
        baseline.setdefault("devices", []).append(req.device_hash)
    if req.ip not in baseline.get("ips", []):
        baseline.setdefault("ips", []).append(req.ip)
    save_user_baseline(req.user_id, baseline)
    
    return {
        "session_id": session_id,
        "user_id": req.user_id,
        "device_hash": req.device_hash,
        "ip": req.ip,
        "score": 100,
        "action": "ALLOW"
    }

@app.post("/api/session/event")
async def ingest_event(req: EventRequest):
    conn = get_db()
    cursor = conn.cursor()
    
    # Fetch session
    cursor.execute("SELECT * FROM sessions WHERE session_id = ?", (req.session_id,))
    session_row = cursor.fetchone()
    if not session_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Session not found")
    
    session = dict(session_row)
    conn.close()
    
    # Evaluate signals
    eval_result = evaluate_signals(req.user_id, req.event_type, req.payload, session)
    score = eval_result["score"]
    action = eval_result["action"]
    reason = eval_result["reason"]
    signals = eval_result["signals"]
    
    # Persist Event & Session Score Update
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO events (session_id, event_type, payload, score_at_event, timestamp)
        VALUES (?, ?, ?, ?, ?)
    """, (req.session_id, req.event_type, json.dumps(req.payload), score, datetime.utcnow().isoformat()))
    
    cursor.execute("""
        UPDATE sessions
        SET final_score = ?, action_taken = ?, flagged = ?
        WHERE session_id = ?
    """, (score, action, score < 50, req.session_id))
    conn.commit()
    conn.close()
    
    # Push update over websocket
    ws_data = {
        "session_id": req.session_id,
        "event_type": req.event_type,
        "score": score,
        "action": action,
        "reason": reason,
        "signals": signals,
        "timestamp": datetime.utcnow().isoformat()
    }
    await manager.send_personal_message(ws_data, req.session_id)
    
    return ws_data

@app.get("/api/session/score")
def get_session_score(session_id: str):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM sessions WHERE session_id = ?", (session_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Session not found")
    
    session = dict(row)
    
    # Get last events
    cursor.execute("SELECT * FROM events WHERE session_id = ? ORDER BY timestamp DESC LIMIT 20", (session_id,))
    events = [dict(r) for r in cursor.fetchall()]
    conn.close()
    
    return {
        "session": session,
        "events": events
    }

@app.post("/api/session/end")
def end_session(session_id: str):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM sessions WHERE session_id = ?", (session_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Session not found")
        
    cursor.execute("""
        UPDATE sessions
        SET ended_at = ?
        WHERE session_id = ?
    """, (datetime.utcnow().isoformat(), session_id))
    conn.commit()
    conn.close()
    return {"status": "success", "message": f"Session {session_id} ended."}

@app.post("/api/simulate/{scenario}")
async def trigger_simulation(scenario: str, session_id: str, user_id: str, background_tasks: BackgroundTasks):
    if scenario == "sim_swap":
        background_tasks.add_task(run_sim_swap, session_id, user_id)
    elif scenario == "onboarding_fraud":
        background_tasks.add_task(run_onboarding_fraud, session_id, user_id)
    elif scenario == "insider":
        background_tasks.add_task(run_insider_misuse, session_id, user_id)
    else:
        raise HTTPException(status_code=400, detail="Unknown simulation scenario")
    
    return {"status": "started", "scenario": scenario, "session_id": session_id}

@app.get("/api/dashboard/summary")
def get_dashboard_summary():
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute("SELECT count(*) FROM sessions")
    total_sessions = cursor.fetchone()[0] or 0
    
    cursor.execute("SELECT count(*) FROM sessions WHERE action_taken IN ('SOFT_BLOCK', 'HARD_BLOCK')")
    blocked_sessions = cursor.fetchone()[0] or 0
    
    cursor.execute("SELECT count(*) FROM sessions WHERE action_taken = 'STEP_UP'")
    alerted_sessions = cursor.fetchone()[0] or 0
    
    cursor.execute("SELECT avg(final_score) FROM sessions")
    avg_score_res = cursor.fetchone()[0]
    avg_score = round(avg_score_res, 1) if avg_score_res is not None else 100.0
    
    # Get last 10 sessions
    cursor.execute("SELECT * FROM sessions ORDER BY started_at DESC LIMIT 10")
    recent_sessions = [dict(r) for r in cursor.fetchall()]
    
    conn.close()
    
    return {
        "total_sessions": total_sessions,
        "blocked_sessions": blocked_sessions,
        "alerted_sessions": alerted_sessions,
        "avg_score": avg_score,
        "recent_sessions": recent_sessions
    }

@app.websocket("/ws/session/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    await manager.connect(session_id, websocket)
    try:
        while True:
            # Keep alive and receive any client interaction if needed
            data = await websocket.receive_text()
            # Respond to client text if required
    except WebSocketDisconnect:
        manager.disconnect(session_id, websocket)
