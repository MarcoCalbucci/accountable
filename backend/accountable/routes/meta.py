from fastapi import APIRouter
from sqlalchemy import select

from accountable import clock
from accountable.db import app_state, transaction
from accountable.schemas import Meta, StageInfo
from accountable.stages import STAGES

router = APIRouter(tags=["meta"])


@router.get("/health")
def health() -> dict[str, str]:
    """Answers once the database is ready."""
    with transaction() as conn:
        conn.execute(select(app_state.c.key).limit(1))
    return {"status": "ok"}


@router.get("/meta")
def get_meta() -> Meta:
    return Meta(today=clock.today(), now=clock.now(), stages=[StageInfo.model_validate(stage) for stage in STAGES])
