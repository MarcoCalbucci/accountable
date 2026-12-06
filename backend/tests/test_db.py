import pytest
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

import make
from accountable import db


def test_foreign_keys_are_on(conn):
    with pytest.raises(IntegrityError):
        conn.execute(db.contacts.insert().values(
            name="Nobody", status="lead", organization_id=999, created_at=make.moment(1, 1), updated_at=make.moment(1, 1)
        ))


def test_deleting_an_organization_empties_its_links(conn):
    acme = make.organization(conn)
    make.contact(conn, organization_id=acme.id)
    make.deal(conn, organization_id=acme.id)
    conn.execute(delete(db.organizations))
    assert conn.scalars(select(db.contacts.c.organization_id)).all() == [None]
    assert conn.scalars(select(db.deals.c.organization_id)).all() == [None]


def test_a_failed_transaction_saves_nothing():
    db.create_all()
    with pytest.raises(RuntimeError), db.transaction() as conn:
        make.organization(conn)
        raise RuntimeError
    with db.transaction() as conn:
        assert conn.scalars(select(db.organizations.c.id)).all() == []
