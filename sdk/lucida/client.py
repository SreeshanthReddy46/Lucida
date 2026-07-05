import time
import uuid
import json
import requests
import asyncio
from threading import Thread
from anthropic import Anthropic, AsyncAnthropic
from lucida.pricing import calculate_cost

class LucidaAnthropic(Anthropic):
    def __init__(self, app_name: str, lucida_api_url: str = "http://localhost:8000", *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.app_name = app_name
        self.lucida_api_url = lucida_api_url
        self._thread_launched = False

    def _log_call(self, payload: dict):
        self._thread_launched = True
        def run():
            try:
                requests.post(f"{self.lucida_api_url}/api/v1/logs", json=payload, timeout=5)
            except Exception as e:
                print(f"[Lucida SDK Error] Failed to log call: {e}")
        Thread(target=run, daemon=True).start()

    @property
    def messages(self):
        parent_messages = super().messages
        original_create = parent_messages.create
        
        def wrapped_create(*args, **kwargs):
            start_time = time.perf_counter()
            response = original_create(*args, **kwargs)
            latency = int((time.perf_counter() - start_time) * 1000)
            
            # Extract prompt text
            prompt_text = ""
            if "system" in kwargs:
                prompt_text += f"[System]: {kwargs['system']}\n"
            for msg in kwargs.get("messages", []):
                prompt_text += f"[{msg.get('role', 'user')}]: {msg.get('content', '')}\n"

            # Extract response text
            response_text = ""
            if hasattr(response, "content") and response.content:
                response_text = response.content[0].text
            
            input_tokens = response.usage.input_tokens if hasattr(response, "usage") else 0
            output_tokens = response.usage.output_tokens if hasattr(response, "usage") else 0
            cost = calculate_cost(response.model, input_tokens, output_tokens)
            
            payload = {
                "id": str(uuid.uuid4()),
                "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                "app_name": self.app_name,
                "model": response.model,
                "prompt": prompt_text.strip(),
                "response": response_text,
                "input_tokens": input_tokens,
                "output_tokens": output_tokens,
                "cost_usd": cost,
                "latency_ms": latency,
                "metadata": json.dumps(kwargs.get("metadata", {}))
            }
            self._log_call(payload)
            response.lucida_call_id = payload["id"]
            response.lucida_cost_usd = cost
            return response
        
        parent_messages.create = wrapped_create
        return parent_messages


class LucidaAsyncAnthropic(AsyncAnthropic):
    def __init__(self, app_name: str, lucida_api_url: str = "http://localhost:8000", *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.app_name = app_name
        self.lucida_api_url = lucida_api_url

    def _log_call(self, payload: dict):
        async def run():
            try:
                loop = asyncio.get_running_loop()
                await loop.run_in_executor(None, lambda: requests.post(f"{self.lucida_api_url}/api/v1/logs", json=payload, timeout=5))
            except Exception as e:
                print(f"[Lucida SDK Error] Failed to log call async: {e}")
        asyncio.create_task(run())

    @property
    def messages(self):
        parent_messages = super().messages
        original_create = parent_messages.create
        
        async def wrapped_create(*args, **kwargs):
            start_time = time.perf_counter()
            response = await original_create(*args, **kwargs)
            latency = int((time.perf_counter() - start_time) * 1000)
            
            # Extract prompt text
            prompt_text = ""
            if "system" in kwargs:
                prompt_text += f"[System]: {kwargs['system']}\n"
            for msg in kwargs.get("messages", []):
                prompt_text += f"[{msg.get('role', 'user')}]: {msg.get('content', '')}\n"

            # Extract response text
            response_text = ""
            if hasattr(response, "content") and response.content:
                response_text = response.content[0].text
            
            input_tokens = response.usage.input_tokens if hasattr(response, "usage") else 0
            output_tokens = response.usage.output_tokens if hasattr(response, "usage") else 0
            cost = calculate_cost(response.model, input_tokens, output_tokens)
            
            payload = {
                "id": str(uuid.uuid4()),
                "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                "app_name": self.app_name,
                "model": response.model,
                "prompt": prompt_text.strip(),
                "response": response_text,
                "input_tokens": input_tokens,
                "output_tokens": output_tokens,
                "cost_usd": cost,
                "latency_ms": latency,
                "metadata": json.dumps(kwargs.get("metadata", {}))
            }
            self._log_call(payload)
            response.lucida_call_id = payload["id"]
            response.lucida_cost_usd = cost
            return response
        
        parent_messages.create = wrapped_create
        return parent_messages
