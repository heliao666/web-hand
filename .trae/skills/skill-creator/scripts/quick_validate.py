#!/usr/bin/env python3

import argparse
from pathlib import Path

def quick_validate():
    parser = argparse.ArgumentParser(description="Quickly validate a skill")
    parser.add_argument("skill_path", type=str, help="Path to skill directory")
    args = parser.parse_args()
    
    skill_path = Path(args.skill_path)
    skill_file = skill_path / "SKILL.md"
    
    if not skill_file.exists():
        print(f"❌ SKILL.md not found at {skill_file}")
        return False
    
    with open(skill_file, "r") as f:
        content = f.read()
    
    required_fields = ["name:", "description:"]
    for field in required_fields:
        if field not in content:
            print(f"❌ Missing required field: {field}")
            return False
    
    print(f"✅ Skill at {skill_path} is valid")
    return True

if __name__ == "__main__":
    quick_validate()