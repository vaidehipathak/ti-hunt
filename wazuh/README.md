# TI-Hunt × Wazuh SIEM Integration (Optional Add-On)

This folder connects **TI-Hunt** to **Wazuh SIEM** without modifying `backend/` or `frontend/`.

- **Teammates WITHOUT Wazuh:** Ignore this folder and run TI-Hunt normally.
- **Teammates WITH Wazuh:** Run `wazuh_bridge.py` to forward only `forwarded_to_siem == True` alerts to Wazuh via Syslog.

---

## Included Files
- `wazuh_bridge.py` — Syslog forwarder with persistent `seen_ids` state (no duplicates across restarts), `--replay`, and optional `--pull-interval` for automated URLhaus/ThreatFox ingestion.
- `local_decoder.xml` — JSON decoder for `program_name` `ti-hunt`.
- `local_rules.xml` — Rule `100501` (`level="10"`, Medium) for high-trust IOCs & Rule `100502` (`level="12"`, High) for analyst-confirmed `true_positive` IOCs.
- `sync_cdb.py` & `cdb_rules.xml` — Optional CDB list sync to correlate endpoint logs against TI-Hunt's verified IOCs via the Wazuh REST API.

---

## Step 1: Start Wazuh (Single-Node Docker)

On a machine with Docker Desktop (needs ~4–6 GB free RAM):

```powershell
git clone https://github.com/wazuh/wazuh-docker.git -b v4.9.2
cd wazuh-docker\single-node
docker compose -f generate-indexer-certs.yml run --rm generator
docker compose up -d
```

Wazuh Dashboard opens at **https://localhost** (`admin` / `SecretPassword`).

---

## Step 2: Configure Wazuh Manager

1. Add `<remote>` syslog listener (`514/udp`) in `wazuh_manager.conf` (inside `<ossec_config>`):
   ```xml
   <remote>
     <connection>syslog</connection>
     <port>514</port>
     <protocol>udp</protocol>
     <allowed-ips>0.0.0.0/0</allowed-ips>
   </remote>
   ```
2. Copy decoder & rules:
   ```powershell
   docker cp wazuh\local_decoder.xml single-node-wazuh.manager-1:/var/ossec/etc/decoders/local_decoder.xml
   docker cp wazuh\local_rules.xml single-node-wazuh.manager-1:/var/ossec/etc/rules/local_rules.xml
   docker exec single-node-wazuh.manager-1 /var/ossec/bin/wazuh-control restart
   ```

---

## Step 3: Run the Bridge

```powershell
cd C:\Users\jay\Desktop\ti-hunt-team
.\backend\venv\Scripts\python.exe wazuh\wazuh_bridge.py --api http://127.0.0.1:8000 --wazuh-host 127.0.0.1
```

Optional flags:
- `--api http://127.0.0.1:8001` — If your backend runs on port `8001`
- `--replay` — Resend all current forwarded alerts
- `--pull-interval 300` — Automatically run URLhaus & ThreatFox ingestion every 5 minutes

---

## Step 4 (Optional): Sync Verified IOCs to a Wazuh CDB List

```powershell
.\backend\venv\Scripts\python.exe wazuh\sync_cdb.py --api http://127.0.0.1:8001 --wazuh-api https://127.0.0.1:15500 --restart
```
*(To correlate endpoint logs against `etc/lists/tihunt-iocs`, register `<list>etc/lists/tihunt-iocs</list>` inside `<ruleset>` in `ossec.conf` and add `wazuh/cdb_rules.xml`.)*
