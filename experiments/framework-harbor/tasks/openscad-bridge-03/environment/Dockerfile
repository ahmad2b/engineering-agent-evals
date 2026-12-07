# Agent sandbox: the existing tool image from experiments/02-openscad-bridge plus the 3 task inputs.
FROM ee-openscad-bridge:0.1
USER root
COPY --chown=user:user starter.scad baseline.stl constraints.json /home/user/Desktop/
WORKDIR /home/user/Desktop
