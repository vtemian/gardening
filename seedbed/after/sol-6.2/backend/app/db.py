import os
from collections.abc import Iterator

from sqlmodel import Session, create_engine

from .models import metadata

engine = create_engine(
    os.getenv("DATABASE_URL", "postgresql+psycopg://uptime:uptime@localhost:5432/uptime"),
    pool_pre_ping=True,
)


def init_db() -> None:
    with engine.begin() as connection:
        metadata.create_all(connection)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
