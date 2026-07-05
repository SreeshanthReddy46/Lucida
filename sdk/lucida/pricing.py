PRICING = {
    "claude-3-5-sonnet-20241022": {"input": 3.0 / 1_000_000, "output": 15.0 / 1_000_000},
    "claude-3-5-sonnet-20240620": {"input": 3.0 / 1_000_000, "output": 15.0 / 1_000_000},
    "claude-3-5-haiku-20241022": {"input": 0.80 / 1_000_000, "output": 4.00 / 1_000_000},
    "claude-3-opus-20240229": {"input": 15.0 / 1_000_000, "output": 75.0 / 1_000_000},
}

def calculate_cost(model: str, input_tokens: int, output_tokens: int) -> float:
    # Default to Sonnet pricing if model is not recognized
    rates = PRICING.get(model, PRICING["claude-3-5-sonnet-20241022"])
    return (input_tokens * rates["input"]) + (output_tokens * rates["output"])
