"""The shape of every request and response."""

import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, PlainSerializer

from accountable import clock
from accountable.stages import StageKey

ContactStatus = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]

MAX_ID = 2**63 - 1


def _blank_to_none(value: object) -> object:
    return None if isinstance(value, str) and not value.strip() else value


def _check_email(value: str | None) -> str | None:
    if value is not None and not re.fullmatch(r"[^@\s]+@[^@\s.]+(\.[^@\s.]+)+", value):
        raise ValueError("Enter an email address such as name@company.com.")
    return value


def _check_year[T: (date, datetime)](value: T) -> T:
    if not 2000 <= value.year <= 2100:
        raise ValueError("Enter a year between 2000 and 2100.")
    return value


RequiredText = Annotated[str, Field(min_length=1, max_length=200)]
OptionalText = Annotated[Annotated[str, Field(max_length=200)] | None, BeforeValidator(_blank_to_none)]
LongText = Annotated[str, Field(min_length=1, max_length=10_000)]
OptionalLongText = Annotated[Annotated[str, Field(max_length=10_000)] | None, BeforeValidator(_blank_to_none)]
Email = Annotated[OptionalText, AfterValidator(_check_email)]
Value = Annotated[int, Field(ge=0, le=999_999_999_999)]
Probability = Annotated[int, Field(ge=0, le=100)]
LinkId = Annotated[int, Field(ge=1, le=MAX_ID)]
CalendarDate = Annotated[date, AfterValidator(_check_year)]

# In: a time without an offset is in the app's time zone. Out: always with the app's offset, so
# the date and time written in it are the ones to show, whatever the browser's time zone.
TimeIn = Annotated[datetime, AfterValidator(_check_year), AfterValidator(clock.from_local)]
TimeOut = Annotated[datetime, PlainSerializer(lambda value: clock.to_local(value).isoformat(), return_type=str)]


class Input(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


# In the Update models every field can be left out. The required ones can't be emptied: their
# None default only stands for "not sent", and sending null is refused.


class OrganizationCreate(Input):
    name: RequiredText
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalLongText = None


class OrganizationUpdate(OrganizationCreate):
    name: RequiredText = None  # type: ignore[assignment]


class ContactCreate(Input):
    name: RequiredText
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: LinkId | None = None
    status: ContactStatus = "lead"


class ContactUpdate(ContactCreate):
    name: RequiredText = None  # type: ignore[assignment]


class DealCreate(Input):
    name: RequiredText
    organization_id: LinkId | None = None
    main_contact_id: LinkId | None = None
    stage: StageKey = "new"
    value: Value
    probability: Probability | None = None
    close_date: CalendarDate | None = None


class DealUpdate(DealCreate):
    name: RequiredText = None  # type: ignore[assignment]
    value: Value = None  # type: ignore[assignment]
    probability: Probability = None  # type: ignore[assignment]


class DealMove(Input):
    stage: StageKey
    index: Annotated[int, Field(ge=0)]


class ActivityCreate(Input):
    # The service checks that there's a contact or a deal, since an update can break that too.

    type: ActivityType = "note"
    description: LongText
    contact_id: LinkId | None = None
    deal_id: LinkId | None = None
    occurred_at: TimeIn | None = None
    follow_up_date: CalendarDate | None = None
    follow_up_done: bool = False


class ActivityUpdate(Input):
    type: ActivityType = None  # type: ignore[assignment]
    description: LongText = None  # type: ignore[assignment]
    contact_id: LinkId | None = None
    deal_id: LinkId | None = None
    occurred_at: TimeIn = None  # type: ignore[assignment]
    follow_up_date: CalendarDate | None = None
    follow_up_done: bool = False


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value: int
    won_value: int
    created_at: TimeOut
    updated_at: TimeOut


class Contact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: ContactStatus
    created_at: TimeOut
    updated_at: TimeOut


class Deal(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    main_contact_id: int | None
    main_contact_name: str | None
    stage: StageKey
    value: int
    probability: int
    set_by_hand: bool
    expected_revenue: int
    close_date: date | None
    days_late: int
    recently_closed: bool
    position: int
    created_at: TimeOut
    updated_at: TimeOut


class DealChanged(Deal):
    """A deal after a change, with what the change set off."""

    stage_changed: bool
    new_customer: str | None


class OrganizationDetail(Organization):
    contacts: list[Contact]
    deals: list[Deal]


class ContactDetail(Contact):
    deals: list[Deal]


class ContactCounts(BaseModel):
    all: int
    lead: int
    qualified: int
    customer: int


class ContactList(BaseModel):
    items: list[Contact]
    counts: ContactCounts


class DeleteKept(BaseModel):
    contacts: int = 0
    deals: int = 0
    activities: int = 0


class DeleteRemoved(BaseModel):
    activities: int = 0
    stage_changes: int = 0


class DeleteEffect(BaseModel):
    """What deleting a record does to the records linked to it."""

    name: str
    kept: DeleteKept
    deleted: DeleteRemoved


class RecordLink(BaseModel):
    id: int
    name: str


class TimelineEntry(BaseModel):
    id: int
    type: Literal["note", "call", "email", "stage_change"]
    description: str
    at: TimeOut
    contact: RecordLink | None
    deal: RecordLink | None
    follow_up_date: date | None = None
    follow_up_done: bool = False
    follow_up_days_late: int = 0


class OpenStageTotal(BaseModel):
    stage: StageKey
    count: int
    value: int
    share: int


class OpenPipeline(BaseModel):
    count: int
    value: int
    expected_revenue: int
    late_count: int
    late_value: int
    stages: list[OpenStageTotal]


class MonthTotal(BaseModel):
    month: date
    revenue: int
    won: int
    lost: int


class FunnelStep(BaseModel):
    stage: StageKey
    count: int
    value: int
    share: int | None


class FollowUps(BaseModel):
    overdue: list[TimelineEntry]
    due_soon: list[TimelineEntry]


class Dashboard(BaseModel):
    today: date
    won_this_month: int
    change_from_last_month: int
    won_value: int
    won_count: int
    lost_count: int
    open_pipeline: OpenPipeline
    months: list[MonthTotal]
    funnel: list[FunnelStep]
    recent_activity: list[TimelineEntry]
    follow_ups: FollowUps


class StageInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    key: StageKey
    name: str
    probability: int
    open: bool


class Meta(BaseModel):
    today: date
    now: TimeOut
    stages: list[StageInfo]
