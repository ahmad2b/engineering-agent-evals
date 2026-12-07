# Agent environment, as the task states it: CalculiX at /usr/bin/ccx, Python 3. (CGX is not installed; the task needs it only "when needed".)
# Not part of the task: curl, nodejs, npm, ripgrep and Codex CLI 0.174.0 are pre-installed so `harbor run -a codex
# --ak version=0.174.0` skips its install step (which needs GitHub, blocked by the task's network allowlist).
FROM ubuntu:24.04
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        calculix-ccx python3 ca-certificates \
        curl nodejs npm ripgrep \
    && npm install -g @openai/codex@0.174.0 \
    && rm -rf /var/lib/apt/lists/* && useradd -m user && mkdir -p /home/user/Desktop
COPY --chown=user:user beam_rect.inp /home/user/Desktop/
RUN chown -R user:user /home/user
WORKDIR /home/user/Desktop
