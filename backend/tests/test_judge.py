import pytest
from unittest.mock import MagicMock, patch
from app.judge import evaluate_call

@patch("app.judge.Anthropic")
def test_judge_evaluates_correctly(mock_anthropic):
    mock_client = MagicMock()
    mock_anthropic.return_value = mock_client
    
    # Mock the response from the judge LLM
    mock_response = MagicMock()
    mock_response.content = [MagicMock(text='{"relevance": 5, "faithfulness": 4, "completeness": 5, "hallucination_flag": false, "reasoning": "Excellent quality."}')]
    mock_client.messages.create.return_value = mock_response

    scores = evaluate_call(
        "Say hi", 
        "Hello there!", 
        "{}", 
        api_key="fake-api-key"
    )
    assert scores["relevance"] == 5
    assert scores["faithfulness"] == 4
    assert scores["completeness"] == 5
    assert scores["hallucination_flag"] is False
    assert scores["reasoning"] == "Excellent quality."
