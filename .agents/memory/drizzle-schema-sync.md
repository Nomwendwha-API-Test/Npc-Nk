---
name: Drizzle schema sync in noninteractive runs
description: Handling additive development schema changes when drizzle-kit push is blocked by an unrelated prompt.
---

When `drizzle-kit push` runs without a TTY, an unrelated existing constraint warning can stop the entire schema sync before applying new columns.

**Why:** The prompt may ask whether to truncate an existing table even when the requested feature only needs additive columns, and truncating would risk existing configuration data.

**How to apply:** Inspect the development schema first, then apply only the required additive PostgreSQL changes with `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, safe defaults, and no destructive operation. Re-run the API route that exposed the missing column and restart the service.