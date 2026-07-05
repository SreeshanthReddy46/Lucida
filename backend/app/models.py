from pydantic import BaseModel
from typing import Optional

class LogPayload(BaseModel):
    id: str
    timestamp: str
    app_name: str
    model: str
    prompt: str
    response: str
    input_tokens: int
    output_tokens: int
    cost_usd: float
    latency_ms: int
    metadata: Optional[str] = "{}"

class FeedbackPayload(BaseModel):
    call_id: str
    human_score: int
    note: Optional[str] = None
