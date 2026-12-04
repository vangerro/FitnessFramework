from datetime import date, timedelta

from fastapi.testclient import TestClient

from tests.test_trainer import register_trainer
from tests.test_workouts import auth_headers, login_user, register_user


def plan_payload() -> dict:
    return {
        "name": "Upper lower",
        "days": [
            {
                "name": "Push",
                "exercises": [
                    {
                        "name": "Bench press",
                        "sets": [
                            {"reps": 8, "weight": "60"},
                            {"reps": 6, "weight": "62.5"},
                        ],
                    }
                ],
            },
            {
                "name": "Pull",
                "exercises": [
                    {
                        "name": "Row",
                        "sets": [{"reps": 10, "weight": "40"}],
                    }
                ],
            },
        ],
    }


def test_create_plan_with_days_and_targets(client: TestClient):
    register_user(client, email="plan@example.com", password="123456")
    token = login_user(client, email="plan@example.com", password="123456")

    created = client.post("/workouts/plans", headers=auth_headers(token), json=plan_payload())
    assert created.status_code == 200
    body = created.json()
    assert body["name"] == "Upper lower"
    assert [day["name"] for day in body["days"]] == ["Push", "Pull"]
    bench = body["days"][0]["exercises"][0]
    assert bench["name"] == "Bench press"
    assert [item["reps"] for item in bench["sets"]] == [8, 6]
    assert float(bench["sets"][1]["weight"]) == 62.5

    listed = client.get("/workouts/plans", headers=auth_headers(token))
    assert listed.status_code == 200
    assert listed.json()[0]["day_count"] == 2


def test_plan_is_private(client: TestClient):
    register_user(client, email="owner@example.com", password="123456")
    register_user(client, email="other@example.com", password="123456")
    owner = login_user(client, email="owner@example.com", password="123456")
    other = login_user(client, email="other@example.com", password="123456")

    plan_id = client.post("/workouts/plans", headers=auth_headers(owner), json=plan_payload()).json()["id"]
    assert client.get(f"/workouts/plans/{plan_id}", headers=auth_headers(other)).status_code == 404


def test_log_day_and_week_review(client: TestClient):
    register_user(client, email="log@example.com", password="123456")
    token = login_user(client, email="log@example.com", password="123456")
    plan = client.post("/workouts/plans", headers=auth_headers(token), json=plan_payload()).json()
    day = plan["days"][0]
    exercise_id = day["exercises"][0]["id"]
    today = date.today().isoformat()
    last_week = (date.today() - timedelta(days=7)).isoformat()

    previous = client.post(
        f"/workouts/plans/{plan['id']}/days/{day['id']}/sessions",
        headers=auth_headers(token),
        json={
            "date": last_week,
            "exercises": [
                {"exercise_id": exercise_id, "sets": [{"reps": 8, "weight": "55"}]}
            ],
        },
    )
    assert previous.status_code == 200

    logged = client.post(
        f"/workouts/plans/{plan['id']}/days/{day['id']}/sessions",
        headers=auth_headers(token),
        json={
            "date": today,
            "exercises": [
                {
                    "exercise_id": exercise_id,
                    "sets": [
                        {"reps": 8, "weight": "60"},
                        {"reps": 6, "weight": "65"},
                    ],
                }
            ],
        },
    )
    assert logged.status_code == 200
    assert logged.json()["date"] == today
    assert float(logged.json()["exercises"][0]["sets"][1]["weight"]) == 65

    review = client.get("/workouts/review", headers=auth_headers(token))
    assert review.status_code == 200
    payload = review.json()
    bench = next(item for item in payload["exercises"] if item["name"] == "Bench press")
    assert float(bench["this_week"]["top_weight"]) == 65
    assert float(bench["last_week"]["top_weight"]) == 55
    assert payload["logged_days"][0]["day_name"] == "Push"
    assert payload["logged_days"][0]["plan_name"] == "Upper lower"


def test_update_and_delete_day_session(client: TestClient):
    register_user(client, email="session-edit@example.com", password="123456")
    token = login_user(client, email="session-edit@example.com", password="123456")
    plan = client.post("/workouts/plans", headers=auth_headers(token), json=plan_payload()).json()
    day = plan["days"][0]
    exercise_id = day["exercises"][0]["id"]
    today = date.today().isoformat()

    logged = client.post(
        f"/workouts/plans/{plan['id']}/days/{day['id']}/sessions",
        headers=auth_headers(token),
        json={
            "date": today,
            "exercises": [
                {"exercise_id": exercise_id, "sets": [{"reps": 8, "weight": "60"}]}
            ],
        },
    )
    assert logged.status_code == 200
    session = logged.json()
    assert session["exercises"][0]["exercise_id"] == exercise_id

    updated = client.put(
        f"/workouts/plans/{plan['id']}/days/{day['id']}/sessions/{session['id']}",
        headers=auth_headers(token),
        json={
            "date": today,
            "exercises": [
                {
                    "exercise_id": exercise_id,
                    "sets": [
                        {"reps": 6, "weight": "70"},
                        {"reps": 5, "weight": "72.5"},
                    ],
                }
            ],
        },
    )
    assert updated.status_code == 200
    assert float(updated.json()["exercises"][0]["sets"][1]["weight"]) == 72.5

    plan_detail = client.get(f"/workouts/plans/{plan['id']}", headers=auth_headers(token))
    assert plan_detail.status_code == 200
    stored = plan_detail.json()["days"][0]["sessions"][0]
    assert stored["id"] == session["id"]
    assert float(stored["exercises"][0]["sets"][0]["weight"]) == 70

    deleted = client.delete(
        f"/workouts/plans/{plan['id']}/days/{day['id']}/sessions/{session['id']}",
        headers=auth_headers(token),
    )
    assert deleted.status_code == 204

    after = client.get(f"/workouts/plans/{plan['id']}", headers=auth_headers(token))
    assert after.json()["days"][0]["sessions"] == []


def test_editing_plan_keeps_logged_history(client: TestClient):
    register_user(client, email="edit@example.com", password="123456")
    token = login_user(client, email="edit@example.com", password="123456")
    plan = client.post("/workouts/plans", headers=auth_headers(token), json=plan_payload()).json()
    day = plan["days"][0]
    exercise_id = day["exercises"][0]["id"]
    client.post(
        f"/workouts/plans/{plan['id']}/days/{day['id']}/sessions",
        headers=auth_headers(token),
        json={
            "date": date.today().isoformat(),
            "exercises": [
                {"exercise_id": exercise_id, "sets": [{"reps": 5, "weight": "50"}]}
            ],
        },
    )

    updated = client.put(
        f"/workouts/plans/{plan['id']}",
        headers=auth_headers(token),
        json={
            "name": "Upper lower",
            "days": [
                {
                    "name": "Push",
                    "exercises": [
                        {
                            "name": "Incline press",
                            "sets": [{"reps": 8, "weight": "50"}],
                        }
                    ],
                }
            ],
        },
    )
    assert updated.status_code == 200
    assert [day["name"] for day in updated.json()["days"]] == ["Push"]
    assert updated.json()["days"][0]["exercises"][0]["name"] == "Incline press"

    review = client.get("/workouts/review", headers=auth_headers(token))
    bench = next(item for item in review.json()["exercises"] if item["name"] == "Incline press")
    assert bench["this_week"]["sessions"] == 1


def test_trainer_can_read_client_plan(client: TestClient):
    register_trainer(client, email="coach@example.com", password="123456", username="plan_coach")
    trainer = login_user(client, email="coach@example.com", password="123456")
    register_user(client, email="athlete@example.com", password="123456")
    athlete = login_user(client, email="athlete@example.com", password="123456")
    client.post("/workouts/plans", headers=auth_headers(athlete), json=plan_payload())

    me = client.get("/users/me", headers=auth_headers(athlete))
    client_id = me.json()["id"]
    link = client.post(
        "/trainer/connections",
        headers=auth_headers(athlete),
        json={"trainer_username": "plan_coach"},
    ).json()
    client.patch(
        f"/trainer/connections/{link['id']}",
        headers=auth_headers(trainer),
        json={"action": "accept"},
    )

    plans = client.get(f"/trainer/clients/{client_id}/plans", headers=auth_headers(trainer))
    assert plans.status_code == 200
    assert plans.json()[0]["name"] == "Upper lower"
    review = client.get(f"/trainer/clients/{client_id}/review", headers=auth_headers(trainer))
    assert review.status_code == 200
