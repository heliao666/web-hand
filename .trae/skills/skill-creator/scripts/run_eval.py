#!/usr/bin/env python3

import argparse
import json
import time
from pathlib import Path

def run_eval():
    parser = argparse.ArgumentParser(description="Run skill evaluation")
    parser.add_argument("skill_path", type=str, help="Path to skill directory")
    parser.add_argument("--output", type=str, default="benchmark_results.json", help="Output file path")
    args = parser.parse_args()
    
    skill_path = Path(args.skill_path)
    skill_file = skill_path / "SKILL.md"
    
    if not skill_file.exists():
        print(f"SKILL.md not found at {skill_file}")
        return
    
    # Simple evaluation: check if skill file is valid
    start_time = time.time()
    
    with open(skill_file, "r") as f:
        content = f.read()
    
    score = 0
    if "name:" in content:
        score += 1
    if "description:" in content:
        score += 1
    
    duration = time.time() - start_time
    
    results = {
        "skill": skill_path.name,
        "score": score,
        "duration": duration
    }
    
    with open(args.output, "w") as f:
        json.dump(results, f, indent=2)
    
    print(f"Evaluation completed for {skill_path.name}")
    print(f"Score: {score}/2, Duration: {duration:.2f}s")

if __name__ == "__main__":
    run_eval()