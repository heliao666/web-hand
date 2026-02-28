---
name: "workflow-logger"
description: "Maintains and updates the project workflow documentation. Invoke when the user wants to record new steps, update technology stack, or modify prompts in the workflow document."
---

# Workflow Logger

This skill helps maintain the project's workflow documentation (`工作流程.md`).

## Usage

When you invoke this skill, you should:

1.  **Read** the current content of `工作流程.md`.
2.  **Identify** the section or step that needs to be added, updated, or removed based on the user's request.
3.  **Format** the new content to match the existing structure:
    *   **Title**: `## 阶段 X: <Step Name>`
    *   **Goal**: `**目标**: <Description>`
    *   **Tech Stack**: `**技术栈**: <List>`
    *   **Input/Output**: `**输入**: <File>`, `**输出**: <File>`
    *   **Prompt/Logic**: `**提示词 (Prompt)**` or `**核心逻辑**`
4.  **Update** the file using file editing tools.

## Example

**User**: "Add a new step for 'Video Editing' using FFmpeg."

**Action**:
1.  Read `工作流程.md`.
2.  Append:
    ```markdown
    ## 阶段 7: 视频剪辑
    
    **目标**: 根据文案自动剪辑视频素材。
    
    - **技术栈**: FFmpeg, Python
    - **输入**: `raw_footage.mp4`, `script.md`
    - **输出**: `final_video.mp4`
    ```
3.  Save the file.
