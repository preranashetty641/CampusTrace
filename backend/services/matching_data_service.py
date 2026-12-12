from pathlib import Path
from urllib.parse import urlparse

from utils.db_connection import get_db_connection


BACKEND_DIR = Path(__file__).resolve().parents[1]
UPLOADS_DIR = (BACKEND_DIR / "uploads").resolve()


def resolve_image_path(image_path):
    """
    Support Cloudinary HTTPS URLs and existing local image paths.
    """

    if not image_path:
        return None

    try:
        image_path = str(image_path).strip()

        # Allow trusted Cloudinary image URLs.
        parsed_url = urlparse(image_path)

        if parsed_url.scheme == "https":
            if parsed_url.hostname == "res.cloudinary.com":
                return image_path
            return None

        # Reject other absolute URLs.
        if parsed_url.scheme or parsed_url.netloc:
            return None

        relative_path = Path(image_path)

        if relative_path.is_absolute():
            return None

        absolute_path = (BACKEND_DIR / relative_path).resolve()

        # Ensure local images remain inside uploads.
        try:
            absolute_path.relative_to(UPLOADS_DIR)
        except ValueError:
            return None

        if absolute_path.is_file():
            return str(absolute_path)

        return None

    except (OSError, ValueError, TypeError):
        return None


def get_item_image_path(cursor, item_id, item_type):

    if item_type == "lost":
        query = """
            SELECT image_path
            FROM item_images
            WHERE lost_item_id = %s
              AND found_item_id IS NULL
            ORDER BY uploaded_at DESC, image_id DESC
            LIMIT 1
        """

    elif item_type == "found":
        query = """
            SELECT image_path
            FROM item_images
            WHERE found_item_id = %s
              AND lost_item_id IS NULL
            ORDER BY uploaded_at DESC, image_id DESC
            LIMIT 1
        """

    else:
        return None

    cursor.execute(query, (item_id,))
    image_record = cursor.fetchone()

    if not image_record:
        return None

    return resolve_image_path(image_record["image_path"])


def get_item_pair_for_matching(lost_item_id, found_item_id):

    connection = get_db_connection()

    if connection is None:
        return None

    cursor = None

    try:
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                li.lost_item_id,
                li.item_name,
                li.category,
                li.brand,
                li.colour,
                li.description,
                li.location,
                li.lost_date,
                li.lost_time,
                p.distinguishing_features
            FROM lost_items li
            LEFT JOIN private_item_details p
                ON p.lost_item_id = li.lost_item_id
            WHERE li.lost_item_id = %s
        """, (lost_item_id,))

        lost_item = cursor.fetchone()

        cursor.execute("""
            SELECT
                fi.found_item_id,
                fi.item_name,
                fi.category,
                fi.brand,
                fi.colour,
                fi.description,
                fi.location,
                fi.found_date,
                fi.found_time,
                p.distinguishing_features
            FROM found_items fi
            LEFT JOIN private_item_details p
                ON p.found_item_id = fi.found_item_id
            WHERE fi.found_item_id = %s
        """, (found_item_id,))

        found_item = cursor.fetchone()

        if lost_item is None or found_item is None:
            return None

        lost_item["image_path"] = get_item_image_path(
            cursor, lost_item_id, "lost"
        )

        found_item["image_path"] = get_item_image_path(
            cursor, found_item_id, "found"
        )

        return {
            "lost_item": lost_item,
            "found_item": found_item
        }

    except Exception as error:
        print("AI matching data retrieval error:", error)
        return None

    finally:
        if cursor:
            cursor.close()

        connection.close()