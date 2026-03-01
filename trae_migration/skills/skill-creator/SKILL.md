---
name: "skill-creator"
description: "Guides you through creating a new skill. Use this when you want to add a new capability to your workspace or create a custom skill."
---

# Skill Creator

This skill helps you create new skills by defining their structure and content.

## Usage

When you invoke this skill, it will guide you to create a new skill in `.trae/skills/`.

### Steps:
1. Ask for the skill name.
2. Ask for the skill description (what it does and when to use it).
3. Create the directory `.trae/skills/<skill-name>/`.
4. Create the `SKILL.md` file with the provided information.

## Example

User: "Create a new skill called 'weather-checker'"
Assistant: Invokes `skill-creator`
Result: Creates `.trae/skills/weather-checker/SKILL.md` with appropriate content.
