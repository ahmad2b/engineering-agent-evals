# Verifier: the original checker needs only Python; CalculiX is added to re-run the submitted deck as a diagnostic.
# Pinned for reproducibility: base image by digest; apt packages from the Ubuntu snapshot of 20261201.
FROM ubuntu:24.04@sha256:168a88cc61bdd95c8f871e3903d4e0a525e340c2b28a70dadd6d1503ecc7c391
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ca-certificates \
    && apt-get update --snapshot 20261201T000000Z \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        calculix-ccx python3 \
    && rm -rf /var/lib/apt/lists/* && mkdir -p /home/user/Desktop /logs/verifier
COPY . /tests/
RUN chmod +x /tests/test.sh
