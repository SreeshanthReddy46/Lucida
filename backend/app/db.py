import sqlite3
import os

def get_db_connection(db_path: str = "lucida.db"):
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn

def init_db(db_path: str = "lucida.db"):
    conn = get_db_connection(db_path)
    cursor = conn.cursor()
    
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS calls (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        app_name TEXT NOT NULL,
        model TEXT NOT NULL,
        prompt TEXT NOT NULL,
        response TEXT NOT NULL,
        input_tokens INTEGER NOT NULL,
        output_tokens INTEGER NOT NULL,
        cost_usd REAL NOT NULL,
        latency_ms INTEGER NOT NULL,
        metadata TEXT
    );
    """)
    
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_calls_timestamp ON calls(timestamp);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_calls_app_name ON calls(app_name);")
    
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS scores (
        id TEXT PRIMARY KEY,
        call_id TEXT UNIQUE NOT NULL,
        relevance INTEGER NOT NULL,
        faithfulness INTEGER NOT NULL,
        completeness INTEGER NOT NULL,
        hallucination_flag INTEGER NOT NULL,
        judge_reasoning TEXT NOT NULL,
        FOREIGN KEY (call_id) REFERENCES calls(id) ON DELETE CASCADE
    );
    """)
    
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS feedback (
        call_id TEXT PRIMARY KEY,
        human_score INTEGER NOT NULL,
        note TEXT,
        FOREIGN KEY (call_id) REFERENCES calls(id) ON DELETE CASCADE
    );
    """)
    
    conn.commit()
    conn.close()
