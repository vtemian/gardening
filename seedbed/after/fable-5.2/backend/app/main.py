from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import api, db, models


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    models.TABLES.create_all(db.engine)
    yield


app = FastAPI(title="Uptime Monitor", lifespan=lifespan)
app.include_router(api.public)
app.include_router(api.admin)
