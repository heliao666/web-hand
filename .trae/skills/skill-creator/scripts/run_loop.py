#!/usr/bin/env python3

import argparse
from pathlib import Path

def run_loop():
    parser = argparse.ArgumentParser(description="Run skill creation loop")
    parser.add_argument("--output-dir", type=str, default=".", help="Output directory for skills")
    args = parser.parse_args()
    
    output_dir = Path(args.output_dir)
    output_dir.mkdir(exist_ok=True)
    
    print("Skill Creator Loop")
    print("Type 'exit' to quit")
    
    while True:
        skill_name = input("Enter skill name: ")
        if skill_name.lower() == "exit":
            break
        
        skill_description = input("Enter skill description: ")
        
        skill_path = output_dir / skill_name
        skill_path.mkdir(exist_ok=True)
        
        skill_file = skill_path / "SKILL.md"
        with open(skill_file, "w") as f:
            f.write(f"---\nname: \"{skill_name}\"\ndescription: \"{skill_description}\"\n---\n\n# {skill_name}\n\n{skill_description}\n")
        
        print(f"Created skill '{skill_name}' at {skill_path}")
        print()

if __name__ == "__main__":
    run_loop()