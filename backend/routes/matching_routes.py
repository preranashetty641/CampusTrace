
from flask import Blueprint, jsonify, request
from mysql.connector import Error as MySQLError

from services.matching_data_service import get_item_pair_for_matching
from utils.db_connection import get_db_connection_with_error
from utils.auth_decorators import token_required


matching_bp = Blueprint("matching", __name__, url_prefix="/api/matches")


def is_positive_integer(value):
    return isinstance(value, int) and not isinstance(value, bool) and value > 0


def get_connection():
    connection, db_error = get_db_connection_with_error()

    if connection is None:
        print("Matching database connection error:", db_error)

    return connection


@matching_bp.route("", methods=["POST"])
@token_required
def create_match():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "A valid JSON request body is required."
        }), 400

    lost_item_id = data.get("lost_item_id")
    found_item_id = data.get("found_item_id")

    if not is_positive_integer(lost_item_id) or not is_positive_integer(found_item_id):
        return jsonify({
            "success": False,
            "message": "lost_item_id and found_item_id must be positive integers."
        }), 400

    # Any authenticated user can run AI matching on public reports.
    # Ownership is checked separately when accepting or rejecting a match.
    item_pair = get_item_pair_for_matching(lost_item_id, found_item_id)

    if item_pair is None:
        return jsonify({
            "success": False,
            "message": "Lost item or found item was not found."
        }), 404

    try:
        # Import AI matching only when this endpoint is requested.
        from ai_matching.matcher import calculate_match

        result = calculate_match(
            item_pair["lost_item"],
            item_pair["found_item"]
        )

        ai_assessment = result["match_status"]

        matching_details = (
            f"AI assessment: {ai_assessment}; "
            f"Text similarity: {result['text_similarity']}; "
            f"Image similarity: {result['image_similarity']}; "
            f"Overall similarity: {result['overall_similarity']}; "
            f"Details: {result['matching_details']}"
        )

        connection = get_connection()

        if connection is None:
            return jsonify({
                "success": False,
                "message": "Database connection failed."
            }), 503

        cursor = None

        try:
            cursor = connection.cursor()

            cursor.execute("""
                INSERT INTO matches (
                    lost_item_id,
                    found_item_id,
                    text_similarity,
                    image_similarity,
                    overall_similarity,
                    match_status,
                    matching_details
                )
                VALUES (%s, %s, %s, %s, %s, 'pending', %s)
                ON DUPLICATE KEY UPDATE
                    match_id = LAST_INSERT_ID(match_id),
                    text_similarity = VALUES(text_similarity),
                    image_similarity = VALUES(image_similarity),
                    overall_similarity = VALUES(overall_similarity),
                    matching_details = VALUES(matching_details)
            """, (
                lost_item_id,
                found_item_id,
                result["text_similarity"],
                result["image_similarity"],
                result["overall_similarity"],
                matching_details
            ))

            match_id = cursor.lastrowid

            cursor.execute("""
                SELECT match_status
                FROM matches
                WHERE match_id = %s
            """, (match_id,))

            saved_match = cursor.fetchone()

            if saved_match is None:
                raise Exception("Could not retrieve the saved match.")

            workflow_status = saved_match[0]
            connection.commit()

            return jsonify({
                "success": True,
                "message": "AI matching completed and match saved successfully.",
                "match": {
                    "match_id": match_id,
                    "lost_item_id": lost_item_id,
                    "found_item_id": found_item_id,
                    "text_similarity": result["text_similarity"],
                    "image_similarity": result["image_similarity"],
                    "overall_similarity": result["overall_similarity"],
                    "ai_assessment": ai_assessment,
                    "match_status": workflow_status
                }
            }), 201

        except Exception:
            connection.rollback()
            raise

        finally:
            if cursor is not None:
                cursor.close()
            connection.close()

    except MySQLError as error:
        print("AI matching database error:", error)
        return jsonify({
            "success": False,
            "message": "Could not save the AI match."
        }), 500

    except Exception as error:
        print("AI matching error:", error)
        return jsonify({
            "success": False,
            "message": "AI matching could not be completed."
        }), 500


@matching_bp.route("/<int:match_id>/decision", methods=["PATCH"])
@token_required
def update_match_decision(match_id):
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "A valid JSON request body is required."
        }), 400

    decision = data.get("decision")

    if decision not in ("accepted", "rejected"):
        return jsonify({
            "success": False,
            "message": "Decision must be either 'accepted' or 'rejected'."
        }), 400

    connection = get_connection()

    if connection is None:
        return jsonify({
            "success": False,
            "message": "Database connection failed."
        }), 503

    cursor = None

    try:
        cursor = connection.cursor()

        cursor.execute("""
            SELECT
                m.match_status,
                li.user_id,
                fi.user_id
            FROM matches m
            JOIN lost_items li
                ON li.lost_item_id = m.lost_item_id
            JOIN found_items fi
                ON fi.found_item_id = m.found_item_id
            WHERE m.match_id = %s
            FOR UPDATE
        """, (match_id,))

        saved_match = cursor.fetchone()

        if saved_match is None:
            connection.rollback()
            return jsonify({
                "success": False,
                "message": "Match not found."
            }), 404

        current_status = saved_match[0]
        lost_owner_id = saved_match[1]
        found_owner_id = saved_match[2]

        # Only the owners of either report can make a decision.
        if request.current_user_id not in (lost_owner_id, found_owner_id):
            connection.rollback()
            return jsonify({
                "success": False,
                "message": "You are not authorized to decide this match."
            }), 403

        if current_status != "pending":
            connection.rollback()
            return jsonify({
                "success": False,
                "message": f"This match has already been {current_status}."
            }), 409

        cursor.execute("""
            UPDATE matches
            SET match_status = %s
            WHERE match_id = %s
              AND match_status = 'pending'
        """, (decision, match_id))

        if cursor.rowcount != 1:
            connection.rollback()
            return jsonify({
                "success": False,
                "message": "The match decision could not be updated."
            }), 409

        connection.commit()

        return jsonify({
            "success": True,
            "message": f"Match successfully {decision}.",
            "match": {
                "match_id": match_id,
                "match_status": decision
            }
        }), 200

    except MySQLError as error:
        connection.rollback()
        print("Match decision database error:", error)

        return jsonify({
            "success": False,
            "message": "Could not update the match decision."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()
        connection.close()
