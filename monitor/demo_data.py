"""Deterministic generator for the fictional network shown in the demo.

Times are stored as "minutes ago" offsets, so the demo always looks current.
"""
import random

SUBNETS = [
    {"name": "Core & Servers", "prefix": "192.168.10", "vlan": 10},
    {"name": "Workstations", "prefix": "192.168.20", "vlan": 20},
    {"name": "Wireless", "prefix": "192.168.30", "vlan": 30},
    {"name": "IoT & Security", "prefix": "192.168.40", "vlan": 40},
]

# An empty ip means the device has neither an IP nor a MAC address.
# name, type, ip, location, status, relative traffic share
DEVICES = [
    ("Core Router", "Router", "192.168.10.1", "Server Room", "online", 0),
    ("Edge Firewall", "Firewall", "192.168.10.2", "Server Room", "online", 0),
    ("Core Switch A", "Switch", "", "Server Room", "online", 0),
    ("Core Switch B", "Switch", "", "Server Room", "online", 0),
    ("File Server", "Server", "192.168.10.10", "Server Room", "online", 23),
    ("Web Server", "Server", "192.168.10.11", "Server Room", "online", 19),
    ("Database Server", "Server", "192.168.10.12", "Server Room", "warning", 11),
    ("Backup NAS", "Storage", "192.168.10.20", "Server Room", "online", 14),
    ("Admin Workstation", "Workstation", "192.168.20.10", "IT Office", "online", 4.1),
    ("Finance PC 01", "Workstation", "192.168.20.21", "Finance", "online", 1.8),
    ("Finance PC 02", "Workstation", "192.168.20.22", "Finance", "offline", 0.9),
    ("Design Studio Mac", "Workstation", "192.168.20.31", "Design", "online", 7.2),
    ("Developer PC 01", "Workstation", "192.168.20.41", "Engineering", "online", 5.4),
    ("Developer PC 02", "Workstation", "192.168.20.42", "Engineering", "online", 4.6),
    ("Reception PC", "Workstation", "192.168.20.51", "Front Desk", "online", 0.8),
    ("Floor 1 Access Point", "Access Point", "192.168.30.2", "Floor 1", "online", 0),
    ("Floor 2 Access Point", "Access Point", "192.168.30.3", "Floor 2", "warning", 0),
    ("Warehouse Access Point", "Access Point", "192.168.30.4", "Warehouse", "offline", 0),
    ("Manager Laptop", "Laptop", "192.168.30.45", "Floor 2", "online", 2.6),
    ("Sales Laptop 01", "Laptop", "192.168.30.52", "Floor 1", "online", 1.9),
    ("Sales Laptop 02", "Laptop", "192.168.30.53", "Floor 1", "offline", 0.7),
    ("Meeting Room Tablet", "Mobile", "192.168.30.71", "Floor 2", "online", 0.5),
    ("Entrance Camera", "Camera", "192.168.40.11", "Entrance", "online", 1.4),
    ("Parking Camera", "Camera", "192.168.40.12", "Parking", "online", 1.3),
    ("Warehouse Camera", "Camera", "192.168.40.13", "Warehouse", "offline", 0.6),
    ("Office Printer", "Printer", "192.168.40.21", "Floor 1", "online", 0.1),
    ("Label Printer", "Printer", "192.168.40.22", "Warehouse", "online", 0.1),
    ("VoIP Gateway", "Server", "192.168.40.30", "Server Room", "online", 0.9),
]

ALERTS = [
    ("critical", "Device disconnected", "Warehouse Access Point (192.168.30.4) stopped responding.", 6, False),
    ("warning", "High bandwidth usage", "File Server used 82% of its uplink for 10 minutes.", 24, False),
    ("info", "New device detected", "Meeting Room Tablet joined Wireless at 192.168.30.71.", 51, False),
    ("warning", "Network instability", "Latency varied by more than 40 ms on Floor 2 Access Point.", 97, False),
    ("success", "Connection restored", "Edge Firewall is reachable again after 2 minutes.", 163, True),
    ("critical", "Device disconnected", "Warehouse Camera (192.168.40.13) stopped responding.", 248, False),
    ("warning", "High bandwidth usage", "Database Server exceeded its 24-hour traffic baseline.", 402, True),
    ("success", "Connection restored", "Parking Camera is back online.", 655, True),
    ("info", "New device detected", "Label Printer joined IoT & Security at 192.168.40.22.", 1310, True),
    ("warning", "Network instability", "Packet loss reached 1.8% on the internet uplink.", 1822, True),
]

LOG_KINDS = [
    ("Connection", "Success", "{d} connected to the network"),
    ("Connection", "Failed", "{d} did not answer 3 health checks"),
    ("Connection", "Success", "{d} renewed its DHCP lease for {ip}"),
    ("Security", "Warning", "Edge Firewall blocked a port scan aimed at {ip}"),
    ("Security", "Success", "Firewall rule set applied to {d}"),
    ("Security", "Failed", "Rejected sign-in attempt on {d}"),
    ("Performance", "Warning", "{d} response time rose above 80 ms"),
    ("Performance", "Success", "{d} response time returned to normal"),
    ("Configuration", "Success", "Configuration backup saved for {d}"),
    ("Configuration", "Warning", "{d} is running outdated firmware"),
    ("System", "Success", "Scheduled health check finished for {d}"),
]


def build_demo_data():
    rng = random.Random(2027)
    devices = []
    for i, (name, kind, ip, location, status, share) in enumerate(DEVICES, 1):
        # 02:... marks a locally administered address, so no real vendor is implied.
        mac = "02:" + ":".join(f"{rng.randrange(256):02X}" for _ in range(5)) if ip else ""
        off = rng.randint(45, 2400) if status == "offline" else rng.randint(0, 2)
        devices.append({
            "id": f"d{i}", "name": name, "type": kind, "ip": ip, "mac": mac,
            "location": location, "status": status, "share": share, "off": off,
        })

    logs, minute = [], 2
    for n in range(160):
        kind, status, text = rng.choice(LOG_KINDS)
        d = rng.choice([x for x in devices if x["ip"]] if "{ip}" in text else devices)
        logs.append({
            "id": f"EVT-{10480 - n}", "type": kind, "status": status, "off": minute,
            "text": text.format(d=d["name"], ip=d["ip"]),
        })
        minute += rng.randint(4, 130)

    # Average Mbps by clock hour: quiet nights, a lunch dip, two working peaks.
    shape = [18, 14, 12, 40, 44, 22, 34, 82, 168, 236, 262, 248,
             196, 214, 258, 271, 243, 188, 121, 92, 76, 58, 39, 26]
    hourly = {
        "down": [round(v * rng.uniform(0.93, 1.07), 1) for v in shape],
        "up": [round(v * rng.uniform(0.30, 0.40) + 6, 1) for v in shape],
    }
    # Per-day multipliers, newest first; older days carry slightly less traffic.
    daily = [
        {"down": round((1 - 0.0008 * i) * rng.uniform(0.86, 1.14), 3),
         "up": round((1 - 0.0006 * i) * rng.uniform(0.84, 1.16), 3),
         "latency": round(rng.uniform(17, 26) + (rng.random() < 0.08) * 14, 1),
         "uptime": 100 if rng.random() < 0.72 else round(rng.uniform(99.4, 99.98), 2)}
        for i in range(400)
    ]
    return {
        "subnets": SUBNETS,
        "devices": devices,
        "alerts": [
            {"id": f"a{i}", "level": lv, "title": t, "text": x, "off": o, "read": r}
            for i, (lv, t, x, o, r) in enumerate(ALERTS, 1)
        ],
        "logs": logs,
        "reserved": [
            {"ip": "192.168.10.50", "name": "Future hypervisor"},
            {"ip": "192.168.20.99", "name": "Guest workstation"},
            {"ip": "192.168.30.100", "name": "Event access point"},
            {"ip": "192.168.40.60", "name": "Door controller"},
        ],
        "hourly": hourly,
        "daily": daily,
        "capacity": {"down": 500, "up": 200},
    }
