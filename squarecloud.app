MAIN=artifacts/api-server/dist/index.mjs
MEMORY=512
VERSION=recommended
DISPLAY_NAME=NK NPC Dashboard
START=pnpm install --frozen-lockfile && pnpm --filter @workspace/dashboard run build && pnpm --filter @workspace/api-server run build && pnpm --filter @workspace/api-server run start
