# Tool environment for the OpenSCAD bridge task (EngiWorld design-optimization/cli/openscad/task-03).
# Mirrors the task's stated tooling: OpenSCAD CLI at /usr/bin/openscad, Python 3 with numpy and trimesh.
FROM ubuntu:24.04
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        openscad python3 python3-numpy python3-pip ca-certificates git \
    && pip3 install --no-cache-dir --break-system-packages trimesh==5.2.2 \
    && rm -rf /var/lib/apt/lists/*
RUN useradd -m user && mkdir -p /home/user/Desktop && chown -R user:user /home/user
USER user
WORKDIR /home/user/Desktop
