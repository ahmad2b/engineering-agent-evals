#!/bin/bash
# Grades the deliverables in /home/user/Desktop; writes /logs/verifier/{result.json,reward.json}.
set -u
mkdir -p /logs/verifier
python3 /tests/grade.py /home/user/Desktop /logs/verifier
