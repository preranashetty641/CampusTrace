from flask import Blueprint, jsonify, request

item_bp = Blueprint(
    "items",
    __name__,
    url_prefix="/api/items"
)


@item_bp.route("/test", methods=["GET"])
def test_items():
    return jsonify({
        "success": True,
        "message": "CampusTrace Lost & Found API is working!"
    }), 200


@item_bp.route("/lost", methods=["GET"])
def get_lost_items():
    return jsonify({
        "success": True,
        "message": "Lost items endpoint is ready"
    }), 200


@item_bp.route("/found", methods=["GET"])
def get_found_items():
    return jsonify({
        "success": True,
        "message": "Found items endpoint is ready"
    }), 200
@item_bp.route("/lost", methods=["POST"])
def report_lost_item():

    data = request.get_json()

    if not data:
        return jsonify({
            "success": False,
            "message": "Request body must contain JSON data"
        }), 400

    required_fields = [
        "item_name",
        "category",
        "description",
        "location",
        "lost_date"
    ]

    for field in required_fields:
        if not data.get(field):
            return jsonify({
                "success": False,
                "message": f"{field} is required"
            }), 400

    return jsonify({
        "success": True,
        "message": "Lost item details validated successfully"
    }), 200
@item_bp.route("/found", methods=["POST"])
def report_found_item():

    data = request.get_json()

    if not data:
        return jsonify({
            "success": False,
            "message": "Request body must contain JSON data"
        }), 400

    required_fields = [
        "item_name",
        "category",
        "description",
        "location",
        "found_date"
    ]

    for field in required_fields:
        if not data.get(field):
            return jsonify({
                "success": False,
                "message": f"{field} is required"
            }), 400

    return jsonify({
        "success": True,
        "message": "Found item details validated successfully"
    }), 200