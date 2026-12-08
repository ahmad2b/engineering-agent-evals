# Agent environment, as the task states it: CalculiX at /usr/bin/ccx, Python 3. (CGX is not installed; the task needs it only "when needed".)
# Not part of the task: curl, nodejs, npm, ripgrep and Codex CLI 0.174.0 are pre-installed so `harbor run -a codex
# --ak version=0.174.0` skips its install step (which needs GitHub, blocked by the task's network allowlist).
# Pinned for reproducibility: base image by digest; apt packages from the Ubuntu snapshot of 20261201.
FROM ubuntu:24.04@sha256:168a88cc61bdd95c8f871e3903d4e0a525e340c2b28a70dadd6d1503ecc7c391
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ca-certificates \
    && apt-get update --snapshot 20261201T000000Z \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        calculix-ccx python3 ca-certificates \
        curl nodejs npm ripgrep \
    && npm install -g @openai/codex@0.174.0 \
    && rm -rf /var/lib/apt/lists/* && useradd -m user && mkdir -p /home/user/Desktop
# The released revision-A package the agent must revise.
COPY package/ /home/user/Desktop/
RUN chown -R user:user /home/user
WORKDIR /home/user/Desktop
