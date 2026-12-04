from flask import Blueprint, jsonify
from utils.db_connection import get_db_connection_with_error

main_bp = Blueprint("main", __name__)


@main_bp.route("/")
def home():
    return jsonify({
        "message": "Welcome to CampusTrace Backend!",
        "status": "Running successfully",
        "endpoints": {
            "health": "/health",
            "users": "/api/users",
            "items": "/api/items",
        },
    })


@main_bp.route("/health")
def health():
    connection, db_error = get_db_connection_with_error()
    if not connection:
        return jsonify({
            "success": False,
            "status": "degraded",
            "database": "disconnected",
            "message": db_error or "Database connection failed",
        }), 503

    cursor = connection.cursor()
    try:
        cursor.execute("SELECT 1")
        cursor.fetchone()
        return jsonify({
            "success": True,
            "status": "healthy",
            "database": "connected",
        }), 200
    except Exception as error:
        return jsonify({
            "success": False,
            "status": "degraded",
            "database": "error",
            "message": str(error),
        }), 503
    finally:
        cursor.close()
        connection.close()
