# Toolchain for sensor-pod-enclosure, matching the versions the task's evaluator requires:
# KiCad 10.0.4, OpenSCAD 2021.01, FreeCAD 1.1.0, Blender 5.2.0, at the paths the instruction names.
# Pinned: KiCad base image by digest (its apt sources use the Debian snapshot of 2026-06-10);
# FreeCAD and Blender downloads verified by SHA-256.
# The same layers are used by tests/Dockerfile, so Docker builds them once.
FROM kicad/kicad:10.0.4@sha256:770e2fa006695077b5ba218742d5c3137896af91257b2ca971243fa56b01bb86
USER root
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        openscad python3 python3-numpy curl xz-utils ca-certificates \
        libx11-6 libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6 libice6 libgl1 libegl1 libglu1-mesa \
        nodejs npm ripgrep \
    && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL -o /tmp/fc.AppImage https://github.com/FreeCAD/FreeCAD/releases/download/1.1.0/FreeCAD_1.1.0-Linux-x86_64-py311.AppImage \
    && echo "ef85f171f2d09eec93f358bc49c1730d33f72bfbd353e6465609b30e45acf2f0  /tmp/fc.AppImage" | sha256sum -c - \
    && chmod +x /tmp/fc.AppImage && cd /opt && /tmp/fc.AppImage --appimage-extract >/dev/null \
    && mv /opt/squashfs-root /opt/freecad-1.1.0 && rm /tmp/fc.AppImage
RUN curl -fsSL -o /tmp/blender.tar.xz https://download.blender.org/release/Blender5.2/blender-5.2.0-linux-x64.tar.xz \
    && echo "96f6c181a30f4950607839dc84d42a354b250d8a0231b098b59b7bc69c351c48  /tmp/blender.tar.xz" | sha256sum -c - \
    && tar -xJf /tmp/blender.tar.xz -C /opt && rm /tmp/blender.tar.xz
# Not part of the task: Codex CLI pre-installed so `harbor run -a codex --ak version=0.174.0` skips its install step.
RUN npm install -g @openai/codex@0.174.0
RUN useradd -m -u 1001 user && mkdir -p /home/user/Desktop /home/user/.local/bin /snap/bin \
    && printf '#!/bin/sh\nexec /opt/freecad-1.1.0/usr/bin/freecadcmd "$@"\n' > /home/user/.local/bin/freecadcmd \
    && chmod +x /home/user/.local/bin/freecadcmd && ln -s /opt/blender-5.2.0-linux-x64/blender /snap/bin/blender
COPY --chown=user:user board_input.kicad_pcb mechanical_requirements.json connector_keepouts.csv enclosure_seed.scad handoff_notes.md /home/user/Desktop/
RUN chown -R user:user /home/user
ENV PATH="/home/user/.local/bin:/snap/bin:${PATH}"
USER user
WORKDIR /home/user/Desktop
