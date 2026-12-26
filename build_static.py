"""One-step build: renders the Django templates and fills the NETLIFY-READY folder.

    python build_static.py

Equivalent to `python manage.py export_static`.
"""
import os
import sys
from pathlib import Path

if __name__ == "__main__":
    sys.dont_write_bytecode = True  # keeps __pycache__ folders out of the project
    os.chdir(Path(__file__).resolve().parent)
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "nexus.settings")
    import django
    from django.core.management import call_command

    django.setup()
    call_command("export_static")
