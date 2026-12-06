"""Realistic, made-up data, so every screen looks alive the first time the app starts.

Every date counts back or forward from the day it's loaded. Deals go through the same
functions as in the app, with back-dated times, so the data obeys the same rules.
"""

import calendar
from datetime import date, datetime, time, timedelta
from random import Random
from typing import NamedTuple

from sqlalchemy import Connection

from accountable import clock
from accountable.schemas import ActivityCreate, ContactCreate, DealCreate, DealMove, DealUpdate, OrganizationCreate
from accountable.services import activities, contacts, deals, organizations
from accountable.stages import OPEN_STAGES, STAGES

ACTIVITY_TOTAL = 80

# Name, industry, notes
ORGANIZATIONS = [
    ("Acme Freight", "Logistics", "Runs 140 trucks out of three depots. Renews every December."),
    ("Atlas Machining", "Manufacturing", "Precision parts for pump makers. Finance signs off anything over $50,000."),
    ("Brightwater Health", "Healthcare", "Nine clinics. Any new software needs a data protection review first."),
    ("Copperleaf Foods", "Food and drink", None),
    ("Harbor Cold Storage", "Logistics", "Two cold stores near the port, and a third opening next year."),
    ("Juniper Market", "Retail", "Family-owned grocery chain with six shops."),
    ("Lumen & Pike Architects", "Construction", None),
    ("Meridian Hotels", "Hospitality", "Eleven hotels. The head office decides, but each manager has a say."),
    ("Northwind Logistics", "Logistics", "Came to us from Acme Freight's recommendation."),
    ("Oakridge Academy", "Education", "Buys before the school year starts. Budgets are set in February."),
    ("Pinecrest Builders", "Construction", "Prefers phone calls to email."),
    ("Redstone Ceramics", "Manufacturing", None),
    ("Swiftline Couriers", "Logistics", "Compares us with two other suppliers on every deal."),
    ("Tidewell Energy", "Energy", "Wind and tidal sites along the coast."),
    ("Vela Biotech", "Biotech", "Lab software has to pass their own validation."),
]

# Name, job title, organization, status before any deal is won
CONTACTS = [
    ("Maria Chen", "Operations Director", "Acme Freight", "qualified"),
    ("Jane Park", "Fleet Manager", "Acme Freight", "qualified"),
    ("Owen Hartley", "Finance Manager", "Acme Freight", "lead"),
    ("Victor Lindqvist", "Plant Manager", "Atlas Machining", "qualified"),
    ("Priya Raman", "IT Lead", "Atlas Machining", "qualified"),
    ("Tom Becker", "Purchasing Manager", "Atlas Machining", "lead"),
    ("Dr. Helen Moss", "Medical Director", "Brightwater Health", "qualified"),
    ("Samuel Adeyemi", "Head of IT", "Brightwater Health", "qualified"),
    ("Laura Finch", "Practice Manager", "Brightwater Health", "lead"),
    ("Nadia Rossi", "Head Chef", "Copperleaf Foods", "qualified"),
    ("Ben Whitlock", "Supply Manager", "Copperleaf Foods", "lead"),
    ("Grace Okafor", "Site Manager", "Harbor Cold Storage", "qualified"),
    ("Luis Romero", "Maintenance Lead", "Harbor Cold Storage", "lead"),
    ("Emily Tran", "Owner", "Juniper Market", "qualified"),
    ("Jack Sullivan", "Store Manager", "Juniper Market", "lead"),
    ("Isaac Pike", "Partner", "Lumen & Pike Architects", "qualified"),
    ("Chloe Lumen", "Partner", "Lumen & Pike Architects", "lead"),
    ("Sofia Marchetti", "Group Revenue Manager", "Meridian Hotels", "qualified"),
    ("Daniel Brandt", "Head of Reservations", "Meridian Hotels", "qualified"),
    ("Aisha Karim", "Hotel Manager", "Meridian Hotels", "lead"),
    ("Sam Ortega", "Fleet Director", "Northwind Logistics", "qualified"),
    ("Hannah Weiss", "Depot Manager", "Northwind Logistics", "qualified"),
    ("Peter Novak", "Dispatcher", "Northwind Logistics", "lead"),
    ("Ruth Callahan", "Bursar", "Oakridge Academy", "qualified"),
    ("Martin Lowe", "Network Manager", "Oakridge Academy", "lead"),
    ("Carl Jensen", "Managing Director", "Pinecrest Builders", "qualified"),
    ("Beth Nolan", "Payroll Manager", "Pinecrest Builders", "qualified"),
    ("Diego Alvarez", "Site Supervisor", "Pinecrest Builders", "lead"),
    ("Ingrid Solberg", "Production Manager", "Redstone Ceramics", "qualified"),
    ("Paul Aston", "Kiln Engineer", "Redstone Ceramics", "lead"),
    ("Kevin Doyle", "Operations Manager", "Swiftline Couriers", "qualified"),
    ("Mei Tanaka", "Route Planner", "Swiftline Couriers", "lead"),
    ("Fiona Gallagher", "Reporting Manager", "Tidewell Energy", "qualified"),
    ("Marcus Reed", "Site Engineer", "Tidewell Energy", "lead"),
    ("Dr. Anil Mehta", "Head of Research", "Vela Biotech", "qualified"),
    ("Clara Hoffmann", "Lab Manager", "Vela Biotech", "qualified"),
    ("Joel Simmons", "Quality Lead", "Vela Biotech", "lead"),
    ("Rosa Delgado", "Event Organizer", None, "lead"),
    ("Theo Grant", "Consultant", None, "lead"),
    ("Yusuf Demir", "Founder", None, "lead"),
]


class OpenDeal(NamedTuple):
    stage: str
    name: str
    organization: str | None
    contact: str
    value: int
    closes_in: int  # days from today; below zero means it's late
    moved: int  # days since it reached this stage
    probability: int | None = None  # set by hand
    created_at_stage: str = "new"


# In the order they sit in each column.
OPEN_DEALS = [
    OpenDeal("new", "Fleet telematics pilot", "Northwind Logistics", "Sam Ortega", 24_000, 53, 4),
    OpenDeal("new", "Clinic scheduling suite", "Brightwater Health", "Dr. Helen Moss", 32_000, 87, 6),
    OpenDeal("new", "Warehouse sensors", "Harbor Cold Storage", "Luis Romero", 18_000, 68, 9),
    OpenDeal("new", "Training licenses", "Oakridge Academy", "Ruth Callahan", 14_500, 76, 13),
    OpenDeal("new", "Till upgrade", "Juniper Market", "Jack Sullivan", 9_500, 40, 18),
    OpenDeal("qualified", "Patient portal", "Brightwater Health", "Samuel Adeyemi", 52_000, 82, 5),
    OpenDeal("qualified", "Kiln monitoring", "Redstone Ceramics", "Ingrid Solberg", 46_000, 45, 8),
    OpenDeal("qualified", "Route optimization", "Swiftline Couriers", "Kevin Doyle", 38_000, -5, 21, 15),
    OpenDeal("qualified", "Inventory sync", "Juniper Market", "Emily Tran", 18_000, 34, 12, None, "qualified"),
    OpenDeal("proposal", "ERP connector", "Atlas Machining", "Priya Raman", 64_000, 12, 7),
    OpenDeal("proposal", "Payroll module", "Pinecrest Builders", "Beth Nolan", 45_000, 55, 10, 60),
    OpenDeal("proposal", "Cold chain alerts", "Harbor Cold Storage", "Grace Okafor", 42_000, -9, 19),
    OpenDeal("proposal", "Campus Wi-Fi analytics", "Oakridge Academy", "Martin Lowe", 35_000, 47, 14),
    OpenDeal("negotiation", "Annual renewal", "Acme Freight", "Maria Chen", 78_000, 16, 1),
    OpenDeal("negotiation", "Booking analytics", "Meridian Hotels", "Daniel Brandt", 56_000, -6, 11),
    OpenDeal("negotiation", "Lab data platform", "Vela Biotech", "Clara Hoffmann", 40_000, -16, 24, None, "qualified"),
]


class ClosedDeal(NamedTuple):
    stage: str
    name: str
    organization: str | None
    contact: str
    value: int
    months_ago: int
    day: int
    last_open_stage: str = "negotiation"


# Newest first, the order they sit in their columns.
CLOSED_DEALS = [
    ClosedDeal("won", "Booking engine", "Meridian Hotels", "Sofia Marchetti", 48_000, 0, 2),
    ClosedDeal("won", "Warehouse WMS", "Atlas Machining", "Victor Lindqvist", 41_500, 1, 24),
    ClosedDeal("won", "Depot access control", "Northwind Logistics", "Hannah Weiss", 12_000, 1, 17),
    ClosedDeal("won", "Site survey tool", "Pinecrest Builders", "Carl Jensen", 21_000, 1, 10),
    ClosedDeal("won", "Fleet tracking", "Acme Freight", "Jane Park", 39_000, 2, 28),
    ClosedDeal("won", "Menu planning tool", "Copperleaf Foods", "Nadia Rossi", 28_000, 2, 9),
    ClosedDeal("won", "Energy reporting", "Tidewell Energy", "Fiona Gallagher", 41_000, 3, 17),
    ClosedDeal("won", "Staff rota app", "Brightwater Health", "Samuel Adeyemi", 30_500, 4, 21),
    ClosedDeal("won", "Drawing archive", "Lumen & Pike Architects", "Isaac Pike", 22_000, 4, 6),
    ClosedDeal("won", "Sample tracking", "Vela Biotech", "Dr. Anil Mehta", 38_000, 5, 14),
    ClosedDeal("lost", "Fleet GPS", "Swiftline Couriers", "Kevin Doyle", 30_000, 0, 3),
    ClosedDeal("lost", "Analytics add-on", "Redstone Ceramics", "Ingrid Solberg", 22_000, 2, 14, "proposal"),
    ClosedDeal("lost", "Student records", "Oakridge Academy", "Ruth Callahan", 48_000, 3, 23, "qualified"),
    ClosedDeal("lost", "Event booking site", None, "Rosa Delgado", 18_000, 5, 22, "proposal"),
]


class Logged(NamedTuple):
    type: str
    description: str
    days_ago: int
    deal: str | None = None
    contact: str | None = None
    follow_up_in: int | None = None  # days from today
    done: bool = False


ACTIVITIES = [
    Logged("email", "Send the revised quote", 14, "Cold chain alerts", follow_up_in=-9),
    Logged("call", "Call back about the legal review", 10, "Lab data platform", follow_up_in=-4),
    Logged("email", "Email the onboarding plan", 6, contact="Jane Park", follow_up_in=-1),
    Logged("call", "Confirm the pilot scope", 3, "Fleet telematics pilot", follow_up_in=0),
    Logged("note", "Prepare the demo for their finance team", 4, "Patient portal", follow_up_in=2),
    Logged("call", "Check the budget sign-off", 2, "Annual renewal", "Maria Chen", follow_up_in=4),
    Logged("email", "Send the case study", 5, contact="Sam Ortega", follow_up_in=9),
    Logged("note", "Ask about the third cold store", 8, contact="Grace Okafor", follow_up_in=24),
    Logged("call", "Catch up before budgets are set", 12, "Training licenses", follow_up_in=45),
    Logged("email", "Sent the security questionnaire", 15, "ERP connector", follow_up_in=-8, done=True),
    Logged("call", "Booked the site visit", 20, "Payroll module", "Beth Nolan", follow_up_in=-12, done=True),
    Logged("email", "Shared two references", 26, "Booking analytics", follow_up_in=-18, done=True),
    Logged("note", "Find out who signs the contract", 9, "Kiln monitoring", follow_up_in=-3, done=True),
    Logged("call", "Talked through the rollout dates", 1, contact="Maria Chen"),
    Logged("email", "Sent the pricing summary", 2, "Kiln monitoring"),
    Logged("note", "Budget approved for the first quarter", 5, "Payroll module"),
]

DEAL_ACTIVITIES = [
    ("call", "First call. They want to replace two old systems with one"),
    ("call", "Went through their questions about setup and training"),
    ("call", "Talked about price. They asked for yearly billing"),
    ("call", "Checked who else needs to agree to this"),
    ("call", "Left a voicemail, then spoke to them in the afternoon"),
    ("email", "Sent the product overview"),
    ("email", "Sent the notes from our meeting"),
    ("email", "Shared the proposal and a timeline"),
    ("email", "Answered their questions about data storage"),
    ("email", "Sent dates for the demo"),
    ("note", "The demo went well. The team liked the reports"),
    ("note", "They are comparing us with one other supplier"),
    ("note", "Needs to be live before their busy season"),
    ("note", "Their IT team wants to test it for two weeks"),
]
CONTACT_ACTIVITIES = [
    ("call", "Introductory call. Open to hearing more next quarter"),
    ("email", "Sent a short introduction and our brochure"),
    ("note", "Met at the regional trade fair"),
    ("note", "Prefers to be contacted in the morning"),
    ("email", "Invited them to the spring webinar"),
]


def _date_in_month(today: date, months_ago: int, day: int) -> date:
    """A day of an earlier month. In this month, never later than today."""
    first = clock.add_months(today.replace(day=1), -months_ago)
    last_day = today.day if months_ago == 0 else calendar.monthrange(first.year, first.month)[1]
    return first.replace(day=min(day, last_day))


class _Loader:
    def __init__(self, conn: Connection, today: date) -> None:
        self.conn = conn
        self.today = today
        self.random = Random(20261206)
        self.organization_ids: dict[str | None, int | None] = {None: None}
        self.contact_ids: dict[str | None, int | None] = {None: None}
        self.logged = 0
        self.deal_ids: dict[str | None, int | None] = {None: None}

    def during(self, day: date) -> datetime:
        """A time in that working day. Today it's just after midnight, so it's always in the past."""
        if day >= self.today:
            return clock.from_local(datetime.combine(self.today, time(0, 1)))
        return clock.from_local(datetime.combine(day, time(self.random.randint(9, 17), self.random.randint(0, 59))))

    def days_ago(self, days: int) -> date:
        return self.today - timedelta(days=days)

    def add_organizations(self) -> None:
        for name, industry, notes in ORGANIZATIONS:
            website = "".join(letter for letter in name.lower() if letter.isalnum()) + ".example"
            created = self.during(self.days_ago(self.random.randint(300, 500)))
            data = OrganizationCreate(name=name, website=website, industry=industry, notes=notes)
            self.organization_ids[name] = organizations.create(self.conn, data, created).id

    def add_contacts(self) -> None:
        for number, (name, job_title, organization, status) in enumerate(CONTACTS):
            company = organization or f"{name.split()[-1]} mail"
            domain = "".join(letter for letter in company.lower() if letter.isalnum()) + ".example"
            data = ContactCreate(
                name=name,
                email=".".join(name.removeprefix("Dr. ").lower().split()) + f"@{domain}",
                phone=f"(555) 010-{1100 + number * 37}",
                job_title=job_title,
                organization_id=self.organization_ids[organization],
                status=status,
            )
            created = self.during(self.days_ago(self.random.randint(260, 299)))
            self.contact_ids[name] = contacts.create(self.conn, data, created).id

    def add_deal(self, deal: OpenDeal | ClosedDeal, path: list[str], reached: date, close_date: date) -> None:
        """Create a deal at the first stage of its path and take it along, arriving on a given day."""
        dates = [reached]
        for _ in path[1:]:
            dates.insert(0, dates[0] - timedelta(days=self.random.randint(8, 17)))
        data = DealCreate(
            name=deal.name,
            organization_id=self.organization_ids[deal.organization],
            main_contact_id=self.contact_ids[deal.contact],
            stage=path[0],
            value=deal.value,
            close_date=close_date,
        )
        deal_id = deals.create(self.conn, data, self.during(dates[0])).id
        self.deal_ids[deal.name] = deal_id
        for stage, day in zip(path[1:], dates[1:], strict=True):
            deals.change_stage(self.conn, deal_id, stage, at=self.during(day))
        self.add_deal_activities(deal.name, dates[0], reached)

    def add_deals(self) -> None:
        for deal in CLOSED_DEALS:
            closed = _date_in_month(self.today, deal.months_ago, deal.day)
            path = [*OPEN_STAGES[: OPEN_STAGES.index(deal.last_open_stage) + 1], deal.stage]
            self.add_deal(deal, path, closed, closed)
        for deal in OPEN_DEALS:
            path = list(OPEN_STAGES[OPEN_STAGES.index(deal.created_at_stage) : OPEN_STAGES.index(deal.stage) + 1])
            self.add_deal(deal, path, self.days_ago(deal.moved), self.today + timedelta(days=deal.closes_in))
            if deal.probability is not None:
                by_hand = DealUpdate(probability=deal.probability)
                deals.change(self.conn, self.deal_ids[deal.name], by_hand, self.during(self.days_ago(1)))

    def order_columns(self) -> None:
        listed = [*OPEN_DEALS, *CLOSED_DEALS]
        for stage in STAGES:
            for index, deal in enumerate(deal for deal in listed if deal.stage == stage.key):
                deals.move(self.conn, self.deal_ids[deal.name], DealMove(stage=stage.key, index=index))

    def log(self, kind: str, description: str, day: date, **values) -> None:
        at = self.during(day)
        data = ActivityCreate(type=kind, description=description, occurred_at=at, **values)
        activities.create(self.conn, data, at)

    def add_deal_activities(self, name: str, start: date, reached: date) -> None:
        end = min(reached, self.days_ago(3))
        for kind, description in self.random.sample(DEAL_ACTIVITIES, 2 if end > start else 1):
            day = start + timedelta(days=self.random.randint(0, max((end - start).days, 0)))
            self.log(kind, description, day, deal_id=self.deal_ids[name])
            self.logged += 1

    def add_activities(self) -> None:
        for item in ACTIVITIES:
            follow_up = None if item.follow_up_in is None else self.today + timedelta(days=item.follow_up_in)
            self.log(
                item.type,
                item.description,
                self.days_ago(item.days_ago),
                deal_id=self.deal_ids[item.deal],
                contact_id=self.contact_ids[item.contact],
                follow_up_date=follow_up,
                follow_up_done=item.done,
            )
        leads = [name for name, _, _, status in CONTACTS if status == "lead"]
        for name in self.random.sample(leads, ACTIVITY_TOTAL - self.logged - len(ACTIVITIES)):
            kind, description = self.random.choice(CONTACT_ACTIVITIES)
            day = self.days_ago(self.random.randint(7, 120))
            self.log(kind, description, day, contact_id=self.contact_ids[name])


def load(conn: Connection, today: date) -> None:
    """Fill an empty database."""
    loader = _Loader(conn, today)
    loader.add_organizations()
    loader.add_contacts()
    loader.add_deals()
    loader.order_columns()
    loader.add_activities()
