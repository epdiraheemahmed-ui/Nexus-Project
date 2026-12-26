"""Single registry of every page: drives URLs, sidebar, page heads and export."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Page:
    slug: str
    title: str
    icon: str = ""
    intro: str = ""
    scripts: tuple = ()
    nav: str = ""  # sidebar label; empty means the page is not in the sidebar

    @property
    def href(self):
        return f"{self.slug}.html"

    @property
    def template(self):
        return f"pages/{self.slug}.html"


PAGES = [
    Page("index", "Sign in"),
    Page("register", "Create account"),
    Page("dashboard", "Overview", "layout-dashboard",
         "Health, throughput and alerts across the whole network.",
         ("dashboard",), "Overview"),
    Page("devices", "Network Devices", "server",
         "Add, edit and inspect every device on the network.",
         ("devices",), "Network Devices"),
    Page("monitoring", "Live Monitoring", "activity",
         "Speed, latency and packet loss, refreshed continuously.",
         ("monitoring",), "Live Monitoring"),
    Page("alerts", "Alerts & Notifications", "bell",
         "What needs attention, and what has recovered.",
         ("alerts",), "Alerts & Notifications"),
    Page("ip-management", "IP Management", "network",
         "Address assignments, reservations and subnet capacity.",
         ("ip-management",), "IP Management"),
    Page("logs", "System Logs", "scroll-text",
         "Every recorded event, searchable and exportable.",
         ("logs",), "System Logs"),
    Page("analytics", "Reports & Analytics", "chart-column",
         "Usage trends, device activity and performance reports.",
         ("analytics",), "Reports & Analytics"),
    Page("profile", "User Profile", "user",
         "Your account details and recent activity.",
         ("account",), "User Profile"),
    Page("settings", "Settings", "settings",
         "Appearance, motion, notifications and demo data.",
         ("account",), "Settings"),
    Page("404", "Page not found"),
]

BY_SLUG = {p.slug: p for p in PAGES}
NAV = [p for p in PAGES if p.nav]
