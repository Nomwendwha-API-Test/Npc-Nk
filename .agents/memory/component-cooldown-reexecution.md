---
name: Component cooldown re-entry
description: Product rule for preventing command reruns from refreshing components that are still on cooldown.
---

If a user has an active cooldown on a button, select option, or choice-specific button produced by a command, rerunning that parent command must be blocked until the longest active component cooldown expires.

**Why:** Re-executing the command creates fresh Discord components and otherwise lets users bypass cooldowns configured on the original interaction.

**How to apply:** Keep the guard server-side and include every component type that can be rendered by the command, including components nested inside slash-option choices.