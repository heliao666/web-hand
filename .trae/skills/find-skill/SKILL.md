---
name: "find-skill"
description: "Search for existing skills in the workspace and display their descriptions. Use this when you need to know what skills are available or how to use a specific skill."
---

# Find Skill

This skill helps you discover and understand available skills in the `.trae/skills` directory.

## Usage

When you invoke this skill, it will:
1. List all directories in `.trae/skills/`
2. For each skill found, read its `SKILL.md` file
3. Display the name, description, and usage instructions

## Example

User: "What skills do I have?"
Assistant: Invokes `find-skill`
Result: Lists all skills with descriptions.
