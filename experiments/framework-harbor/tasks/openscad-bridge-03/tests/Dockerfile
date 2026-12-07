# Verifier sandbox: same tool image (trimesh/numpy) plus CalculiX 2.21 and gmsh for an
# independent FE check. Grading code is baked in and never visible to the agent.
FROM ee-openscad-bridge:0.1
USER root
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        calculix-ccx python3-gmsh && rm -rf /var/lib/apt/lists/*
COPY . /tests/
RUN chmod +x /tests/test.sh
