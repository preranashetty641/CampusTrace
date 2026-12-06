from PIL import Image
import imagehash


def calculate_image_similarity(lost_image, found_image):

    if not lost_image or not found_image:
        return None

    try:
        lost_hash = imagehash.phash(Image.open(lost_image))
        found_hash = imagehash.phash(Image.open(found_image))

        difference = lost_hash - found_hash

        similarity = (1 - (difference / 64)) * 100

        return max(0.0, similarity)

    except (OSError, ValueError, TypeError) as e:
        print("Image comparison error:", e)
        return 0.0
