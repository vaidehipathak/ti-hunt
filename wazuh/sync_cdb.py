"""
Sync TI-Hunt high-trust IOCs (forwarded_to_siem == True) into a Wazuh CDB List
(etc/lists/tihunt-iocs) via the Wazuh Manager REST API.

Usage:
    python wazuh\sync_cdb.py --api http://127.0.0.1:8001 --wazuh-api https://127.0.0.1:15500
"""

import argparse
import requests
import urllib3

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)


def get_wazuh_token(wazuh_api: str, username: str, password: str) -> str:
    resp = requests.post(
        f"{wazuh_api}/security/user/authenticate",
        auth=(username, password),
        verify=False,
        timeout=10,
    )
    resp.raise_for_status()
    return resp.json()["data"]["token"]


def build_cdb_content(api_base: str) -> tuple[str, int]:
    sources = {s["id"]: s["name"] for s in requests.get(f"{api_base}/api/v1/sources", timeout=5).json()}
    alerts = requests.get(f"{api_base}/api/v1/alerts", timeout=5).json()

    entries = {}
    for a in alerts:
        if not a.get("forwarded_to_siem"):
            continue
        val = (a.get("ioc_value") or "").strip().replace(":", "_")
        if not val:
            continue
        src_name = sources.get(a["source_id"], f"source_{a['source_id']}")
        entries[val] = src_name

    lines = [f"{ioc}:{src}" for ioc, src in sorted(entries.items())]
    return "\n".join(lines) + ("\n" if lines else ""), len(lines)


def upload_cdb(wazuh_api: str, token: str, content: str, restart: bool) -> None:
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/octet-stream",
    }
    resp = requests.put(
        f"{wazuh_api}/manager/files?path=etc/lists/tihunt-iocs&overwrite=true",
        headers=headers,
        data=content.encode("utf-8"),
        verify=False,
        timeout=15,
    )
    resp.raise_for_status()
    print("[cdb-sync] Uploaded etc/lists/tihunt-iocs successfully.")

    if restart:
        r = requests.put(
            f"{wazuh_api}/manager/restart",
            headers={"Authorization": f"Bearer {token}"},
            verify=False,
            timeout=10,
        )
        r.raise_for_status()
        print("[cdb-sync] Triggered Wazuh Manager restart to reload CDB list.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Sync TI-Hunt verified IOCs to Wazuh CDB List")
    parser.add_argument("--api", default="http://127.0.0.1:8000", help="TI-Hunt backend URL")
    parser.add_argument("--wazuh-api", default="https://127.0.0.1:55000", help="Wazuh Manager API URL")
    parser.add_argument("--user", default="wazuh-wui", help="Wazuh API username")
    parser.add_argument("--password", default="MyS3cr37P450r.*-", help="Wazuh API password")
    parser.add_argument("--restart", action="store_true", help="Restart Wazuh Manager after upload")
    args = parser.parse_args()

    cdb_text, count = build_cdb_content(args.api.rstrip("/"))
    print(f"[cdb-sync] Prepared {count} high-trust IOC(s) from TI-Hunt.")
    tok = get_wazuh_token(args.wazuh_api.rstrip("/"), args.user, args.password)
    upload_cdb(args.wazuh_api.rstrip("/"), tok, cdb_text, args.restart)
