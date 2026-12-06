"""The FastAPI app. Every route is under /api."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from accountable import db, seed
from accountable.errors import InvalidFields, NotFound
from accountable.routes import activities, contacts, dashboard, deals, meta, organizations


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    db.create_all()
    seed.fill_if_new()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url="/api/openapi.json")

api = APIRouter(prefix="/api")
for area in (organizations, contacts, deals, activities, dashboard, meta):
    api.include_router(area.router)
app.include_router(api)


def _message(error: dict) -> str:
    """A validation error in plain words."""
    context = error.get("ctx", {})
    match error["type"]:
        case "missing" | "string_too_short":
            return "This is required."
        case "string_too_long":
            return f"Keep this to {context['max_length']:,} characters or fewer."
        case "greater_than_equal":
            return f"Enter {context['ge']:,} or more."
        case "less_than_equal":
            return f"Enter {context['le']:,} or less."
        case "int_type" | "int_parsing" | "int_from_float" | "int_parsing_size":
            return "Enter a whole number."
        case "value_error":
            return str(context["error"])
        case "literal_error":
            return "Choose one of the options."
        case kind if kind.startswith("date"):
            return "Enter a valid date."
    return error["msg"]


def _invalid(fields: dict[str, str]) -> JSONResponse:
    return JSONResponse({"detail": "Check the highlighted fields.", "fields": fields}, status_code=422)


@app.exception_handler(RequestValidationError)
async def on_validation_error(_request: Request, error: RequestValidationError) -> JSONResponse:
    # Each error's "loc" says where it was found, such as ("body", "name").
    return _invalid({str(item["loc"][1] if len(item["loc"]) > 1 else "form"): _message(item) for item in error.errors()})


@app.exception_handler(InvalidFields)
async def on_invalid_fields(_request: Request, error: InvalidFields) -> JSONResponse:
    return _invalid(error.fields)


@app.exception_handler(NotFound)
async def on_not_found(_request: Request, error: NotFound) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=404)
