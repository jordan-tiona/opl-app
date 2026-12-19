"""Loads opl-api/.env into the environment.

Several modules read os.environ at import time, so this must be imported
before them. python-dotenv never overrides variables that are already set,
so real environment variables (fly secrets, CI) always win over the file.
"""

from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name('.env'))
