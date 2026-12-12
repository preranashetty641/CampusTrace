
from flask import Flask, jsonify
from flask_cors import CORS
from config import Config

from routes.main_routes import main_bp
from routes.user_routes import user_bp
from routes.item_routes import item_bp
from routes.matching_routes import matching_bp

from utils.db_connection import ensure_database_schema


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    CORS(
        app,
        resources={
            r"/api/*": {"origins": Config.CORS_ORIGINS},
            r"/health": {"origins": Config.CORS_ORIGINS},
        },
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    # Ensure database and required tables exist without disturbing existing data
    ensure_database_schema()

    # Register application routes
    app.register_blueprint(main_bp)
    app.register_blueprint(user_bp)
    app.register_blueprint(item_bp)
    app.register_blueprint(matching_bp)

    @app.errorhandler(400)
    def bad_request(_error):
        return jsonify({
            "success": False,
            "message": "Bad request"
        }), 400

    @app.errorhandler(404)
    def not_found(_error):
        return jsonify({
            "success": False,
            "message": "Requested endpoint not found"
        }), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify({
            "success": False,
            "message": "HTTP method not allowed for this endpoint"
        }), 405

    @app.errorhandler(500)
    def internal_server_error(_error):
        return jsonify({
            "success": False,
            "message": "Internal server error"
        }), 500

    return app


app = create_app()


if __name__ == "__main__":
    app.run(debug=Config.DEBUG, port=5000)
