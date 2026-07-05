import os
import json
import uuid
from anthropic import Anthropic
from app.db import get_db_connection

def evaluate_call(prompt: str, response: str, metadata: str, api_key: str = None) -> dict:
    api_key = api_key or os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        # If no key, fallback to a dummy safe evaluation to run offline
        return {
            "relevance": 5,
            "faithfulness": 5,
            "completeness": 5,
            "hallucination_flag": False,
            "reasoning": "Demo Mode: No ANTHROPIC_API_KEY set. Default scores populated."
        }
    
    client = Anthropic(api_key=api_key)
    
    judge_prompt = f"""
    You are an expert AI Observability Judge. Evaluate the following transaction:

    === USER PROMPT ===
    {prompt}

    === SYSTEM RESPONSE ===
    {response}

    === RETRIEVAL CONTEXT/METADATA ===
    {metadata}

    Score the transaction strictly on these dimensions:
    1. Relevance (1-5): Does the response directly address the user's question?
    2. Faithfulness (1-5): Are factual assertions supported by context/metadata? (5 = fully grounded, 1 = hallucinated/unsupported).
    3. Completeness (1-5): Does the response answer all components of the request?
    4. Hallucination Flag (bool): True if any explicit factual inaccuracies are detected.

    Respond ONLY with a valid JSON block containing these exact keys:
    {{
      "relevance": int,
      "faithfulness": int,
      "completeness": int,
      "hallucination_flag": bool,
      "reasoning": "Write a 1-sentence description detailing reasoning."
    }}
    """

    try:
        eval_res = client.messages.create(
            model="claude-3-5-haiku-20241022",
            max_tokens=400,
            temperature=0.0,
            system="You output only clean, valid JSON matching the schema precisely. No conversational text.",
            messages=[{"role": "user", "content": judge_prompt}]
        )
        result = json.loads(eval_res.content[0].text)
        return result
    except Exception as e:
        return {
            "relevance": 3,
            "faithfulness": 3,
            "completeness": 3,
            "hallucination_flag": False,
            "reasoning": f"Failed to run Claude evaluator: {str(e)}"
        }

def run_judge_job(call_id: str, db_path: str = "lucida.db"):
    conn = get_db_connection(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT prompt, response, metadata FROM calls WHERE id = ?", (call_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return
    
    prompt, response, metadata = row["prompt"], row["response"], row["metadata"]
    conn.close()

    scores = evaluate_call(prompt, response, metadata)

    conn = get_db_connection(db_path)
    cursor = conn.cursor()
    cursor.execute("""
    INSERT OR REPLACE INTO scores (id, call_id, relevance, faithfulness, completeness, hallucination_flag, judge_reasoning)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (
        str(uuid.uuid4()),
        call_id,
        scores["relevance"],
        scores["faithfulness"],
        scores["completeness"],
        1 if scores["hallucination_flag"] else 0,
        scores["reasoning"]
    ))
    conn.commit()
    conn.close()

    # After saving scores to DB, notify SSE:
    try:
        from app.routes import listeners
        event = {
            "event": "scores_evaluated",
            "data": json.dumps({
                "call_id": call_id,
                "relevance": scores["relevance"],
                "faithfulness": scores["faithfulness"],
                "completeness": scores["completeness"],
                "hallucination_flag": scores["hallucination_flag"],
                "reasoning": scores["reasoning"]
            })
        }
        for queue in listeners:
            queue.put_nowait(event)
    except Exception:
        pass
