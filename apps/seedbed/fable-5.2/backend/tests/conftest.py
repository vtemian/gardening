import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from app import db, models  # noqa: F401
from app.main import app

# In-memory SQLite by default. Set TEST_DATABASE_URL to run against another
# database, e.g. PostgreSQL. All tables in it are dropped: never point it at
# a database whose data you want to keep.
TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")


@pytest.fixture
def engine(monkeypatch):
    if TEST_DATABASE_URL:
        engine = create_engine(TEST_DATABASE_URL)
    else:
        engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
    SQLModel.metadata.drop_all(engine)
    SQLModel.metadata.create_all(engine)
    monkeypatch.setattr(db, "engine", engine)  # used by the Celery tasks
    yield engine
    SQLModel.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def session(engine):
    with Session(engine) as session:
        yield session


@pytest.fixture
def client(engine):
    def get_session():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[db.get_session] = get_session
    # Not used as a context manager: the lifespan (which creates the tables
    # in the real database) must not run.
    yield TestClient(app)
    app.dependency_overrides.clear()
