# Generation image: a clean machine with the tools a developer would have,
# and nothing of mine. The agent's home starts empty on every run.
FROM node:22-bookworm

ARG CLAUDE_CODE_VERSION=2.1.330
ARG CODEX_VERSION=0.171.0

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      git curl ca-certificates build-essential \
      python3 python3-venv python3-pip python3-dev libpq-dev \
 && rm -rf /var/lib/apt/lists/*

COPY --from=ghcr.io/astral-sh/uv:0.5.4 /uv /uvx /usr/local/bin/

RUN npm install -g @anthropic-ai/claude-code@${CLAUDE_CODE_VERSION} @openai/codex@${CODEX_VERSION}

USER node
RUN git config --global user.name "agent" \
 && git config --global user.email "agent@example.invalid" \
 && git config --global init.defaultBranch main

WORKDIR /work
