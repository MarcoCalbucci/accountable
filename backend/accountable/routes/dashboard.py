from fastapi import APIRouter

from accountable.db import transaction
from accountable.schemas import Dashboard
from accountable.services import dashboard

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("")
def get_dashboard() -> Dashboard:
    with transaction() as conn:
        return dashboard.get(conn)
