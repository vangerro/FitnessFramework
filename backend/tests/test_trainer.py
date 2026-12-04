from fastapi.testclient import TestClient

from tests.test_workouts import auth_headers, login_user, register_user


def register_trainer(
    client: TestClient, *, email: str, password: str, username: str
) -> dict:
    resp = client.post(
        "/auth/register",
        json={
            "email": email,
            "password": password,
            "trainer_username": username,
            "display_name": "Coach",
        },
    )
    assert resp.status_code == 200
    return resp.json()


def test_trainer_profile_and_username_uniqueness(client):
    profile = register_trainer(
        client, email="t1@example.com", password="123456", username="coach_one"
    )
    assert profile["trainer_username"] == "coach_one"

    token1 = login_user(client, email="t1@example.com", password="123456")
    me = client.get("/users/me", headers=auth_headers(token1))
    assert me.status_code == 200
    assert me.json()["trainer_username"] == "coach_one"

    dup = client.post(
        "/auth/register",
        json={
            "email": "t2@example.com",
            "password": "123456",
            "trainer_username": "coach_one",
        },
    )
    assert dup.status_code == 409

    again = client.post(
        "/trainer/profile",
        headers=auth_headers(token1),
        json={"trainer_username": "other"},
    )
    assert again.status_code == 403


def test_client_cannot_enable_trainer_profile_after_registration(client):
    register_user(client, email="client@example.com", password="123456")
    token = login_user(client, email="client@example.com", password="123456")
    resp = client.post(
        "/trainer/profile",
        headers=auth_headers(token),
        json={"trainer_username": "late_coach"},
    )
    assert resp.status_code == 403


def test_connection_accept_and_trainer_reads_client_weight(client):
    register_trainer(
        client, email="trainer@example.com", password="123456", username="my_coach"
    )
    trainer_token = login_user(client, email="trainer@example.com", password="123456")

    register_user(client, email="client@example.com", password="123456")
    client_token = login_user(client, email="client@example.com", password="123456")

    client.post(
        "/weight",
        headers=auth_headers(client_token),
        json={"weight": "80.5", "date": "2026-05-01"},
    )

    req = client.post(
        "/trainer/connections",
        headers=auth_headers(client_token),
        json={"trainer_username": "my_coach"},
    )
    assert req.status_code == 201
    link_id = req.json()["id"]

    accept = client.patch(
        f"/trainer/connections/{link_id}",
        headers=auth_headers(trainer_token),
        json={"action": "accept"},
    )
    assert accept.status_code == 200
    assert accept.json()["status"] == "active"

    weights = client.get(
        "/trainer/clients/2/weight",
        headers=auth_headers(trainer_token),
    )
    assert weights.status_code == 200
    assert len(weights.json()) == 1
    assert float(weights.json()[0]["weight"]) == 80.5


def test_non_linked_trainer_cannot_read_client(client):
    register_trainer(client, email="t@example.com", password="123456", username="coach_a")
    t_token = login_user(client, email="t@example.com", password="123456")

    register_user(client, email="c@example.com", password="123456")
    login_user(client, email="c@example.com", password="123456")

    register_trainer(client, email="other@example.com", password="123456", username="coach_b")
    other_token = login_user(client, email="other@example.com", password="123456")

    resp = client.get(
        "/trainer/clients/2/weight",
        headers=auth_headers(other_token),
    )
    assert resp.status_code == 404


def test_reject_and_revoke_block_access(client):
    register_trainer(
        client, email="tr@example.com", password="123456", username="coach_reject"
    )
    trainer_token = login_user(client, email="tr@example.com", password="123456")

    register_user(client, email="cl@example.com", password="123456")
    client_token = login_user(client, email="cl@example.com", password="123456")

    req = client.post(
        "/trainer/connections",
        headers=auth_headers(client_token),
        json={"trainer_username": "coach_reject"},
    )
    link_id = req.json()["id"]

    reject = client.patch(
        f"/trainer/connections/{link_id}",
        headers=auth_headers(trainer_token),
        json={"action": "reject"},
    )
    assert reject.status_code == 200

    weights = client.get(
        "/trainer/clients/2/weight",
        headers=auth_headers(trainer_token),
    )
    assert weights.status_code == 404

    req2 = client.post(
        "/trainer/connections",
        headers=auth_headers(client_token),
        json={"trainer_username": "coach_reject"},
    )
    assert req2.status_code == 201
    link_id2 = req2.json()["id"]

    client.patch(
        f"/trainer/connections/{link_id2}",
        headers=auth_headers(trainer_token),
        json={"action": "accept"},
    )

    revoke = client.delete(
        f"/trainer/connections/{link_id2}",
        headers=auth_headers(client_token),
    )
    assert revoke.status_code == 200

    weights2 = client.get(
        "/trainer/clients/2/weight",
        headers=auth_headers(trainer_token),
    )
    assert weights2.status_code == 404


def test_trainer_self_tracking_and_client_list(client):
    register_trainer(
        client, email="dual@example.com", password="123456", username="dual_coach"
    )
    token = login_user(client, email="dual@example.com", password="123456")

    own = client.post(
        "/weight",
        headers=auth_headers(token),
        json={"weight": "75.0", "date": "2026-05-10"},
    )
    assert own.status_code == 200

    listed = client.get("/weight", headers=auth_headers(token))
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    clients = client.get("/trainer/clients", headers=auth_headers(token))
    assert clients.status_code == 200
    assert clients.json() == []


def test_trainer_cannot_request_connection(client):
    register_trainer(
        client, email="trainer_a@example.com", password="123456", username="trainer_a"
    )
    trainer_token = login_user(client, email="trainer_a@example.com", password="123456")

    register_trainer(
        client, email="trainer_b@example.com", password="123456", username="trainer_b"
    )

    resp = client.post(
        "/trainer/connections",
        headers=auth_headers(trainer_token),
        json={"trainer_username": "trainer_b"},
    )
    assert resp.status_code == 403


def test_trainer_can_view_client_workout_sessions(client):
    register_trainer(
        client, email="coach@example.com", password="123456", username="coach_sessions"
    )
    trainer_token = login_user(client, email="coach@example.com", password="123456")

    register_user(client, email="athlete@example.com", password="123456")
    client_token = login_user(client, email="athlete@example.com", password="123456")

    logged = client.post(
        "/workouts",
        headers=auth_headers(client_token),
        json={
            "name": "Leg Day",
            "date": "2026-05-01",
            "exercises": [
                {
                    "name": "Squat",
                    "sets": [
                        {"reps": 5, "weight": "100"},
                        {"reps": 5, "weight": "105"},
                    ],
                }
            ],
        },
    )
    assert logged.status_code == 200
    workout_id = logged.json()["id"]

    me = client.get("/users/me", headers=auth_headers(client_token))
    assert me.status_code == 200
    client_id = me.json()["id"]

    req = client.post(
        "/trainer/connections",
        headers=auth_headers(client_token),
        json={"trainer_username": "coach_sessions"},
    )
    link_id = req.json()["id"]
    client.patch(
        f"/trainer/connections/{link_id}",
        headers=auth_headers(trainer_token),
        json={"action": "accept"},
    )

    detail = client.get(
        f"/trainer/clients/{client_id}/workouts/{workout_id}",
        headers=auth_headers(trainer_token),
    )
    assert detail.status_code == 200
    data = detail.json()
    assert data["id"] == workout_id
    assert data["name"] == "Leg Day"
    assert len(data["exercises"]) == 1
    assert len(data["exercises"][0]["sets"]) == 2
    assert float(data["exercises"][0]["sets"][0]["weight"]) == 100.0


def test_lookup_trainer(client):
    register_trainer(
        client, email="look@example.com", password="123456", username="lookup_coach"
    )

    register_user(client, email="finder@example.com", password="123456")
    finder_token = login_user(client, email="finder@example.com", password="123456")

    found = client.get(
        "/trainer/lookup/lookup_coach",
        headers=auth_headers(finder_token),
    )
    assert found.status_code == 200
    assert found.json()["trainer_username"] == "lookup_coach"
    assert "email" not in found.json()
