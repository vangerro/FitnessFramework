from datetime import date, timedelta
from decimal import Decimal

from fastapi.testclient import TestClient


def register_user(client: TestClient, *, email: str, password: str) -> dict:
    resp = client.post(
        "/auth/register",
        json={"email": email, "password": password},
    )
    assert resp.status_code == 200
    return resp.json()


def login_user(client: TestClient, *, email: str, password: str) -> str:
    resp = client.post(
        "/auth/login",
        json={"email": email, "password": password},
    )
    assert resp.status_code == 200
    return resp.json()["access_token"]


def auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_add_measurement_and_fetch(client):
    register_user(client, email="m@example.com", password="123456")
    token = login_user(client, email="m@example.com", password="123456")

    client.post(
        "/measurements",
        headers=auth_headers(token),
        json={
            "chest": "100.0",
            "waist": "80.0",
            "arms": "30.0",
            "date": "2026-03-01",
        },
    )
    client.post(
        "/measurements",
        headers=auth_headers(token),
        json={
            "chest": "101.0",
            "waist": "79.0",
            "arms": "30.5",
            "date": "2026-03-15",
        },
    )

    resp = client.get("/measurements", headers=auth_headers(token))
    assert resp.status_code == 200
    data = resp.json()
    assert [m["date"] for m in data] == ["2026-03-01", "2026-03-15"]
    assert Decimal(str(data[0]["chest"])) == Decimal("100.0")


def test_measurement_fields_are_optional(client):
    register_user(client, email="partial@example.com", password="123456")
    token = login_user(client, email="partial@example.com", password="123456")

    created = client.post(
        "/measurements",
        headers=auth_headers(token),
        json={"shoulder": "120", "calves": "38.5", "date": "2026-04-01"},
    )
    assert created.status_code == 200
    body = created.json()
    assert body["chest"] is None
    assert body["waist"] is None
    assert body["arms"] is None
    assert Decimal(str(body["shoulder"])) == Decimal("120")
    assert Decimal(str(body["calves"])) == Decimal("38.5")

    empty = client.post(
        "/measurements",
        headers=auth_headers(token),
        json={"date": "2026-04-02"},
    )
    assert empty.status_code == 422


def test_update_measurement(client):
    register_user(client, email="editm@example.com", password="123456")
    token = login_user(client, email="editm@example.com", password="123456")
    created = client.post(
        "/measurements",
        headers=auth_headers(token),
        json={"legs": "55", "waist": "80", "date": "2026-04-03"},
    ).json()

    updated = client.put(
        f"/measurements/{created['id']}",
        headers=auth_headers(token),
        json={"legs": "56.5", "chest": "100", "date": "2026-04-04"},
    )
    assert updated.status_code == 200
    body = updated.json()
    assert Decimal(str(body["legs"])) == Decimal("56.5")
    assert Decimal(str(body["chest"])) == Decimal("100")
    assert body["waist"] is None
    assert body["date"] == "2026-04-04"


def test_delete_measurement(client):
    register_user(client, email="delm@example.com", password="123456")
    token = login_user(client, email="delm@example.com", password="123456")
    other = login_user(
        client,
        email=register_user(client, email="delm2@example.com", password="123456")["email"],
        password="123456",
    )
    created = client.post(
        "/measurements",
        headers=auth_headers(token),
        json={"legs": "55", "date": "2026-04-03"},
    ).json()

    assert (
        client.delete(f"/measurements/{created['id']}", headers=auth_headers(other)).status_code
        == 404
    )
    deleted = client.delete(
        f"/measurements/{created['id']}", headers=auth_headers(token)
    )
    assert deleted.status_code == 204
    listed = client.get("/measurements", headers=auth_headers(token))
    assert listed.json() == []


def test_measurement_date_cannot_be_in_the_future(client):
    register_user(client, email="futurem@example.com", password="123456")
    token = login_user(client, email="futurem@example.com", password="123456")
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    created = client.post(
        "/measurements",
        headers=auth_headers(token),
        json={"waist": "80", "date": tomorrow},
    )
    assert created.status_code == 422


def test_measurements_require_auth(client):
    resp = client.get("/measurements")
    assert resp.status_code == 401

