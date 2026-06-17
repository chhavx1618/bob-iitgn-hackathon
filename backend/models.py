import sqlite3
import json
import os
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(__file__), "db.sqlite")

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    cursor = conn.cursor()
    
    # Create tables
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS sessions (
        session_id TEXT PRIMARY KEY,
        user_id TEXT,
        device_hash TEXT,
        ip TEXT,
        started_at TEXT,
        ended_at TEXT,
        final_score INTEGER,
        action_taken TEXT,
        flagged BOOLEAN
    )
    """)
    
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS events (
        event_id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT,
        event_type TEXT,
        payload TEXT,
        score_at_event INTEGER,
        timestamp TEXT,
        FOREIGN KEY (session_id) REFERENCES sessions(session_id)
    )
    """)
    
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS user_baselines (
        user_id TEXT PRIMARY KEY,
        signal_baselines TEXT,
        session_count INTEGER,
        last_updated TEXT
    )
    """)
    
    conn.commit()
    conn.close()

if __name__ == "__main__":
    init_db()
