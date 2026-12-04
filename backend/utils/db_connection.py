import mysql.connector
from mysql.connector import errorcode
from config import Config


def format_mysql_error(error):
    """Return a clear, user-readable message for common MySQL errors."""
    errno = getattr(error, "errno", None)
    if errno == errorcode.ER_ACCESS_DENIED_ERROR:
        return "Database access denied. Check DB_USER and DB_PASSWORD in backend configuration."
    if errno == errorcode.ER_BAD_DB_ERROR:
        return f"Database '{Config.DB_NAME}' does not exist."
    if errno == errorcode.ER_NO_SUCH_TABLE:
        return f"Missing required database table: {error.msg}"
    if errno in (2002, 2003, 2005, 2006, 2013):
        return (
            f"Cannot connect to MySQL server at {Config.DB_HOST}:{Config.DB_PORT}. "
            "Ensure the MySQL service is running."
        )
    return str(error)


def get_db_connection_with_error():
    """Create and return (connection, error_message) for the campus_trace database."""
    try:
        connection = mysql.connector.connect(
            host=Config.DB_HOST,
            port=Config.DB_PORT,
            user=Config.DB_USER,
            password=Config.DB_PASSWORD,
            database=Config.DB_NAME,
            connection_timeout=5,
        )
        return connection, None
    except mysql.connector.Error as error:
        message = format_mysql_error(error)
        print("Database connection error:", message)
        return None, message


def get_db_connection():
    """Return an open MySQL connection, or None if the connection fails."""
    connection, _ = get_db_connection_with_error()
    return connection


def ensure_database_schema():
    """Idempotently ensure the campus_trace database and required tables exist."""
    connection = None
    cursor = None
    try:
        connection = mysql.connector.connect(
            host=Config.DB_HOST,
            port=Config.DB_PORT,
            user=Config.DB_USER,
            password=Config.DB_PASSWORD,
            connection_timeout=5,
        )
        cursor = connection.cursor()
        cursor.execute(
            f"CREATE DATABASE IF NOT EXISTS `{Config.DB_NAME}` "
            "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
        )
        cursor.execute(f"USE `{Config.DB_NAME}`")

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS `users` (
              `user_id` INT NOT NULL AUTO_INCREMENT,
              `full_name` VARCHAR(150) NOT NULL,
              `email` VARCHAR(255) NOT NULL,
              `password_hash` VARCHAR(255) NOT NULL,
              `role` VARCHAR(50) NOT NULL DEFAULT 'user',
              `account_status` VARCHAR(50) NOT NULL DEFAULT 'active',
              `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (`user_id`),
              UNIQUE KEY `uq_users_email` (`email`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS `lost_items` (
              `lost_item_id` INT NOT NULL AUTO_INCREMENT,
              `user_id` INT NOT NULL,
              `item_name` VARCHAR(255) NOT NULL,
              `category` VARCHAR(100) NOT NULL,
              `brand` VARCHAR(100) DEFAULT NULL,
              `colour` VARCHAR(100) DEFAULT NULL,
              `description` TEXT NOT NULL,
              `lost_date` DATE NOT NULL,
              `lost_time` TIME DEFAULT NULL,
              `location` VARCHAR(255) NOT NULL,
              `status` VARCHAR(50) NOT NULL DEFAULT 'open',
              `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (`lost_item_id`),
              KEY `idx_lost_items_user_id` (`user_id`),
              KEY `idx_lost_items_created_at` (`created_at`),
              CONSTRAINT `fk_lost_items_user`
                FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`)
                ON DELETE CASCADE ON UPDATE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS `found_items` (
              `found_item_id` INT NOT NULL AUTO_INCREMENT,
              `user_id` INT NOT NULL,
              `item_name` VARCHAR(255) NOT NULL,
              `category` VARCHAR(100) NOT NULL,
              `brand` VARCHAR(100) DEFAULT NULL,
              `colour` VARCHAR(100) DEFAULT NULL,
              `description` TEXT NOT NULL,
              `found_date` DATE NOT NULL,
              `found_time` TIME DEFAULT NULL,
              `location` VARCHAR(255) NOT NULL,
              `status` VARCHAR(50) NOT NULL DEFAULT 'open',
              `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (`found_item_id`),
              KEY `idx_found_items_user_id` (`user_id`),
              KEY `idx_found_items_created_at` (`created_at`),
              CONSTRAINT `fk_found_items_user`
                FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`)
                ON DELETE CASCADE ON UPDATE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS `private_item_details` (
              `detail_id` INT NOT NULL AUTO_INCREMENT,
              `lost_item_id` INT DEFAULT NULL,
              `found_item_id` INT DEFAULT NULL,
              `distinguishing_features` TEXT NOT NULL,
              `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (`detail_id`),
              KEY `idx_private_lost_item` (`lost_item_id`),
              KEY `idx_private_found_item` (`found_item_id`),
              CONSTRAINT `fk_private_lost_item`
                FOREIGN KEY (`lost_item_id`) REFERENCES `lost_items` (`lost_item_id`)
                ON DELETE CASCADE ON UPDATE CASCADE,
              CONSTRAINT `fk_private_found_item`
                FOREIGN KEY (`found_item_id`) REFERENCES `found_items` (`found_item_id`)
                ON DELETE CASCADE ON UPDATE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )

        connection.commit()
        return True, "Schema verified"
    except mysql.connector.Error as error:
        message = format_mysql_error(error)
        print("Schema initialization warning:", message)
        return False, message
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()
