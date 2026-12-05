def calculate_location_similarity(lost_location, found_location):
    if not lost_location or not found_location:
        return None

    lost_location = str(lost_location).strip().lower()
    found_location = str(found_location).strip().lower()

    if lost_location == found_location:
        return 100.0

    return 0.0