#!/usr/bin/env python
"""Django command-line utility for NEXUS NETWORK MONITOR."""
import os
import sys

if __name__ == "__main__":
    sys.dont_write_bytecode = True  # keeps __pycache__ folders out of the project
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "nexus.settings")
    from django.core.management import execute_from_command_line

    execute_from_command_line(sys.argv)
