# Agent environment, as the task states it: CalculiX at /usr/bin/ccx, Python 3. (CGX is not installed; the task needs it only "when needed".)
FROM ubuntu:24.04
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        calculix-ccx python3 ca-certificates \
    && rm -rf /var/lib/apt/lists/* && useradd -m user && mkdir -p /home/user/Desktop
COPY --chown=user:user beam_rect.inp /home/user/Desktop/
RUN chown -R user:user /home/user
WORKDIR /home/user/Desktop
