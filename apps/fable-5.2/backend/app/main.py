from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import api, db


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()
    yield


app = FastAPI(title="Uptime Monitor", lifespan=lifespan)
app.include_router(api.public)
app.include_router(api.admin)
