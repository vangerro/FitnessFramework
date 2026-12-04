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


def test_logged_workout_keeps_exercise_sets(client: TestClient):
    register_user(client, email="ex@example.com", password="123456")
    token = login_user(client, email="ex@example.com", password="123456")

    created = client.post(
        "/workouts",
        headers=auth_headers(token),
        json={
            "name": "Upper Body",
            "date": "2026-03-25",
            "exercises": [
                {
                    "name": "Bench Press",
                    "sets": [
                        {"reps": 10, "weight": "72.50"},
                        {"reps": 8, "weight": "75"},
                    ],
                }
            ],
        },
    )
    assert created.status_code == 200
    workout_id = created.json()["id"]

    resp = client.get(
        f"/workouts/{workout_id}",
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    detail = resp.json()
    assert detail["id"] == workout_id
    assert len(detail["exercises"]) == 1
    exercise = detail["exercises"][0]
    assert exercise["name"] == "Bench Press"
    assert [item["set_number"] for item in exercise["sets"]] == [1, 2]
    assert Decimal(str(exercise["sets"][0]["weight"])) == Decimal("72.50")
    assert exercise["sets"][1]["reps"] == 8
