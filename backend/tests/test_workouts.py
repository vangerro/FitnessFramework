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


def workout_payload(*, name: str, date: str) -> dict:
    return {
        "name": name,
        "date": date,
        "exercises": [
            {
                "name": "Squat",
                "sets": [
                    {"reps": 5, "weight": "100"},
                    {"reps": 5, "weight": "105"},
                ],
            }
        ],
    }


def test_create_workout(client):
    register_user(client, email="w@example.com", password="123456")
    token = login_user(client, email="w@example.com", password="123456")

    resp = client.post(
        "/workouts",
        headers=auth_headers(token),
        json=workout_payload(name="Leg Day", date="2026-03-25"),
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["name"] == "Leg Day"
    assert data["date"] == "2026-03-25"
    assert "id" in data
    assert data["exercises"][0]["name"] == "Squat"
    assert [item["reps"] for item in data["exercises"][0]["sets"]] == [5, 5]
    assert float(data["exercises"][0]["sets"][1]["weight"]) == 105.0


def test_workouts_require_auth(client):
    register_user(client, email="authz@example.com", password="123456")
    resp = client.get("/workouts")
    assert resp.status_code == 401


def test_fetch_workouts_for_current_user(client):
    register_user(client, email="list@example.com", password="123456")
    token = login_user(client, email="list@example.com", password="123456")

    client.post(
        "/workouts",
        headers=auth_headers(token),
        json=workout_payload(name="Workout A", date="2026-03-20"),
    )
    client.post(
        "/workouts",
        headers=auth_headers(token),
        json=workout_payload(name="Workout B", date="2026-03-25"),
    )

    resp = client.get("/workouts", headers=auth_headers(token))
    assert resp.status_code == 200
    data = resp.json()
    assert [w["name"] for w in data] == ["Workout A", "Workout B"]


def test_delete_workout(client):
    register_user(client, email="del@example.com", password="123456")
    token = login_user(client, email="del@example.com", password="123456")

    created = client.post(
        "/workouts",
        headers=auth_headers(token),
        json=workout_payload(name="Delete Me", date="2026-03-25"),
    ).json()

    resp = client.delete(
        f"/workouts/{created['id']}",
        headers=auth_headers(token),
    )
    assert resp.status_code == 204

    resp = client.get(f"/workouts/{created['id']}", headers=auth_headers(token))
    assert resp.status_code == 404


def test_workout_access_other_user_returns_404(client):
    register_user(client, email="u1@example.com", password="123456")
    register_user(client, email="u2@example.com", password="123456")
    token1 = login_user(client, email="u1@example.com", password="123456")
    token2 = login_user(client, email="u2@example.com", password="123456")

    created = client.post(
        "/workouts",
        headers=auth_headers(token1),
        json=workout_payload(name="Secret Workout", date="2026-03-25"),
    ).json()

    resp = client.get(f"/workouts/{created['id']}", headers=auth_headers(token2))
    assert resp.status_code == 404


def test_workout_requires_logged_sets(client):
    register_user(client, email="empty@example.com", password="123456")
    token = login_user(client, email="empty@example.com", password="123456")

    resp = client.post(
        "/workouts",
        headers=auth_headers(token),
        json={"name": "Empty", "date": "2026-03-25", "exercises": []},
    )
    assert resp.status_code == 422


def test_workout_generation_is_not_available(client):
    register_user(client, email="generate@example.com", password="123456")
    token = login_user(client, email="generate@example.com", password="123456")

    response = client.post(
        "/workouts/generate",
        headers=auth_headers(token),
        json={
            "days": 3,
            "focus": ["balanced"],
            "periodization": "hypertrophy",
            "experience_level": "intermediate",
        },
    )
    assert response.status_code == 405
