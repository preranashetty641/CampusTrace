
from werkzeug.security import generate_password_hash, check_password_hash
from flask import current_app
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired


AUTH_TOKEN_SALT = "campustrace-auth-v1"
AUTH_TOKEN_MAX_AGE = 12 * 60 * 60  # 12 hours


def hash_password(password):
    """Convert a plain password into a secure hash."""
    return generate_password_hash(password)


def verify_password(stored_hash, entered_password):
    """Check whether the entered password matches the stored hash."""
    return check_password_hash(stored_hash, entered_password)


def generate_auth_token(user_id):
    """Generate a signed authentication token for a user."""
    serializer = URLSafeTimedSerializer(
        current_app.config["SECRET_KEY"],
        salt=AUTH_TOKEN_SALT
    )

    return serializer.dumps({"user_id": user_id})


def verify_auth_token(token):
    """Verify a token and return its user ID, or None if invalid/expired."""
    if not token:
        return None

    serializer = URLSafeTimedSerializer(
        current_app.config["SECRET_KEY"],
        salt=AUTH_TOKEN_SALT
    )

    try:
        data = serializer.loads(
            token,
            max_age=AUTH_TOKEN_MAX_AGE
        )

        user_id = data.get("user_id")

        if isinstance(user_id, int) and not isinstance(user_id, bool) and user_id > 0:
            return user_id

        return None

    except (BadSignature, SignatureExpired):
        return None
