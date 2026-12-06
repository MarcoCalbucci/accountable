from typing import Annotated

from fastapi import Path

from accountable.schemas import MAX_ID

RecordId = Annotated[int, Path(ge=1, le=MAX_ID)]
