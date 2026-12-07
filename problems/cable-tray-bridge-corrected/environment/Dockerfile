# Agent environment, as the task states it: OpenSCAD CLI at /usr/bin/openscad, Python 3 with numpy and trimesh.
FROM ubuntu:24.04
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        openscad python3 python3-numpy python3-pip ca-certificates \
    && pip3 install --no-cache-dir --break-system-packages trimesh==5.2.2 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd -m user && mkdir -p /home/user/Desktop
COPY --chown=user:user starter.scad baseline.stl constraints.json /home/user/Desktop/
RUN chown -R user:user /home/user
WORKDIR /home/user/Desktop
