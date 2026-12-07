# Verifier: dependencies of the original EngiWorld checker. Never visible to the agent.
# Pinned for reproducibility: base image by digest; apt packages from the Ubuntu snapshot of 20261201.
FROM ubuntu:24.04@sha256:168a88cc61bdd95c8f871e3903d4e0a525e340c2b28a70dadd6d1503ecc7c391
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ca-certificates \
    && apt-get update --snapshot 20261201T000000Z \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        python3 python3-numpy python3-pip \
    && pip3 install --no-cache-dir --break-system-packages trimesh==5.2.2 \
    && rm -rf /var/lib/apt/lists/* && mkdir -p /home/user/Desktop /logs/verifier
COPY . /tests/
RUN chmod +x /tests/test.sh
