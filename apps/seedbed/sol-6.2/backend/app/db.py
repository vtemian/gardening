import os

from sqlmodel import Session, SQLModel, create_engine

from . import models  # Register table metadata before creating the schema.

engine = create_engine(
    os.getenv("DATABASE_URL", "postgresql+psycopg://uptime:uptime@localhost:5432/uptime"),
    pool_pre_ping=True,
)


def init_db():
    SQLModel.metadata.create_all(engine)


def get_session():
    with Session(engine) as session:
        yield session
