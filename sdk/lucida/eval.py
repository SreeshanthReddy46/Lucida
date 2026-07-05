import os
import sys
import time
import yaml
import requests
from lucida.client import LucidaAnthropic

def run_eval_suite(suite_path: str, backend_url: str = "http://localhost:8000"):
    if not os.path.exists(suite_path):
        print(f"Error: Eval suite file not found at {suite_path}")
        sys.exit(1)

    with open(suite_path, "r") as f:
        try:
            test_cases = yaml.safe_load(f)
        except Exception as e:
            print(f"Error parsing YAML file: {e}")
            sys.exit(1)

    print("=" * 60)
    print(" LUCIDA REGRESSION EVALUATION SUITE RUNNER")
    print("=" * 60)
    print(f"Loaded {len(test_cases)} test cases from {suite_path}")
    print(f"Backend API URL: {backend_url}")
    print("-" * 60)

    api_key = os.getenv("ANTHROPIC_API_KEY")
    is_live = bool(api_key)

    if not is_live:
        print("[WARNING] ANTHROPIC_API_KEY not found. Running in DEMO OFFLINE mode with simulated calls.")
        print("-" * 60)

    # Initialize client
    client = LucidaAnthropic(
        api_key=api_key or "mock-key",
        app_name="lucida-eval-suite",
        lucida_api_url=backend_url
    )

    results = []

    for idx, case in enumerate(test_cases):
        name = case.get("name", f"Test Case #{idx+1}")
        prompt = case.get("prompt")
        criteria = case.get("criteria", "No specific criteria")
        expected = case.get("expected_dimensions", {})

        print(f"\n[{idx+1}/{len(test_cases)}] RUNNING: {name}")
        print(f"Prompt: {prompt[:80]}...")
        print(f"Target Criteria: {criteria}")

        if is_live:
            try:
                start_time = time.perf_counter()
                response = client.messages.create(
                    model="claude-3-5-sonnet-20241022",
                    max_tokens=200,
                    system="You are an helpful assistant. Answer concisely and follow instructions.",
                    messages=[{"role": "user", "content": prompt}]
                )
                latency = int((time.perf_counter() - start_time) * 1000)
                call_id = getattr(response, "lucida_call_id", None)
                response_text = response.content[0].text
                cost = getattr(response, "lucida_cost_usd", 0.0)

                print(f"Response: {response_text.strip()[:100]}...")
                print(f"Cost: ${cost:.6f} | Latency: {latency}ms")

                if call_id:
                    print("Waiting for background AI Judge evaluation...")
                    # Poll backend for scores
                    scores = None
                    for attempt in range(16): # Poll for up to 8 seconds
                        time.sleep(0.5)
                        try:
                            res = requests.get(f"{backend_url}/api/v1/calls")
                            if res.status_code == 200:
                                calls_data = res.json()
                                matched_call = next((c for c in calls_data if c["id"] == call_id), None)
                                if matched_call and matched_call.get("scores"):
                                    scores = matched_call["scores"]
                                    break
                        except Exception:
                            pass
                    
                    if scores:
                        relevance = scores.get("relevance", 3)
                        faithfulness = scores.get("faithfulness", 3)
                        completeness = scores.get("completeness", 3)
                        hallucination = scores.get("hallucination_flag", False)
                        reasoning = scores.get("reasoning", "No explanation.")

                        print(f"Judge Scores: Relevance={relevance}, Faithfulness={faithfulness}, Completeness={completeness}")
                        print(f"Hallucination Flag: {hallucination}")
                        print(f"Judge Explanation: {reasoning}")
                        
                        results.append({
                            "name": name,
                            "scores": scores,
                            "latency": latency,
                            "cost": cost,
                            "success": (
                                relevance >= expected.get("relevance", 4) and
                                faithfulness >= expected.get("faithfulness", 4) and
                                not hallucination
                            )
                        })
                    else:
                        print("[ERROR] Timeout waiting for Judge evaluation scores.")
                        results.append({
                            "name": name,
                            "scores": None,
                            "latency": latency,
                            "cost": cost,
                            "success": False
                        })
            except Exception as e:
                print(f"[ERROR] Failed to run live test case: {e}")
                results.append({
                    "name": name,
                    "scores": None,
                    "latency": 0,
                    "cost": 0.0,
                    "success": False
                })
        else:
            # Simulated local mock run
            time.sleep(1.0)
            simulated_relevance = expected.get("relevance", 5)
            simulated_faithfulness = expected.get("faithfulness", 5)
            simulated_completeness = 5
            
            print("Response (SIMULATED): [Mock Response Content]")
            print(f"Cost: $0.000120 | Latency: 450ms")
            print(f"Judge Scores (SIMULATED): Relevance={simulated_relevance}, Faithfulness={simulated_faithfulness}, Completeness={simulated_completeness}")
            print(f"Hallucination Flag: False")
            print("Judge Explanation: Simulated test case evaluation matches expectations.")
            
            results.append({
                "name": name,
                "scores": {
                    "relevance": simulated_relevance,
                    "faithfulness": simulated_faithfulness,
                    "completeness": simulated_completeness,
                    "hallucination_flag": False,
                    "reasoning": "Simulated evaluation."
                },
                "latency": 450,
                "cost": 0.00012,
                "success": True
            })

    # Print summary
    print("\n" + "=" * 60)
    print(" EVALUATION SUITE REPORT")
    print("=" * 60)
    
    total_run = len(results)
    passed = sum(1 for r in results if r["success"])
    failed = total_run - passed
    
    for r in results:
        status = "PASS" if r["success"] else "FAIL"
        scores_str = ""
        if r["scores"]:
            scores_str = f" | Avg Score: {(r['scores']['relevance'] + r['scores']['faithfulness'] + r['scores']['completeness'])/3:.1f}/5"
        print(f"- {r['name']}: {status}{scores_str} | Latency: {r['latency']}ms | Cost: ${r['cost']:.6f}")
        
    print("-" * 60)
    print(f"TOTAL: {total_run} | PASSED: {passed} | FAILED: {failed} | SUCCESS RATE: {(passed/total_run)*100:.1f}%")
    print("=" * 60)

if __name__ == "__main__":
    suite_file = "tests/eval_suite.yaml"
    if len(sys.argv) > 1:
        suite_file = sys.argv[1]
    
    run_eval_suite(suite_file)
