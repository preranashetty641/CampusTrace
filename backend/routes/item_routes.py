
import os
import uuid
from datetime import date, datetime, time, timedelta
from pathlib import Path

import cloudinary
import cloudinary.uploader

from flask import Blueprint, jsonify, request, send_from_directory
from mysql.connector import Error as MySQLError, errorcode
from PIL import Image, UnidentifiedImageError

from utils.db_connection import format_mysql_error, get_db_connection_with_error
from utils.validation_utils import (
    validate_item_data,
    validate_optional_string,
    validate_optional_time,
)
from utils.auth_decorators import token_required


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


def attach_image_urls(items):
    """Convert stored image paths or Cloudinary URLs into browser-accessible URLs."""
    for item in items:
        image_path = item.get("image_path")

        if image_path:
            if image_path.startswith(("https://", "http://")):
                item["image_url"] = image_path
            else:
                filename = Path(image_path).name
                item["image_url"] = f"/api/items/images/{filename}"
        else:
            item["image_url"] = None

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
        cursor.execute("""
            SELECT li.*,
                (
                    SELECT ii.image_path
                    FROM item_images ii
                    WHERE ii.lost_item_id = li.lost_item_id
                    ORDER BY ii.uploaded_at DESC, ii.image_id DESC
                    LIMIT 1
                ) AS image_path
            FROM lost_items li
            ORDER BY li.created_at DESC
        """)

        lost_items = attach_image_urls(
            serialize_items(cursor.fetchall())
        )

        cursor.execute("""
            SELECT fi.*,
                (
                    SELECT ii.image_path
                    FROM item_images ii
                    WHERE ii.found_item_id = fi.found_item_id
                    ORDER BY ii.uploaded_at DESC, ii.image_id DESC
                    LIMIT 1
                ) AS image_path
            FROM found_items fi
            ORDER BY fi.created_at DESC
        """)

        found_items = attach_image_urls(
            serialize_items(cursor.fetchall())
        )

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
        cursor.execute("""
            SELECT li.*,
                (
                    SELECT ii.image_path
                    FROM item_images ii
                    WHERE ii.lost_item_id = li.lost_item_id
                    ORDER BY ii.uploaded_at DESC, ii.image_id DESC
                    LIMIT 1
                ) AS image_path
            FROM lost_items li
            ORDER BY li.created_at DESC
        """)

        items = attach_image_urls(
            serialize_items(cursor.fetchall())
        )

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
        cursor.execute("""
            SELECT fi.*,
                (
                    SELECT ii.image_path
                    FROM item_images ii
                    WHERE ii.found_item_id = fi.found_item_id
                    ORDER BY ii.uploaded_at DESC, ii.image_id DESC
                    LIMIT 1
                ) AS image_path
            FROM found_items fi
            ORDER BY fi.created_at DESC
        """)

        items = attach_image_urls(
            serialize_items(cursor.fetchall())
        )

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
    _, lost_time, _ = validate_optional_time(
        data.get("lost_time"), "lost_time"
    )
    _, private_features, _ = validate_optional_string(
        data, "distinguishing_features"
    )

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

        if error.errno in (
            errorcode.ER_NO_REFERENCED_ROW,
            errorcode.ER_NO_REFERENCED_ROW_2
        ):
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
    _, found_time, _ = validate_optional_time(
        data.get("found_time"), "found_time"
    )
    _, private_features, _ = validate_optional_string(
        data, "distinguishing_features"
    )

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

        if error.errno in (
            errorcode.ER_NO_REFERENCED_ROW,
            errorcode.ER_NO_REFERENCED_ROW_2
        ):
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


@item_bp.route("/images/<path:filename>", methods=["GET"])
def get_item_image(filename):
    """Serve older images stored on the local server."""
    upload_dir = Path(__file__).resolve().parents[1] / "uploads" / "items"

    return send_from_directory(
        upload_dir,
        filename,
        as_attachment=False
    )


@item_bp.route("/<item_type>/<int:item_id>/image", methods=["POST"])
@token_required
def upload_item_image(item_type, item_id):
    """Upload an item image to Cloudinary and save its URL."""

    if item_type not in ("lost", "found"):
        return jsonify({
            "success": False,
            "message": "item_type must be lost or found"
        }), 400

    uploaded_file = request.files.get("image")

    if not uploaded_file or not uploaded_file.filename:
        return jsonify({
            "success": False,
            "message": "Please select an image to upload"
        }), 400

    try:
        uploaded_file.stream.seek(0, 2)
        file_size = uploaded_file.stream.tell()
        uploaded_file.stream.seek(0)

        if file_size > 5 * 1024 * 1024:
            return jsonify({
                "success": False,
                "message": "Image size must not exceed 5 MB"
            }), 413

        image = Image.open(uploaded_file.stream)
        image.verify()
        image_format = image.format
        uploaded_file.stream.seek(0)

    except (UnidentifiedImageError, OSError, ValueError):
        return jsonify({
            "success": False,
            "message": "Invalid image file. Upload a valid JPG, PNG, or WEBP image"
        }), 400

    allowed_formats = {
        "JPEG": "jpg",
        "PNG": "png",
        "WEBP": "webp"
    }

    if image_format not in allowed_formats:
        return jsonify({
            "success": False,
            "message": "Only JPG, PNG, and WEBP images are allowed"
        }), 400

    cloud_name = os.getenv("CLOUDINARY_CLOUD_NAME")
    api_key = os.getenv("CLOUDINARY_API_KEY")
    api_secret = os.getenv("CLOUDINARY_API_SECRET")

    if not all([cloud_name, api_key, api_secret]):
        return jsonify({
            "success": False,
            "message": "Cloudinary configuration is missing"
        }), 503

    cloudinary.config(
        cloud_name=cloud_name,
        api_key=api_key,
        api_secret=api_secret,
        secure=True
    )

    table = "lost_items" if item_type == "lost" else "found_items"
    id_column = "lost_item_id" if item_type == "lost" else "found_item_id"

    connection, db_error = get_db_connection_with_error()

    if not connection:
        return jsonify({
            "success": False,
            "message": db_error or "Database connection failed"
        }), 503

    cursor = connection.cursor(dictionary=True)
    cloudinary_public_id = None

    try:
        cursor.execute(
            f"SELECT user_id FROM {table} WHERE {id_column} = %s",
            (item_id,)
        )

        item = cursor.fetchone()

        if not item:
            return jsonify({
                "success": False,
                "message": "Item not found"
            }), 404

        if int(item["user_id"]) != int(request.current_user_id):
            return jsonify({
                "success": False,
                "message": "You can only upload images for your own reports"
            }), 403

        uploaded_file.stream.seek(0)

        cloudinary_public_id = (
            f"campustrace/items/{item_type}_{item_id}_{uuid.uuid4().hex}"
        )

        upload_result = cloudinary.uploader.upload(
            uploaded_file.stream,
            public_id=cloudinary_public_id,
            resource_type="image",
            allowed_formats=["jpg", "jpeg", "png", "webp"],
            overwrite=False
        )

        image_url = upload_result["secure_url"]

        if item_type == "lost":
            cursor.execute(
                """INSERT INTO item_images
                (lost_item_id, found_item_id, image_path)
                VALUES (%s, NULL, %s)""",
                (item_id, image_url)
            )
        else:
            cursor.execute(
                """INSERT INTO item_images
                (lost_item_id, found_item_id, image_path)
                VALUES (NULL, %s, %s)""",
                (item_id, image_url)
            )

        image_id = cursor.lastrowid
        connection.commit()

        return jsonify({
            "success": True,
            "message": "Item image uploaded successfully",
            "image_id": image_id,
            "item_type": item_type,
            "item_id": item_id,
            "image_path": image_url,
            "image_url": image_url
        }), 201

    except MySQLError as error:
        connection.rollback()
        print("Item image database error:", error)

        if cloudinary_public_id:
            try:
                cloudinary.uploader.destroy(
                    cloudinary_public_id,
                    resource_type="image"
                )
            except Exception as cleanup_error:
                print("Cloudinary cleanup error:", cleanup_error)

        return jsonify({
            "success": False,
            "message": f"Failed to save item image: {format_mysql_error(error)}"
        }), 500

    except Exception as error:
        connection.rollback()
        print("Item image upload error:", error)

        if cloudinary_public_id:
            try:
                cloudinary.uploader.destroy(
                    cloudinary_public_id,
                    resource_type="image"
                )
            except Exception as cleanup_error:
                print("Cloudinary cleanup error:", cleanup_error)

        return jsonify({
            "success": False,
            "message": "Image upload failed due to a server error"
        }), 500

    finally:
        cursor.close()
        connection.close()
