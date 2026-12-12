from PIL import Image
import imagehash


def calculate_image_similarity(lost_image, found_image):
    if not lost_image or not found_image:
        return None

    try:
        lost_hash = imagehash.average_hash(Image.open(lost_image))
        found_hash = imagehash.average_hash(Image.open(found_image))

        difference = lost_hash - found_hash
        similarity = (1 - (difference / 64)) * 100

        return round(max(0.0, similarity), 2)

    except (OSError, ValueError, TypeError) as e:
        print("Image comparison error:", e)
        return 0.0
