
from flask import Blueprint, jsonify, request
from datetime import date, datetime, time, timedelta

from utils.validation_utils import validate_item_data
from utils.db_connection import get_db_connection


item_bp = Blueprint(
    "items",
    __name__,
    url_prefix="/api/items"
)


# Convert MySQL values into JSON-safe values
def serialize_items(items):

    for item in items:
        for key, value in item.items():

            if isinstance(value, timedelta):
                item[key] = str(value)

            elif isinstance(value, (datetime, date, time)):
                item[key] = value.isoformat()

    return items


@item_bp.route("/test", methods=["GET"])
def test_items():
    return jsonify({
        "success": True,
        "message": "CampusTrace Lost & Found API is working!"
    }), 200


# GET Lost Items
@item_bp.route("/lost", methods=["GET"])
def get_lost_items():

    connection = get_db_connection()

    if not connection:
        return jsonify({
            "success": False,
            "message": "Database connection failed"
        }), 500

    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            "SELECT * FROM lost_items ORDER BY created_at DESC"
        )

        items = cursor.fetchall()
        items = serialize_items(items)

        return jsonify({
            "success": True,
            "items": items
        }), 200

    except Exception as error:
        print("Lost items retrieval error:", error)

        return jsonify({
            "success": False,
            "message": "Failed to retrieve lost items"
        }), 500

    finally:
        cursor.close()
        connection.close()


# GET Found Items
@item_bp.route("/found", methods=["GET"])
def get_found_items():

    connection = get_db_connection()

    if not connection:
        return jsonify({
            "success": False,
            "message": "Database connection failed"
        }), 500

    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            "SELECT * FROM found_items ORDER BY created_at DESC"
        )

        items = cursor.fetchall()
        items = serialize_items(items)

        return jsonify({
            "success": True,
            "items": items
        }), 200

    except Exception as error:
        print("Found items retrieval error:", error)

        return jsonify({
            "success": False,
            "message": "Failed to retrieve found items"
        }), 500

    finally:
        cursor.close()
        connection.close()


# POST Lost Item
@item_bp.route("/lost", methods=["POST"])
def report_lost_item():

    data = request.get_json()

    if not isinstance(data, dict) or not data:
        return jsonify({
            "success": False,
            "message": "Request body must contain JSON data"
        }), 400

    is_valid, message = validate_item_data(data, "lost")

    if not is_valid:
        return jsonify({
            "success": False,
            "message": message
        }), 400

    user_id = data.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "user_id is required"
        }), 400

    try:
        user_id = int(user_id)

        if user_id <= 0:
            raise ValueError

    except (ValueError, TypeError):
        return jsonify({
            "success": False,
            "message": "user_id must be a valid positive integer"
        }), 400

    private_features = data.get("distinguishing_features")

    if private_features is not None and not isinstance(private_features, str):
        return jsonify({
            "success": False,
            "message": "distinguishing_features must be text"
        }), 400

    connection = get_db_connection()

    if not connection:
        return jsonify({
            "success": False,
            "message": "Database connection failed"
        }), 500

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
                data.get("brand") or None,
                data.get("colour") or None,
                data["description"].strip(),
                data["lost_date"],
                data.get("lost_time") or None,
                data["location"].strip()
            )
        )

        item_id = cursor.lastrowid

        # Save private distinguishing features separately
        if isinstance(private_features, str) and private_features.strip():
            cursor.execute(
                """INSERT INTO private_item_details
                (lost_item_id, distinguishing_features)
                VALUES (%s, %s)""",
                (item_id, private_features.strip())
            )

        connection.commit()

        return jsonify({
            "success": True,
            "message": "Lost item reported successfully",
            "lost_item_id": item_id
        }), 201

    except Exception as error:
        connection.rollback()
        print("Lost item insertion error:", error)

        return jsonify({
            "success": False,
            "message": "Failed to save lost item"
        }), 500

    finally:
        cursor.close()
        connection.close()


# POST Found Item
@item_bp.route("/found", methods=["POST"])
def report_found_item():

    data = request.get_json()

    if not isinstance(data, dict) or not data:
        return jsonify({
            "success": False,
            "message": "Request body must contain JSON data"
        }), 400

    is_valid, message = validate_item_data(data, "found")

    if not is_valid:
        return jsonify({
            "success": False,
            "message": message
        }), 400

    user_id = data.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "user_id is required"
        }), 400

    try:
        user_id = int(user_id)

        if user_id <= 0:
            raise ValueError

    except (ValueError, TypeError):
        return jsonify({
            "success": False,
            "message": "user_id must be a valid positive integer"
        }), 400

    private_features = data.get("distinguishing_features")

    if private_features is not None and not isinstance(private_features, str):
        return jsonify({
            "success": False,
            "message": "distinguishing_features must be text"
        }), 400

    connection = get_db_connection()

    if not connection:
        return jsonify({
            "success": False,
            "message": "Database connection failed"
        }), 500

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
                data.get("brand") or None,
                data.get("colour") or None,
                data["description"].strip(),
                data["found_date"],
                data.get("found_time") or None,
                data["location"].strip()
            )
        )

        item_id = cursor.lastrowid

        # Save private distinguishing features separately
        if isinstance(private_features, str) and private_features.strip():
            cursor.execute(
                """INSERT INTO private_item_details
                (found_item_id, distinguishing_features)
                VALUES (%s, %s)""",
                (item_id, private_features.strip())
            )

        connection.commit()

        return jsonify({
            "success": True,
            "message": "Found item reported successfully",
            "found_item_id": item_id
        }), 201

    except Exception as error:
        connection.rollback()
        print("Found item insertion error:", error)

        return jsonify({
            "success": False,
            "message": "Failed to save found item"
        }), 500

    finally:
        cursor.close()
        connection.close()
