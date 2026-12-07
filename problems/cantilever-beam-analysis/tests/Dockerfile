# Verifier: the original checker needs only Python; CalculiX is added to re-run the submitted deck as a diagnostic.
FROM ubuntu:24.04
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        calculix-ccx python3 \
    && rm -rf /var/lib/apt/lists/* && mkdir -p /home/user/Desktop /logs/verifier
COPY . /tests/
RUN chmod +x /tests/test.sh
