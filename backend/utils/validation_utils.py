def validate_required_fields(data, required_fields):
    """Check whether all required fields are present and non-empty."""

    for field in required_fields:
        if field not in data or not str(data[field]).strip():
            return False, f"{field} is required"

    return True, "All required fields are present"


def validate_item_data(data, item_type):
    """Validate required fields for lost and found item reports."""

    if item_type == "lost":
        required_fields = [
            "item_name",
            "category",
            "description",
            "location",
            "lost_date"
        ]

    elif item_type == "found":
        required_fields = [
            "item_name",
            "category",
            "description",
            "location",
            "found_date"
        ]

    else:
        return False, "Invalid item type"

    return validate_required_fields(data, required_fields)