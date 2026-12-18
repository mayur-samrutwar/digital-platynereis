#!/bin/sh
set -eu
cd "$(dirname "$0")"
(cd .. && python3 analysis/check_contacts.py)
python3 build.py --data-only
python3 analysis/transport_profiles.py
node analysis/verify_transport.js
node analysis/audit_ions.js
python3 build.py
