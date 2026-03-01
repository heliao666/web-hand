---
name: "game-console-rewriter"
description: "Modifies marketing copy to replace the product subject with game consoles (PS5, PS4, Switch, Xbox, etc.) or game discs/cartridges while maintaining the original flow. Invoke when user wants to adapt copy for gaming products."
---

# Game Console Rewriter

This skill transforms any product marketing copy into game console/game software focused copy.

## Usage

When you invoke this skill, you will rewrite the provided text content with the following rules:
1.  **Product Replacement**: Identify the main product in the text (e.g., laptops, phones, cameras) and replace it with appropriate game consoles (PS5, PS4, Switch, Xbox Series X/S) or game software (discs, cartridges).
2.  **Context Adaptation**: Adjust the surrounding context (features, specs, usage scenarios) to make sense for gaming products.
    *   Example: "High refresh rate screen" -> "4K 120Hz gaming output" or "OLED handheld screen".
    *   Example: "Business productivity" -> "Immersive gaming experience".
3.  **Flow Maintenance**: Ensure the rewritten text flows naturally and maintains the original tone (e.g., professional, casual, enthusiastic).
4.  **Location Adjustment**: If the author mentions their own location or where the service is provided (e.g., "I'm in Beijing", "We do local pickup in Chengdu"), change it to **Shanghai** (上海).
5.  **Specific Prompt**: "修改文案，把文案中的产品主体换成ps5、ps4、switch、xbox等游戏主机或者游戏光盘卡带。具体产品根据文案确定。如果文案中提及作者所在地或服务城市，一律改为上海。保证文案整体内容流畅。"

## Example

**Input**:
"This laptop features an i9 processor and RTX 4090 for extreme performance."

**Output**:
"This PS5 Pro features a custom AMD Zen 2 processor and RDNA 2 GPU for extreme 4K gaming performance."
