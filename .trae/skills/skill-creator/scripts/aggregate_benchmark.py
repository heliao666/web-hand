#!/usr/bin/env python3

import json
import argparse
from pathlib import Path

def aggregate_benchmark_results():
    parser = argparse.ArgumentParser(description="Aggregate benchmark results")
    parser.add_argument("--output", type=str, default="benchmark_aggregate.json", help="Output file path")
    args = parser.parse_args()
    
    results = []
    for result_file in Path(".").glob("**/benchmark_results.json"):
        with open(result_file, "r") as f:
            data = json.load(f)
            results.append(data)
    
    with open(args.output, "w") as f:
        json.dump(results, f, indent=2)
    
    print(f"Aggregated {len(results)} benchmark results to {args.output}")

if __name__ == "__main__":
    aggregate_benchmark_results()