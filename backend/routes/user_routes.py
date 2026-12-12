
from flask import Blueprint, jsonify, request
from mysql.connector import Error as MySQLError, errorcode

from utils.db_connection import (
    format_mysql_error,
    get_db_connection_with_error
)
from utils.auth_utils import (
    hash_password,
    verify_password,
    generate_auth_token
)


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
    data = request.get_json(silent=True)

    if not isinstance(data, dict) or not data:
        return jsonify({
            "success": False,
            "message": "Request body must contain valid JSON data"
        }), 400

    required_fields = ["full_name", "email", "password"]

    for field in required_fields:
        value = data.get(field)
        if not isinstance(value, str) or not value:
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

    if not email or "@" not in email:
        return jsonify({
            "success": False,
            "message": "A valid email address is required"
        }), 400

    if len(password) < 8:
        return jsonify({
            "success": False,
            "message": "Password must contain at least 8 characters"
        }), 400

    connection, db_error = get_db_connection_with_error()

    if not connection:
        return jsonify({
            "success": False,
            "message": db_error or "Database connection failed"
        }), 503

    cursor = connection.cursor()

    try:
        password_hash = hash_password(password)

        cursor.execute(
            """
            INSERT INTO users (full_name, email, password_hash)
            VALUES (%s, %s, %s)
            """,
            (full_name, email, password_hash)
        )

        user_id = cursor.lastrowid
        connection.commit()

        token = generate_auth_token(user_id)

        return jsonify({
            "success": True,
            "message": "User registered successfully",
            "user": {
                "user_id": user_id,
                "full_name": full_name,
                "email": email,
                "role": "user",
                "token": token
            }
        }), 201

    except MySQLError as error:
        connection.rollback()

        if error.errno == errorcode.ER_DUP_ENTRY or "Duplicate entry" in str(error):
            return jsonify({
                "success": False,
                "message": "This email is already registered"
            }), 409

        print("Registration database error:", error)

        return jsonify({
            "success": False,
            "message": f"Registration failed: {format_mysql_error(error)}"
        }), 500

    except Exception as error:
        connection.rollback()
        print("Registration unexpected error:", error)

        return jsonify({
            "success": False,
            "message": "Registration failed due to an unexpected server error"
        }), 500

    finally:
        cursor.close()
        connection.close()


@user_bp.route("/login", methods=["POST"])
def login_user():
    data = request.get_json(silent=True)

    if not isinstance(data, dict) or not data:
        return jsonify({
            "success": False,
            "message": "Request body must contain valid JSON data"
        }), 400

    raw_email = data.get("email")
    raw_password = data.get("password")

    if not isinstance(raw_email, str) or not isinstance(raw_password, str):
        return jsonify({
            "success": False,
            "message": "Email and password must be text values"
        }), 400

    email = raw_email.strip().lower()
    password = raw_password

    if not email or not password:
        return jsonify({
            "success": False,
            "message": "Email and password are required"
        }), 400

    connection, db_error = get_db_connection_with_error()

    if not connection:
        return jsonify({
            "success": False,
            "message": db_error or "Database connection failed"
        }), 503

    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                user_id,
                full_name,
                email,
                password_hash,
                role,
                account_status
            FROM users
            WHERE email = %s
            """,
            (email,)
        )

        user = cursor.fetchone()

        if not user or not verify_password(user["password_hash"], password):
            return jsonify({
                "success": False,
                "message": "Invalid email or password"
            }), 401

        if user.get("account_status") != "active":
            return jsonify({
                "success": False,
                "message": "Your account is not active"
            }), 403

        token = generate_auth_token(user["user_id"])

        return jsonify({
            "success": True,
            "message": "Login successful",
            "user": {
                "user_id": user["user_id"],
                "full_name": user["full_name"],
                "email": user["email"],
                "role": user.get("role", "user"),
                "token": token
            }
        }), 200

    except MySQLError as error:
        print("Login database error:", error)

        return jsonify({
            "success": False,
            "message": f"Login failed: {format_mysql_error(error)}"
        }), 500

    except Exception as error:
        print("Login unexpected error:", error)

        return jsonify({
            "success": False,
            "message": "Login failed due to an unexpected server error"
        }), 500

    finally:
        cursor.close()
        connection.close()
