from flask import Blueprint, jsonify, request
from utils.db_connection import get_db_connection
from utils.auth_utils import hash_password, verify_password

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

    if not isinstance(data, dict) or not data:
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

    connection = get_db_connection()

    if not connection:
        return jsonify({
            "success": False,
            "message": "Database connection failed"
        }), 500

    cursor = connection.cursor()

    try:
        password_hash = hash_password(password)

        cursor.execute(
            "INSERT INTO users (full_name, email, password_hash) VALUES (%s, %s, %s)",
            (full_name, email, password_hash)
        )

        connection.commit()

        user_id = cursor.lastrowid

        return jsonify({
            "success": True,
            "message": "User registered successfully",
            "user": {
                "user_id": user_id,
                "full_name": full_name,
                "email": email
            }
        }), 201

    except Exception as error:
        connection.rollback()

        if "Duplicate entry" in str(error):
            return jsonify({
                "success": False,
                "message": "This email is already registered"
            }), 409

        return jsonify({
            "success": False,
            "message": "Registration failed"
        }), 500

    finally:
        cursor.close()
        connection.close()


@user_bp.route("/login", methods=["POST"])
def login_user():

    data = request.get_json()

    if not isinstance(data, dict) or not data:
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

    connection = get_db_connection()

    if not connection:
        return jsonify({
            "success": False,
            "message": "Database connection failed"
        }), 500

    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            "SELECT user_id, full_name, email, password_hash, role, account_status FROM users WHERE email = %s",
            (email,)
        )

        user = cursor.fetchone()

        if not user or not verify_password(user["password_hash"], password):
            return jsonify({
                "success": False,
                "message": "Invalid email or password"
            }), 401

        if user["account_status"] != "active":
            return jsonify({
                "success": False,
                "message": "Your account is not active"
            }), 403

        return jsonify({
            "success": True,
            "message": "Login successful",
            "user": {
                "user_id": user["user_id"],
                "full_name": user["full_name"],
                "email": user["email"],
                "role": user["role"]
            }
        }), 200

    except Exception:
        return jsonify({
            "success": False,
            "message": "Login failed"
        }), 500

    finally:
        cursor.close()
        connection.close()