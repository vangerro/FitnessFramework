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


def test_add_weight_and_fetch_sorted(client):
    register_user(client, email="wt@example.com", password="123456")
    token = login_user(client, email="wt@example.com", password="123456")

    client.post(
        "/weight",
        headers=auth_headers(token),
        json={"weight": "80.00", "date": "2026-03-20"},
    )
    client.post(
        "/weight",
        headers=auth_headers(token),
        json={"weight": "79.50", "date": "2026-03-18"},
    )
    client.post(
        "/weight",
        headers=auth_headers(token),
        json={"weight": "81.00", "date": "2026-03-25"},
    )

    resp = client.get("/weight", headers=auth_headers(token))
    assert resp.status_code == 200
    data = resp.json()
    assert [w["date"] for w in data] == ["2026-03-18", "2026-03-20", "2026-03-25"]
    assert Decimal(str(data[0]["weight"])) == Decimal("79.50")


def test_update_weight(client):
    register_user(client, email="editwt@example.com", password="123456")
    token = login_user(client, email="editwt@example.com", password="123456")
    created = client.post(
        "/weight",
        headers=auth_headers(token),
        json={"weight": "80.00", "date": "2026-03-20"},
    ).json()

    updated = client.put(
        f"/weight/{created['id']}",
        headers=auth_headers(token),
        json={"weight": "79.25", "date": "2026-03-21"},
    )
    assert updated.status_code == 200
    assert Decimal(str(updated.json()["weight"])) == Decimal("79.25")
    assert updated.json()["date"] == "2026-03-21"

    listed = client.get("/weight", headers=auth_headers(token))
    assert Decimal(str(listed.json()[0]["weight"])) == Decimal("79.25")


def test_delete_weight(client):
    register_user(client, email="delwt@example.com", password="123456")
    token = login_user(client, email="delwt@example.com", password="123456")
    created = client.post(
        "/weight",
        headers=auth_headers(token),
        json={"weight": "80.00", "date": "2026-03-20"},
    ).json()

    deleted = client.delete(f"/weight/{created['id']}", headers=auth_headers(token))
    assert deleted.status_code == 204
    listed = client.get("/weight", headers=auth_headers(token))
    assert listed.json() == []

    missing = client.delete(f"/weight/{created['id']}", headers=auth_headers(token))
    assert missing.status_code == 404


def test_weight_date_cannot_be_in_the_future(client):
    register_user(client, email="futurewt@example.com", password="123456")
    token = login_user(client, email="futurewt@example.com", password="123456")
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    created = client.post(
        "/weight",
        headers=auth_headers(token),
        json={"weight": "80.00", "date": tomorrow},
    )
    assert created.status_code == 422


def test_weight_requires_auth(client):
    register_user(client, email="noauthwt@example.com", password="123456")
    resp = client.get("/weight")
    assert resp.status_code == 401

