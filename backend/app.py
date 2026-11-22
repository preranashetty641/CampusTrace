from flask import Flask
from config import Config

from routes.main_routes import main_bp
from routes.user_routes import user_bp
from routes.item_routes import item_bp


def create_app():
    app = Flask(__name__)

    app.config.from_object(Config)

    # Register application routes
    app.register_blueprint(main_bp)
    app.register_blueprint(user_bp)
    app.register_blueprint(item_bp)

    return app


app = create_app()


if __name__ == "__main__":
    app.run(debug=True, port=5000)