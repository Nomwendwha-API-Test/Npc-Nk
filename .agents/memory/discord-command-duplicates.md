---
name: Discord slash command duplicates after edit+sync
description: Why editing a DB-backed slash command and re-syncing can show a duplicate in a guild, and how to prevent it.
---

Registering slash commands via `PUT /applications/{id}/commands` (global) only manages the **global** command set. It never touches guild-scoped commands (`PUT /applications/{id}/guilds/{guildId}/commands`). If a command was ever registered at the guild level (manual testing, an older code path, a different bot instance pointed at the same app ID, etc.), that guild-scoped command persists forever — global PUTs can't see or remove it.

Symptom: user edits a command and re-syncs; the old version "stays" and a new one appears alongside it in one specific guild. Global commands can also take up to ~1 hour to propagate everywhere, so right after a sync only the guild-scoped (stale) command is visible, reinforcing the illusion of a duplicate/rename bug.

**Why:** Discord's command API partitions commands by scope (application-global vs. application-per-guild); a single "register" action against one scope is not authoritative over the other.

**How to apply:** Whenever a sync/register action is exposed to admins, also clear guild-scoped commands for every guild the bot is currently in (`PUT .../guilds/{guildId}/commands` with an empty array) as part of that same sync, so guild-level leftovers can never coexist with the global set. Do this before or alongside the global PUT.
