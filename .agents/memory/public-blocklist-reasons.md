---
name: Per-command public blocks
description: Product rule for command-scoped Discord blocks and public denial reasons.
---

Each blocked Discord ID is scoped to one slash command. Deny that command and its associated buttons and menus, but do not affect the user's access to other commands. Show the configured reason verbatim in a public reply when they attempt the blocked command or one of its components; do not prepend an automatic denial explanation. Check this restriction before the bot-wide whitelist so the reason is visible even when the user is not whitelisted.

**Why:** The operator clarified that a global bot ban was not the goal; they want command-specific restrictions with only their configured reason visible to everyone in Discord.

**How to apply:** Keep command blocks separate from whitelist state. Resolve the parent command for slash commands, buttons, and select menus before checking the matching user ID. Never let a block on one command become a global bot ban.
