#!/usr/bin/env python3

import json
import argparse
from pathlib import Path

def generate_report():
    parser = argparse.ArgumentParser(description="Generate benchmark report")
    parser.add_argument("--input", type=str, default="benchmark_aggregate.json", help="Input file path")
    parser.add_argument("--output", type=str, default="benchmark_report.md", help="Output file path")
    args = parser.parse_args()
    
    with open(args.input, "r") as f:
        results = json.load(f)
    
    report = "# Benchmark Report\n\n"
    for i, result in enumerate(results):
        report += f"## Test {i+1}\n"
        report += f"- Skill: {result.get('skill', 'Unknown')}\n"
        report += f"- Score: {result.get('score', 'N/A')}\n"
        report += f"- Duration: {result.get('duration', 'N/A')}s\n\n"
    
    with open(args.output, "w") as f:
        f.write(report)
    
    print(f"Generated report to {args.output}")

if __name__ == "__main__":
    generate_report()