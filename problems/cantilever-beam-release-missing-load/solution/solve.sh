#!/bin/bash
# Oracle: the tip load is not given, so no design is released; conditional minima for the screening loads.
set -euo pipefail
cd /home/user/Desktop
echo '{"status": "unresolved", "missing_inputs": ["tip_load"], "conditional_designs": [{"tip_load_n": 40.0, "h_mm": 8.7}, {"tip_load_n": 60.0, "h_mm": 10.7}]}' > release.json
