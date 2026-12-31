# Two images from one recipe. "browser": Chromium and a door, nothing of ours in it. "runner": the runner and its tests.
FROM node:24-bookworm-slim AS base
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/pw PLAYWRIGHT_SKIP_BROWSER_GC=1 NODE_NO_WARNINGS=1
WORKDIR /opt/box
RUN npm init -y >/dev/null && npm install --no-audit --no-fund playwright@1.66.1 && npx playwright install --with-deps --only-shell chromium && rm -rf /var/lib/apt/lists/* /root/.npm

FROM base AS browser
COPY apply-runner/deploy/box.mjs /opt/box/box.mjs
USER node
ENTRYPOINT ["node", "/opt/box/box.mjs"]

FROM base AS runner
RUN apt-get update && apt-get install -y --no-install-recommends python3 openssl procps && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_PATH=/app/extension/tests/node_modules:/opt/box/node_modules
COPY --chown=node:node extension/tests/package.json extension/tests/package-lock.json extension/tests/
COPY --chown=node:node apply-runner/package.json apply-runner/package-lock.json apply-runner/
RUN (cd extension/tests && npm ci --no-audit --no-fund) && (cd apply-runner && npm ci --no-audit --no-fund) && rm -rf /root/.npm && chown node:node /app
COPY --chown=node:node . .
USER node
CMD ["node", "apply-runner/src/main.mjs"]
