#!/usr/bin/env python
"""Django's command-line utility for administrative tasks."""
import os
import sys


def main():
    """Run administrative tasks."""
    # Ensure correct virtual environment if started with wrong system python
    venv_python = os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        'my_env',
        'Scripts',
        'python.exe'
    )
    if os.path.exists(venv_python) and os.path.normcase(sys.executable) != os.path.normcase(venv_python):
        try:
            import rest_framework  # noqa: F401
        except ImportError:
            import subprocess
            res = subprocess.call([venv_python] + sys.argv)
            sys.exit(res)

    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Couldn't import Django. Are you sure it's installed and "
            "available on your PYTHONPATH environment variable? Did you "
            "forget to activate a virtual environment?"
        ) from exc
    execute_from_command_line(sys.argv)


if __name__ == '__main__':
    main()
