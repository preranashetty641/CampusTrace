from flask import Blueprint, jsonify

main_bp = Blueprint("main", __name__)


@main_bp.route("/")
def home():
    return jsonify({
        "message": "Welcome to CampusTrace Backend!",
        "status": "Running successfully"
    })


@main_bp.route("/health")
def health():
    return jsonify({
        "status": "healthy"
    })