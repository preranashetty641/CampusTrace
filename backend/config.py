import os

class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "campustrace-development-key")

    DEBUG = True