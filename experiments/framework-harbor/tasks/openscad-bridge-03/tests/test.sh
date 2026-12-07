#!/bin/bash
set -u
mkdir -p /logs/verifier
python3 /tests/grade.py /home/user/Desktop /logs/verifier
