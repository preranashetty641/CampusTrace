from functools import wraps

from flask import jsonify, request

from utils.auth_utils import verify_auth_token


def token_required(view_function):
    @wraps(view_function)
    def decorated_function(*args, **kwargs):

        # Allow browser CORS preflight requests without authentication.
        if request.method == "OPTIONS":
            return "", 200

        # Read the Authorization header.
        authorization = request.headers.get("Authorization", "")

        if not authorization.startswith("Bearer "):
            return jsonify({
                "success": False,
                "message": "Authentication token is required. Please log in."
            }), 401

        # Extract and verify the token.
        token = authorization[7:].strip()
        user_id = verify_auth_token(token)

        if user_id is None:
            return jsonify({
                "success": False,
                "message": "Invalid or expired authentication token. Please log in again."
            }), 401

        # Make the authenticated user ID available to the route.
        request.current_user_id = user_id

        return view_function(*args, **kwargs)

    return decorated_function