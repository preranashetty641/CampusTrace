from datetime import date, time


def validate_required_fields(data, required_fields):
    """Check whether all required fields are present and non-empty strings."""
    for field in required_fields:
        value = data.get(field)
        if not isinstance(value, str) or not value.strip():
            return False, f"{field} is required"

    return True, "All required fields are present"


def validate_optional_string(data, field):
    """Validate an optional text field and return its trimmed value or None."""
    value = data.get(field)
    if value is None:
        return True, None, None
    if not isinstance(value, str):
        return False, None, f"{field} must be text"
    trimmed = value.strip()
    return True, (trimmed or None), None


def validate_iso_date(value, field_name):
    """Ensure a date string is valid YYYY-MM-DD."""
    try:
        date.fromisoformat(value.strip())
        return True, None
    except (ValueError, AttributeError):
        return False, f"{field_name} must be a valid date in YYYY-MM-DD format"


def validate_optional_time(value, field_name):
    """Ensure an optional time string is valid HH:MM or HH:MM:SS."""
    if value is None:
        return True, None, None
    if not isinstance(value, str):
        return False, None, f"{field_name} must be a time string (HH:MM or HH:MM:SS)"
    trimmed = value.strip()
    if not trimmed:
        return True, None, None
    try:
        time.fromisoformat(trimmed)
        return True, trimmed, None
    except ValueError:
        return False, None, f"{field_name} must be in HH:MM or HH:MM:SS format"


def validate_item_data(data, item_type):
    """Validate required and optional fields for lost and found item reports."""
    if item_type == "lost":
        date_field = "lost_date"
        time_field = "lost_time"
    elif item_type == "found":
        date_field = "found_date"
        time_field = "found_time"
    else:
        return False, "Invalid item type"

    required_fields = [
        "item_name",
        "category",
        "description",
        "location",
        date_field,
    ]

    is_valid, message = validate_required_fields(data, required_fields)
    if not is_valid:
        return False, message

    is_valid_date, date_msg = validate_iso_date(data[date_field], date_field)
    if not is_valid_date:
        return False, date_msg

    is_valid_time, _, time_msg = validate_optional_time(data.get(time_field), time_field)
    if not is_valid_time:
        return False, time_msg

    for opt_field in ("brand", "colour", "distinguishing_features"):
        ok, _, err = validate_optional_string(data, opt_field)
        if not ok:
            return False, err

    return True, "All fields are valid"
