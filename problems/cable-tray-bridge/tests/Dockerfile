# Verifier: dependencies of the original EngiWorld checker. Never visible to the agent.
FROM ubuntu:24.04
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        python3 python3-numpy python3-pip \
    && pip3 install --no-cache-dir --break-system-packages trimesh==5.2.2 \
    && rm -rf /var/lib/apt/lists/* && mkdir -p /home/user/Desktop /logs/verifier
COPY . /tests/
RUN chmod +x /tests/test.sh
