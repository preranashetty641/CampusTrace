from datetime import datetime


def calculate_date_similarity(lost_date, found_date):
    if not lost_date or not found_date:
        return None

    try:
        lost_date = datetime.strptime(
            str(lost_date), "%Y-%m-%d"
        ).date()

        found_date = datetime.strptime(
            str(found_date), "%Y-%m-%d"
        ).date()

        if lost_date == found_date:
            return 100.0

        return 0.0

    except ValueError:
        return None