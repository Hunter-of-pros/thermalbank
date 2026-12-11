"""Database session configuration scaffold (owned by Member 2)."""

import os

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+psycopg://thermalbank:thermalbank@localhost:5432/thermalbank",
)
