from collections.abc import Iterator

from sqlmodel import Session, create_engine

from app import config

engine = create_engine(config.DATABASE_URL, pool_pre_ping=True)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
