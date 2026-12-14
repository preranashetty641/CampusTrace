from utils.db_connection import ensure_database_schema, get_db_connection_with_error


ok, schema_message = ensure_database_schema()
if not ok:
    print("Schema check failed:", schema_message)

connection, error = get_db_connection_with_error()

if connection:
    print("Connected to CampusTrace database successfully!")
    connection.close()
else:
    print("Database connection failed:", error)
