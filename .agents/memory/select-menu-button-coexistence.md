---
name: Select menus with buttons
description: Product requirement for persisting and rendering both component types together.
---

A command response can include both buttons and a select menu for the same message. The operator expects both visible and usable together; they are not alternatives.

**Why:** The operator explicitly clarified that choosing a select menu must not replace or conflict with the command's buttons.

**How to apply:** Preserve buttons and select menus independently through save and read flows, and place them in separate Discord action rows when rendering the response.
