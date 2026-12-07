def test_register_user(client):
    response = client.post(
        "/auth/register",
        json={
            "email": "test@example.com",
            "password": "123456"
        }
    )

    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "test@example.com"
    assert "id" in data


def test_email_capitalization_is_the_same_account(client):
    created = client.post(
        "/auth/register",
        json={"email": "Owner@Example.com", "password": "123456"},
    )
    assert created.status_code == 200
    assert created.json()["email"] == "owner@example.com"

    logged_in = client.post(
        "/auth/login",
        json={"email": "OWNER@example.com", "password": "123456"},
    )
    assert logged_in.status_code == 200

    duplicate = client.post(
        "/auth/register",
        json={"email": "owner@example.com", "password": "123456"},
    )
    assert duplicate.status_code == 400


def test_register_duplicate_email(client):
    client.post(
        "/auth/register",
        json={"email": "dup@example.com", "password": "123456"}
    )

    response = client.post(
        "/auth/register",
        json={"email": "dup@example.com", "password": "123456"}
    )

    assert response.status_code == 400


def test_login_success(client):
    client.post(
        "/auth/register",
        json={"email": "login@example.com", "password": "123456"}
    )

    response = client.post(
        "/auth/login",
        json={"email": "login@example.com", "password": "123456"}
    )

    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_login_wrong_password(client):
    client.post(
        "/auth/register",
        json={"email": "wrong@example.com", "password": "123456"}
    )

    response = client.post(
        "/auth/login",
        json={"email": "wrong@example.com", "password": "wrong"}
    )

    assert response.status_code == 401
