import json
import asyncio
from fastapi import APIRouter, BackgroundTasks, HTTPException, Query
from sse_starlette.sse import EventSourceResponse
from typing import List, Optional
from app.models import LogPayload, FeedbackPayload
from app.db import get_db_connection
from app.judge import run_judge_job

router = APIRouter()
DB_PATH = "lucida.db"

# Real-time event listeners queue
listeners: List[asyncio.Queue] = []

async def sse_event_generator():
    queue = asyncio.Queue()
    listeners.append(queue)
    try:
        while True:
            event = await queue.get()
            yield event
    except asyncio.CancelledError:
        listeners.remove(queue)

@router.get("/api/v1/stream")
async def stream_logs():
    return EventSourceResponse(sse_event_generator())

@router.post("/api/v1/logs", status_code=202)
def ingest_log(payload: LogPayload, background_tasks: BackgroundTasks):
    conn = get_db_connection(DB_PATH)
    cursor = conn.cursor()
    try:
        cursor.execute("""
        INSERT INTO calls (id, timestamp, app_name, model, prompt, response, input_tokens, output_tokens, cost_usd, latency_ms, metadata)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            payload.id, payload.timestamp, payload.app_name, payload.model,
            payload.prompt, payload.response, payload.input_tokens,
            payload.output_tokens, payload.cost_usd, payload.latency_ms,
            payload.metadata
        ))
        conn.commit()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        conn.close()

    # Broadcast "call_created" event to SSE listeners
    event = {
        "event": "call_created",
        "data": json.dumps({
            "id": payload.id,
            "timestamp": payload.timestamp,
            "app_name": payload.app_name,
            "model": payload.model,
            "latency_ms": payload.latency_ms,
            "cost_usd": payload.cost_usd,
            "prompt": payload.prompt,
            "response": payload.response,
            "input_tokens": payload.input_tokens,
            "output_tokens": payload.output_tokens,
            "metadata": payload.metadata
        })
    }
    for queue in listeners:
        queue.put_nowait(event)

    background_tasks.add_task(run_judge_job, payload.id, DB_PATH)
    return {"status": "queued"}

@router.get("/api/v1/metrics")
def get_metrics(app_name: Optional[str] = None):
    conn = get_db_connection(DB_PATH)
    cursor = conn.cursor()
    
    where_clause = ""
    params = []
    if app_name:
        where_clause = "WHERE app_name = ?"
        params.append(app_name)
        
    try:
        # Total calls
        cursor.execute(f"SELECT COUNT(*) FROM calls {where_clause}", params)
        total_calls = cursor.fetchone()[0] or 0
        
        # Total cost
        cursor.execute(f"SELECT SUM(cost_usd) FROM calls {where_clause}", params)
        total_cost = cursor.fetchone()[0] or 0.0
        
        # Average latency
        cursor.execute(f"SELECT AVG(latency_ms) FROM calls {where_clause}", params)
        avg_latency = cursor.fetchone()[0] or 0.0
        
        # P95 latency
        cursor.execute(f"SELECT latency_ms FROM calls {where_clause} ORDER BY latency_ms ASC", params)
        latencies = [row[0] for row in cursor.fetchall()]
        p95_latency = 0.0
        if latencies:
            idx = int(len(latencies) * 0.95)
            p95_latency = latencies[min(idx, len(latencies) - 1)]
            
        # Average scores
        score_where = ""
        score_params = []
        if app_name:
            score_where = "WHERE c.app_name = ?"
            score_params.append(app_name)
            
        cursor.execute(f"""
            SELECT 
                AVG(s.relevance) as avg_relevance,
                AVG(s.faithfulness) as avg_faithfulness,
                AVG(s.completeness) as avg_completeness,
                SUM(s.hallucination_flag) as total_hallucinations
            FROM scores s
            JOIN calls c ON s.call_id = c.id
            {score_where}
        """, score_params)
        
        score_row = cursor.fetchone()
        avg_relevance = score_row["avg_relevance"] or 0.0
        avg_faithfulness = score_row["avg_faithfulness"] or 0.0
        avg_completeness = score_row["avg_completeness"] or 0.0
        total_hallucinations = score_row["total_hallucinations"] or 0
        
        avg_score = (avg_relevance + avg_faithfulness + avg_completeness) / 3.0 if avg_relevance else 0.0
        
        return {
            "total_calls": total_calls,
            "total_cost_usd": total_cost,
            "avg_latency_ms": avg_latency,
            "p95_latency_ms": p95_latency,
            "avg_score": round(avg_score, 2),
            "avg_relevance": round(avg_relevance, 2),
            "avg_faithfulness": round(avg_faithfulness, 2),
            "avg_completeness": round(avg_completeness, 2),
            "total_hallucinations": total_hallucinations
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        conn.close()

@router.get("/api/v1/calls")
def get_calls(app_name: Optional[str] = None, limit: int = 50, offset: int = 0):
    conn = get_db_connection(DB_PATH)
    cursor = conn.cursor()
    
    where_clause = ""
    params = []
    if app_name:
        where_clause = "WHERE c.app_name = ?"
        params.append(app_name)
        
    params.extend([limit, offset])
    
    try:
        cursor.execute(f"""
        SELECT 
            c.id, c.timestamp, c.app_name, c.model, c.prompt, c.response,
            c.input_tokens, c.output_tokens, c.cost_usd, c.latency_ms, c.metadata,
            s.relevance, s.faithfulness, s.completeness, s.hallucination_flag, s.judge_reasoning,
            f.human_score, f.note as human_note
        FROM calls c
        LEFT JOIN scores s ON c.id = s.call_id
        LEFT JOIN feedback f ON c.id = f.call_id
        {where_clause}
        ORDER BY c.timestamp DESC
        LIMIT ? OFFSET ?
        """, params)
        
        rows = cursor.fetchall()
        calls = []
        for row in rows:
            calls.append({
                "id": row["id"],
                "timestamp": row["timestamp"],
                "app_name": row["app_name"],
                "model": row["model"],
                "prompt": row["prompt"],
                "response": row["response"],
                "input_tokens": row["input_tokens"],
                "output_tokens": row["output_tokens"],
                "cost_usd": row["cost_usd"],
                "latency_ms": row["latency_ms"],
                "metadata": row["metadata"],
                "scores": {
                    "relevance": row["relevance"],
                    "faithfulness": row["faithfulness"],
                    "completeness": row["completeness"],
                    "hallucination_flag": bool(row["hallucination_flag"]) if row["hallucination_flag"] is not None else None,
                    "reasoning": row["judge_reasoning"]
                } if row["relevance"] is not None else None,
                "feedback": {
                    "human_score": row["human_score"],
                    "note": row["human_note"]
                } if row["human_score"] is not None else None
            })
        return calls
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        conn.close()

@router.post("/api/v1/feedback")
def submit_feedback(payload: FeedbackPayload):
    conn = get_db_connection(DB_PATH)
    cursor = conn.cursor()
    try:
        cursor.execute("""
        INSERT OR REPLACE INTO feedback (call_id, human_score, note)
        VALUES (?, ?, ?)
        """, (payload.call_id, payload.human_score, payload.note))
        conn.commit()
        
        # Broadcast feedback update to SSE listeners
        event = {
            "event": "feedback_submitted",
            "data": json.dumps({
                "call_id": payload.call_id,
                "human_score": payload.human_score,
                "note": payload.note
            })
        }
        for queue in listeners:
            queue.put_nowait(event)
            
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        conn.close()
