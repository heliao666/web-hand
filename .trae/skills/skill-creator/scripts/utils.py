#!/usr/bin/env python3

from pathlib import Path

def validate_skill_structure(skill_path):
    """Validate skill directory structure"""
    skill_path = Path(skill_path)
    required_files = ["SKILL.md"]
    
    for file in required_files:
        if not (skill_path / file).exists():
            return False, f"Missing required file: {file}"
    
    return True, "Skill structure is valid"

def get_skill_info(skill_path):
    """Get skill information from SKILL.md"""
    skill_path = Path(skill_path)
    skill_file = skill_path / "SKILL.md"
    
    if not skill_file.exists():
        return None
    
    with open(skill_file, "r") as f:
        content = f.read()
    
    info = {}
    lines = content.split("\n")
    for line in lines:
        if line.startswith("name:"):
            info["name"] = line.split(":", 1)[1].strip().strip('"')
        elif line.startswith("description:"):
            info["description"] = line.split(":", 1)[1].strip().strip('"')
    
    return info

def list_skills(skills_dir):
    """List all skills in directory"""
    skills_dir = Path(skills_dir)
    skills = []
    
    for skill_path in skills_dir.iterdir():
        if skill_path.is_dir() and (skill_path / "SKILL.md").exists():
            info = get_skill_info(skill_path)
            if info:
                skills.append(info)
    
    return skills