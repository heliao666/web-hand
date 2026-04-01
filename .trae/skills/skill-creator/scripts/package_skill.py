#!/usr/bin/env python3

import argparse
import zipfile
from pathlib import Path

def package_skill():
    parser = argparse.ArgumentParser(description="Package skill for distribution")
    parser.add_argument("skill_path", type=str, help="Path to skill directory")
    parser.add_argument("--output", type=str, help="Output zip file path")
    args = parser.parse_args()
    
    skill_path = Path(args.skill_path)
    if not args.output:
        output_path = Path(f"{skill_path.name}.zip")
    else:
        output_path = Path(args.output)
    
    with zipfile.ZipFile(output_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for file in skill_path.rglob("*.*"):
            if file.is_file():
                arcname = file.relative_to(skill_path)
                zf.write(file, arcname)
    
    print(f"Packaged skill to {output_path}")

if __name__ == "__main__":
    package_skill()