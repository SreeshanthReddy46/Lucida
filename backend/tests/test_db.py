import os
import sqlite3
import pytest
from app.db import init_db, get_db_connection

def test_db_initialization(tmp_path):
    db_file = str(tmp_path / "test.db")
    init_db(db_file)
    
    conn = get_db_connection(db_file)
    cursor = conn.cursor()
    
    # Verify tables exist
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
    tables = {row[0] for row in cursor.fetchall()}
    assert "calls" in tables
    assert "scores" in tables
    assert "feedback" in tables
    
    # Verify WAL journal mode
    cursor.execute("PRAGMA journal_mode;")
    mode = cursor.fetchone()[0]
    assert mode.lower() == "wal"
    
    conn.close()
