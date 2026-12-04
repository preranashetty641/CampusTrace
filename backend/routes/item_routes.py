from datetime import date, datetime, time, timedelta
from flask import Blueprint, jsonify, request
from mysql.connector import Error as MySQLError, errorcode

from utils.db_connection import format_mysql_error, get_db_connection_with_error
from utils.validation_utils import (
    validate_item_data,
    validate_optional_string,
    validate_optional_time,
)

item_bp = Blueprint(
    "items",
    __name__,
    url_prefix="/api/items"
)


def serialize_items(items):
    """Convert MySQL date/time values into JSON-safe ISO strings."""
    for item in items:
        for key, value in item.items():
            if isinstance(value, timedelta):
                total_seconds = int(value.total_seconds())
                hours, remainder = divmod(total_seconds, 3600)
                minutes, seconds = divmod(remainder, 60)
                item[key] = f"{hours:02d}:{minutes:02d}:{seconds:02d}"
            elif isinstance(value, (datetime, date, time)):
                item[key] = value.isoformat()
    return items


def parse_user_id(data):
    """Validate and parse user_id as a positive integer."""
    raw_user_id = data.get("user_id")
    if raw_user_id is None or isinstance(raw_user_id, bool):
        return None, "user_id is required"
    try:
        user_id = int(raw_user_id)
        if user_id <= 0:
            raise ValueError
        return user_id, None
    except (ValueError, TypeError):
        return None, "user_id must be a valid positive integer"


@item_bp.route("/test", methods=["GET"])
def test_items():
    return jsonify({
        "success": True,
        "message": "CampusTrace Lost & Found API is working!"
    }), 200


@item_bp.route("", methods=["GET"])
@item_bp.route("/", methods=["GET"])
def get_all_items():
    """Return combined lost and found items for registry consumers."""
    connection, db_error = get_db_connection_with_error()
    if not connection:
        return jsonify({
            "success": False,
            "message": db_error or "Database connection failed"
        }), 503

    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM lost_items ORDER BY created_at DESC")
        lost_items = serialize_items(cursor.fetchall())

        cursor.execute("SELECT * FROM found_items ORDER BY created_at DESC")
        found_items = serialize_items(cursor.fetchall())

        return jsonify({
            "success": True,
            "lost_items": lost_items,
            "found_items": found_items,
        }), 200
    except MySQLError as error:
        print("Combined items retrieval error:", error)
        return jsonify({
            "success": False,
            "message": f"Failed to retrieve registry items: {format_mysql_error(error)}"
        }), 500
    finally:
        cursor.close()
        connection.close()


@item_bp.route("/lost", methods=["GET"])
def get_lost_items():
    connection, db_error = get_db_connection_with_error()

    if not connection:
        return jsonify({
            "success": False,
            "message": db_error or "Database connection failed"
        }), 503

    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("SELECT * FROM lost_items ORDER BY created_at DESC")
        items = serialize_items(cursor.fetchall())

        return jsonify({
            "success": True,
            "items": items
        }), 200

    except MySQLError as error:
        print("Lost items retrieval error:", error)
        return jsonify({
            "success": False,
            "message": f"Failed to retrieve lost items: {format_mysql_error(error)}"
        }), 500

    except Exception as error:
        print("Lost items unexpected error:", error)
        return jsonify({
            "success": False,
            "message": "Failed to retrieve lost items due to a server error"
        }), 500

    finally:
        cursor.close()
        connection.close()


@item_bp.route("/found", methods=["GET"])
def get_found_items():
    connection, db_error = get_db_connection_with_error()

    if not connection:
        return jsonify({
            "success": False,
            "message": db_error or "Database connection failed"
        }), 503

    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("SELECT * FROM found_items ORDER BY created_at DESC")
        items = serialize_items(cursor.fetchall())

        return jsonify({
            "success": True,
            "items": items
        }), 200

    except MySQLError as error:
        print("Found items retrieval error:", error)
        return jsonify({
            "success": False,
            "message": f"Failed to retrieve found items: {format_mysql_error(error)}"
        }), 500

    except Exception as error:
        print("Found items unexpected error:", error)
        return jsonify({
            "success": False,
            "message": "Failed to retrieve found items due to a server error"
        }), 500

    finally:
        cursor.close()
        connection.close()


@item_bp.route("/lost", methods=["POST"])
def report_lost_item():
    data = request.get_json(silent=True)

    if not isinstance(data, dict) or not data:
        return jsonify({
            "success": False,
            "message": "Request body must contain valid JSON data"
        }), 400

    is_valid, message = validate_item_data(data, "lost")
    if not is_valid:
        return jsonify({
            "success": False,
            "message": message
        }), 400

    user_id, user_err = parse_user_id(data)
    if user_err:
        return jsonify({
            "success": False,
            "message": user_err
        }), 400

    _, brand, _ = validate_optional_string(data, "brand")
    _, colour, _ = validate_optional_string(data, "colour")
    _, lost_time, _ = validate_optional_time(data.get("lost_time"), "lost_time")
    _, private_features, _ = validate_optional_string(data, "distinguishing_features")

    connection, db_error = get_db_connection_with_error()

    if not connection:
        return jsonify({
            "success": False,
            "message": db_error or "Database connection failed"
        }), 503

    cursor = connection.cursor()

    try:
        cursor.execute(
            """INSERT INTO lost_items
            (user_id, item_name, category, brand, colour,
             description, lost_date, lost_time, location)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)""",
            (
                user_id,
                data["item_name"].strip(),
                data["category"].strip(),
                brand,
                colour,
                data["description"].strip(),
                data["lost_date"].strip(),
                lost_time,
                data["location"].strip()
            )
        )

        item_id = cursor.lastrowid

        if private_features:
            cursor.execute(
                """INSERT INTO private_item_details
                (lost_item_id, distinguishing_features)
                VALUES (%s, %s)""",
                (item_id, private_features)
            )

        connection.commit()

        return jsonify({
            "success": True,
            "message": "Lost item reported successfully",
            "lost_item_id": item_id
        }), 201

    except MySQLError as error:
        connection.rollback()
        print("Lost item insertion error:", error)

        if error.errno in (errorcode.ER_NO_REFERENCED_ROW, errorcode.ER_NO_REFERENCED_ROW_2):
            return jsonify({
                "success": False,
                "message": "Invalid user_id: user account does not exist"
            }), 400

        return jsonify({
            "success": False,
            "message": f"Failed to save lost item: {format_mysql_error(error)}"
        }), 500

    except Exception as error:
        connection.rollback()
        print("Lost item unexpected error:", error)
        return jsonify({
            "success": False,
            "message": "Failed to save lost item due to an unexpected server error"
        }), 500

    finally:
        cursor.close()
        connection.close()


@item_bp.route("/found", methods=["POST"])
def report_found_item():
    data = request.get_json(silent=True)

    if not isinstance(data, dict) or not data:
        return jsonify({
            "success": False,
            "message": "Request body must contain valid JSON data"
        }), 400

    is_valid, message = validate_item_data(data, "found")
    if not is_valid:
        return jsonify({
            "success": False,
            "message": message
        }), 400

    user_id, user_err = parse_user_id(data)
    if user_err:
        return jsonify({
            "success": False,
            "message": user_err
        }), 400

    _, brand, _ = validate_optional_string(data, "brand")
    _, colour, _ = validate_optional_string(data, "colour")
    _, found_time, _ = validate_optional_time(data.get("found_time"), "found_time")
    _, private_features, _ = validate_optional_string(data, "distinguishing_features")

    connection, db_error = get_db_connection_with_error()

    if not connection:
        return jsonify({
            "success": False,
            "message": db_error or "Database connection failed"
        }), 503

    cursor = connection.cursor()

    try:
        cursor.execute(
            """INSERT INTO found_items
            (user_id, item_name, category, brand, colour,
             description, found_date, found_time, location)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)""",
            (
                user_id,
                data["item_name"].strip(),
                data["category"].strip(),
                brand,
                colour,
                data["description"].strip(),
                data["found_date"].strip(),
                found_time,
                data["location"].strip()
            )
        )

        item_id = cursor.lastrowid

        if private_features:
            cursor.execute(
                """INSERT INTO private_item_details
                (found_item_id, distinguishing_features)
                VALUES (%s, %s)""",
                (item_id, private_features)
            )

        connection.commit()

        return jsonify({
            "success": True,
            "message": "Found item reported successfully",
            "found_item_id": item_id
        }), 201

    except MySQLError as error:
        connection.rollback()
        print("Found item insertion error:", error)

        if error.errno in (errorcode.ER_NO_REFERENCED_ROW, errorcode.ER_NO_REFERENCED_ROW_2):
            return jsonify({
                "success": False,
                "message": "Invalid user_id: user account does not exist"
            }), 400

        return jsonify({
            "success": False,
            "message": f"Failed to save found item: {format_mysql_error(error)}"
        }), 500

    except Exception as error:
        connection.rollback()
        print("Found item unexpected error:", error)
        return jsonify({
            "success": False,
            "message": "Failed to save found item due to an unexpected server error"
        }), 500

    finally:
        cursor.close()
        connection.close()
