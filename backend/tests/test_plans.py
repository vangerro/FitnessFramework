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
    logged_day = payload["days"][0]
    assert logged_day["day_name"] == "Push"
    assert logged_day["plan_name"] == "Upper lower"
    assert logged_day["plan_id"] == plan["id"]
    assert logged_day["day_id"] == day["id"]
    session = logged_day["sessions"][0]
    assert session["session_id"] == logged.json()["id"]
    assert session["date"] == today
    bench = session["exercises"][0]
    assert bench["name"] == "Bench press"
    assert float(bench["this_week"]["top_weight"]) == 65
    assert float(bench["this_week"]["volume"]) == 870
    assert float(bench["last_week"]["top_weight"]) == 55
    assert float(bench["last_week"]["volume"]) == 440
    assert bench["last_week_sets"][0]["date"] == last_week
    assert float(bench["last_week_sets"][0]["sets"][0]["weight"]) == 55
    assert [item["reps"] for item in bench["sets"]] == [8, 6]


def test_session_date_cannot_be_in_the_future(client: TestClient):
    register_user(client, email="future-session@example.com", password="123456")
    token = login_user(client, email="future-session@example.com", password="123456")
    plan = client.post("/workouts/plans", headers=auth_headers(token), json=plan_payload()).json()
    day = plan["days"][0]
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    logged = client.post(
        f"/workouts/plans/{plan['id']}/days/{day['id']}/sessions",
        headers=auth_headers(token),
        json={
            "date": tomorrow,
            "exercises": [
                {"exercise_id": day["exercises"][0]["id"], "sets": [{"reps": 8, "weight": "60"}]}
            ],
        },
    )
    assert logged.status_code == 422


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


def test_update_and_delete_session_exercise(client: TestClient):
    register_user(client, email="set-edit@example.com", password="123456")
    token = login_user(client, email="set-edit@example.com", password="123456")
    created = client.post(
        "/workouts/plans",
        headers=auth_headers(token),
        json={
            "name": "Push",
            "days": [
                {
                    "name": "Push",
                    "exercises": [
                        {"name": "Bench press", "sets": [{"reps": 8, "weight": "60"}]},
                        {"name": "Row", "sets": [{"reps": 10, "weight": "40"}]},
                    ],
                }
            ],
        },
    )
    assert created.status_code == 200
    plan = created.json()
    day = plan["days"][0]
    bench_id = day["exercises"][0]["id"]
    row_id = day["exercises"][1]["id"]
    logged = client.post(
        f"/workouts/plans/{plan['id']}/days/{day['id']}/sessions",
        headers=auth_headers(token),
        json={
            "date": date.today().isoformat(),
            "exercises": [
                {"exercise_id": bench_id, "sets": [{"reps": 8, "weight": "60"}]},
                {"exercise_id": row_id, "sets": [{"reps": 10, "weight": "40"}]},
            ],
        },
    ).json()
    path = f"/workouts/plans/{plan['id']}/days/{day['id']}/sessions/{logged['id']}/exercises"

    updated = client.put(
        f"{path}/{bench_id}",
        headers=auth_headers(token),
        json={"sets": [{"reps": 5, "weight": "80"}, {"reps": 4, "weight": "82.5"}]},
    )
    assert updated.status_code == 200
    by_id = {item["exercise_id"]: item for item in updated.json()["exercises"]}
    assert [item["reps"] for item in by_id[bench_id]["sets"]] == [5, 4]
    assert float(by_id[bench_id]["sets"][1]["weight"]) == 82.5
    assert by_id[row_id]["sets"][0]["reps"] == 10

    removed = client.delete(f"{path}/{row_id}", headers=auth_headers(token))
    assert removed.status_code == 204
    detail = client.get(f"/workouts/plans/{plan['id']}", headers=auth_headers(token)).json()
    remaining = detail["days"][0]["sessions"][0]["exercises"]
    assert [item["exercise_id"] for item in remaining] == [bench_id]

    last = client.delete(f"{path}/{bench_id}", headers=auth_headers(token))
    assert last.status_code == 204
    after = client.get(f"/workouts/plans/{plan['id']}", headers=auth_headers(token)).json()
    assert after["days"][0]["sessions"] == []
    assert client.delete(f"{path}/{bench_id}", headers=auth_headers(token)).status_code == 404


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
    bench = review.json()["days"][0]["sessions"][0]["exercises"][0]
    assert bench["name"] == "Incline press"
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
