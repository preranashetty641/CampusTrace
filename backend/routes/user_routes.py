from flask import Blueprint, jsonify, request

user_bp = Blueprint(
    "users",
    __name__,
    url_prefix="/api/users"
)


@user_bp.route("/test", methods=["GET"])
def test_users():
    return jsonify({
        "success": True,
        "message": "CampusTrace User API is working!"
    }), 200


@user_bp.route("/register", methods=["POST"])
def register_user():

    data = request.get_json()

    if not data:
        return jsonify({
            "success": False,
            "message": "Request body must contain JSON data"
        }), 400

    required_fields = ["full_name", "email", "password"]

    for field in required_fields:
        if not data.get(field):
            return jsonify({
                "success": False,
                "message": f"{field} is required"
            }), 400

    full_name = data["full_name"].strip()
    email = data["email"].strip().lower()
    password = data["password"]

    if not full_name:
        return jsonify({
            "success": False,
            "message": "Full name cannot be empty"
        }), 400

    if len(password) < 8:
        return jsonify({
            "success": False,
            "message": "Password must contain at least 8 characters"
        }), 400

    return jsonify({
        "success": True,
        "message": "Registration data validated successfully",
        "user": {
            "full_name": full_name,
            "email": email
        }
    }), 200
@user_bp.route("/login", methods=["POST"])
def login_user():

    data = request.get_json()

    if not data:
        return jsonify({
            "success": False,
            "message": "Request body must contain JSON data"
        }), 400

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not email or not password:
        return jsonify({
            "success": False,
            "message": "Email and password are required"
        }), 400

    return jsonify({
        "success": True,
        "message": "Login data received successfully"
    }), 200