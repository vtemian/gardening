from collections.abc import Iterator

from sqlmodel import Session, SQLModel, create_engine

from app import config

engine = create_engine(config.DATABASE_URL, pool_pre_ping=True)


def init_db() -> None:
    from app import models  # noqa: F401  (registers the tables)

    SQLModel.metadata.create_all(engine)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
