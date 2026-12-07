from datetime import datetime

from .text_similarity import calculate_text_similarity
from .image_similarity import calculate_image_similarity
from .location_matching import calculate_location_similarity
from .date_matching import calculate_date_similarity


def get_item_text(item):
    fields = [
        "item_name",
        "category",
        "brand",
        "colour",
        "description",
        "distinguishing_features"
    ]

    return " ".join(
        str(item.get(field, "")).strip()
        for field in fields
        if item.get(field)
    )


def calculate_match(lost_item, found_item):
    lost_text = get_item_text(lost_item)
    found_text = get_item_text(found_item)

    text_score = calculate_text_similarity(
        lost_text, found_text
    )

    image_score = calculate_image_similarity(
        lost_item.get("image_path"),
        found_item.get("image_path")
    )

    location_score = calculate_location_similarity(
        lost_item.get("location"),
        found_item.get("location")
    )

    date_score = calculate_date_similarity(
        lost_item.get("lost_date"),
        found_item.get("found_date")
    )

    scores = [(text_score, 50)]

    if image_score is not None:
        scores.append((image_score, 30))

    if location_score is not None:
        scores.append((location_score, 10))

    if date_score is not None:
        scores.append((date_score, 10))

    total_weight = sum(weight for score, weight in scores)

    overall_score = sum(
        score * weight for score, weight in scores
    ) / total_weight

    overall_score = round(overall_score, 2)

    if overall_score >= 70:
        match_status = "High Match"
    elif overall_score >= 40:
        match_status = "Possible Match"
    else:
        match_status = "Low Match"

    details = [
        f"Text similarity: {text_score}%"
    ]

    if image_score is not None:
        details.append(f"Image similarity: {image_score}%")

    if location_score is not None:
        details.append(f"Location similarity: {location_score}%")

    if date_score is not None:
        details.append(f"Date similarity: {date_score}%")

    lost_time = lost_item.get("lost_time")
    found_time = found_item.get("found_time")

    for time_value in (lost_time, found_time):
        if time_value:
            datetime.strptime(str(time_value), "%H:%M:%S")

    if lost_time or found_time:
        details.append(
            f"Time context: Lost {lost_time or 'Not provided'}, "
            f"Found {found_time or 'Not provided'}"
        )

    return {
        "lost_item_id": lost_item["lost_item_id"],
        "found_item_id": found_item["found_item_id"],
        "text_similarity": text_score,
        "image_similarity": image_score,
        "overall_similarity": overall_score,
        "match_status": match_status,
        "matching_details": "; ".join(details)
    }
