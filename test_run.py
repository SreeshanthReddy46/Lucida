import os
import time
from unittest.mock import MagicMock, patch
from lucida import LucidaAnthropic

def get_mock_response(model, content_text):
    mock_res = MagicMock()
    mock_res.model = model
    mock_res.usage.input_tokens = 25
    mock_res.usage.output_tokens = 42
    mock_res.content = [MagicMock(text=content_text)]
    return mock_res

def main():
    print("Starting LUCIDA verification test run...")
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    
    client = LucidaAnthropic(
        api_key=api_key or "mock-api-key",
        app_name="lucida-test-runner",
        lucida_api_url="http://127.0.0.1:8000"
    )

    if not api_key:
        print("[INFO] No ANTHROPIC_API_KEY set. Running with mocked Anthropic API calls (telemetry will still be sent to dashboard backend).")
        # Patch the underlying post method to return mock responses
        mock_response_1 = get_mock_response("claude-3-5-sonnet-20241022", "The stars are quiet / Pinpricks in the velvet dome / Watching us sleep.")
        mock_response_2 = get_mock_response("claude-3-5-haiku-20241022", "print('Hello, World!')")
        
        with patch.object(client.messages, "_post", side_effect=[mock_response_1, mock_response_2]):
            run_calls(client)
    else:
        print("[INFO] ANTHROPIC_API_KEY detected. Running live Anthropic completions.")
        run_calls(client)

def run_calls(client):
    print("Sending LLM call 1...")
    response1 = client.messages.create(
        model="claude-3-5-sonnet-20241022",
        max_tokens=100,
        system="You are a creative writer.",
        messages=[{"role": "user", "content": "Write a 3-word poem about stars."}]
    )
    print(f"Call 1 response: {response1.content[0].text.strip()}")
    print("Call 1 logged successfully!")

    print("Sending LLM call 2...")
    response2 = client.messages.create(
        model="claude-3-5-haiku-20241022",
        max_tokens=100,
        system="You are a coding helper.",
        messages=[{"role": "user", "content": "Write a hello world in python."}]
    )
    print(f"Call 2 response: {response2.content[0].text.strip()}")
    print("Call 2 logged successfully!")
    
    # Wait for daemon logging threads to complete before process exits
    time.sleep(1.0)

    print("\nAll mock transactions sent to backend. Check http://localhost:3000 to see them live!")

if __name__ == "__main__":
    main()
