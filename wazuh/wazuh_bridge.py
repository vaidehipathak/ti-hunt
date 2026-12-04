"""
Standalone TI-Hunt -> Wazuh Syslog Bridge (Zero Backend Changes Required).

Features:
  1. Polls TI-Hunt's GET /api/v1/alerts and GET /api/v1/sources.
  2. Forwards only high-trust alerts (forwarded_to_siem == True) to Wazuh Syslog.
  3. Persists sent alert IDs in a temp state file to prevent duplicates across restarts.
  4. Optional --pull-interval to periodically run URLhaus & ThreatFox ingestion.

Usage:
    python wazuh_bridge.py --api http://127.0.0.1:8001 --wazuh-host 127.0.0.1
"""

import argparse
import json
import os
import socket
import subprocess
import sys
import tempfile
import time
import requests

DEFAULT_STATE_FILE = os.path.join(tempfile.gettempdir(), "tihunt_wazuh_state.json")


def load_seen_ids(state_file: str, replay: bool) -> set:
    if replay or not state_file or not os.path.exists(state_file):
        return set()
    try:
        with open(state_file, "r", encoding="utf-8") as f:
            data = json.load(f)
            return set(int(x) for x in data)
    except (OSError, ValueError, TypeError):
        return set()


def save_seen_ids(state_file: str, seen_ids: set) -> None:
    if not state_file:
        return
    try:
        with open(state_file, "w", encoding="utf-8") as f:
            json.dump(sorted(seen_ids), f)
    except OSError:
        pass


def fetch_sources_map(api_base: str) -> dict:
    resp = requests.get(f"{api_base}/api/v1/sources", timeout=5)
    resp.raise_for_status()
    return {s["id"]: s for s in resp.json()}


def fetch_alerts(api_base: str) -> list:
    resp = requests.get(f"{api_base}/api/v1/alerts", timeout=5)
    resp.raise_for_status()
    return resp.json()


def send_syslog(host: str, port: int, protocol: str, payload: dict) -> None:
    ts = time.strftime("%b %e %H:%M:%S")
    message = f"<14>{ts} tihunt-engine ti-hunt: {json.dumps(payload, separators=(',', ':'))}\n".encode("utf-8")
    if protocol.lower() == "tcp":
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.settimeout(3)
            sock.connect((host, port))
            sock.sendall(message)
    else:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.sendto(message, (host, port))


def trigger_feed_pulls(backend_dir: str) -> None:
    for mod in ("ingestion.urlhaus_pull", "ingestion.threatfox_pull"):
        try:
            print(f"[auto-pull] Running {mod}...")
            subprocess.run(
                [sys.executable, "-m", mod],
                cwd=backend_dir,
                timeout=60,
                check=False,
            )
        except Exception as exc:
            print(f"  [warn] {mod} failed: {exc}")


def run_bridge(
    api_base: str,
    wazuh_host: str,
    wazuh_port: int,
    protocol: str,
    interval: float,
    state_file: str,
    replay: bool,
    pull_interval: float,
    once: bool,
) -> None:
    seen_ids = load_seen_ids(state_file, replay)
    backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend"))
    last_pull = 0.0

    print(f"[ti-hunt-wazuh] Polling {api_base} -> {protocol.upper()}://{wazuh_host}:{wazuh_port}")
    print(f"[ti-hunt-wazuh] State file: {state_file} ({len(seen_ids)} known alert IDs)")

    while True:
        now = time.time()
        if pull_interval > 0 and (now - last_pull) >= pull_interval:
            trigger_feed_pulls(backend_dir)
            last_pull = time.time()

        try:
            sources_map = fetch_sources_map(api_base)
            alerts = fetch_alerts(api_base)
            forwarded_new = 0
            held_skipped = 0

            for alert in reversed(alerts):
                aid = alert["id"]
                if aid in seen_ids:
                    continue
                seen_ids.add(aid)

                if not alert.get("forwarded_to_siem"):
                    held_skipped += 1
                    continue

                src = sources_map.get(alert["source_id"], {})
                event = {
                    "alert_id": aid,
                    "source": src.get("name", f"source_{alert['source_id']}"),
                    "trust_score": round(float(src.get("trust_score", 0.0)), 4),
                    "ioc_type": alert.get("ioc_type"),
                    "ioc_value": alert.get("ioc_value"),
                    "verdict": alert.get("verdict") or "pending",
                    "created_at": alert.get("created_at"),
                }
                send_syslog(wazuh_host, wazuh_port, protocol, event)
                forwarded_new += 1
                print(
                    f"  [sent -> wazuh] alert #{aid} ({event['source']}) "
                    f"{event['ioc_type']}={event['ioc_value']} verdict={event['verdict']}"
                )

            save_seen_ids(state_file, seen_ids)

            if forwarded_new == 0 and held_skipped > 0:
                print(f"  [filtered] {held_skipped} held alert(s) blocked from Wazuh")
        except requests.RequestException as exc:
            print(f"  [warn] TI-Hunt API unreachable: {exc}")
        except OSError as exc:
            print(f"  [warn] Wazuh syslog send failed: {exc}")

        if once:
            break
        time.sleep(interval)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="TI-Hunt to Wazuh Syslog Bridge")
    parser.add_argument("--api", default="http://127.0.0.1:8000", help="TI-Hunt backend base URL")
    parser.add_argument("--wazuh-host", default="127.0.0.1", help="Wazuh Manager IP/hostname")
    parser.add_argument("--wazuh-port", type=int, default=514, help="Wazuh Syslog port (default 514)")
    parser.add_argument("--protocol", choices=["udp", "tcp"], default="udp", help="Syslog protocol")
    parser.add_argument("--interval", type=float, default=5.0, help="Polling interval in seconds")
    parser.add_argument("--state-file", default=DEFAULT_STATE_FILE, help="Path to persist sent alert IDs")
    parser.add_argument("--replay", action="store_true", help="Ignore saved state and resend current forwarded alerts")
    parser.add_argument("--pull-interval", type=float, default=0.0, help="Optional seconds between URLhaus/ThreatFox auto-pulls (0=off)")
    parser.add_argument("--once", action="store_true", help="Run a single poll pass and exit")
    args = parser.parse_args()

    run_bridge(
        api_base=args.api.rstrip("/"),
        wazuh_host=args.wazuh_host,
        wazuh_port=args.wazuh_port,
        protocol=args.protocol,
        interval=args.interval,
        state_file=args.state_file,
        replay=args.replay,
        pull_interval=args.pull_interval,
        once=args.once,
    )
