# Verifier for cable-tray-bridge-corrected: the original EngiWorld checker's dependencies (numpy, trimesh)
# plus an independent FE instrument (TetGen mesher, CalculiX 2.21). Grading code is never visible to the agent.
FROM ubuntu:24.04
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        python3 python3-numpy python3-pip calculix-ccx \
    && pip3 install --no-cache-dir --break-system-packages trimesh==5.2.2 tetgen==0.8.4 \
    && rm -rf /var/lib/apt/lists/* && mkdir -p /home/user/Desktop /logs/verifier
COPY . /tests/
RUN chmod +x /tests/test.sh
