from utils.db_connection import get_db_connection


connection = get_db_connection()

if connection:
    print("Connected to CampusTrace database successfully!")
    connection.close()
else:
    print("Database connection failed.")