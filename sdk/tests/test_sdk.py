import pytest
from unittest.mock import MagicMock, patch
from lucida.client import LucidaAnthropic

@patch("requests.post")
def test_sdk_intercepts_message_create(mock_post):
    mock_client = LucidaAnthropic(api_key="test-key", app_name="test-app", lucida_api_url="http://test-server")
    
    # Mock the parent Anthropic messages.create call
    mock_response = MagicMock()
    mock_response.model = "claude-3-5-sonnet-20241022"
    mock_response.usage.input_tokens = 10
    mock_response.usage.output_tokens = 20
    mock_response.content = [MagicMock(text="Hello world")]
    
    with patch.object(mock_client.messages, "_post", return_value=mock_response):
        response = mock_client.messages.create(
            model="claude-3-5-sonnet-20241022",
            max_tokens=100,
            messages=[{"role": "user", "content": "Hi"}]
        )
    
    assert response.content[0].text == "Hello world"
    # Verify that requests.post was called or thread launched
    assert mock_post.called or mock_client._thread_launched
