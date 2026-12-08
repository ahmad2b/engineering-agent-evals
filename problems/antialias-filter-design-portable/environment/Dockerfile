# Engineering environment, as the task states it: ngspice (batch mode), Python 3, and the op-amp model at its
# reference path /opt/filter/opamp.lib. No agent is installed here: executors add their own and the hosts it needs.
# Pinned for reproducibility: base image by digest; apt packages from the Ubuntu snapshot of 20261201.
FROM ubuntu:24.04@sha256:168a88cc61bdd95c8f871e3903d4e0a525e340c2b28a70dadd6d1503ecc7c391
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ca-certificates \
    && apt-get update --snapshot 20261201T000000Z \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        ngspice python3 ca-certificates \
    && rm -rf /var/lib/apt/lists/* && useradd -m user && mkdir -p /home/user/Desktop /opt/filter
COPY opamp.lib /opt/filter/opamp.lib
RUN chown -R user:user /home/user
WORKDIR /home/user/Desktop
