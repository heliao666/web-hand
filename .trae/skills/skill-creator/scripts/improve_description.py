#!/usr/bin/env python3

import argparse
from pathlib import Path

def improve_description():
    parser = argparse.ArgumentParser(description="Improve skill description")
    parser.add_argument("skill_path", type=str, help="Path to skill directory")
    args = parser.parse_args()
    
    skill_path = Path(args.skill_path)
    skill_file = skill_path / "SKILL.md"
    
    if not skill_file.exists():
        print(f"SKILL.md not found at {skill_file}")
        return
    
    with open(skill_file, "r") as f:
        content = f.read()
    
    # Simple improvement: ensure description is clear
    lines = content.split("\n")
    for i, line in enumerate(lines):
        if line.startswith("description:"):
            description = line.split(":", 1)[1].strip()
            if not description:
                lines[i] = 'description: "A skill that provides a specific capability"'
    
    improved_content = "\n".join(lines)
    
    with open(skill_file, "w") as f:
        f.write(improved_content)
    
    print(f"Improved description for skill at {skill_path}")

if __name__ == "__main__":
    improve_description()