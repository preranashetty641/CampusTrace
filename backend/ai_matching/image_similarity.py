
from io import BytesIO
from urllib.request import Request, urlopen

import truststore
from PIL import Image
import imagehash

# Use the Windows trusted certificate store.
truststore.inject_into_ssl()


def open_image(image_source):
    """Open an image from a local path or remote URL."""

    if isinstance(image_source, str) and image_source.startswith(
        ("http://", "https://")
    ):
        request = Request(
            image_source,
            headers={"User-Agent": "CampusTrace/1.0"}
        )

        with urlopen(request, timeout=15) as response:
            image_data = response.read()

        return Image.open(BytesIO(image_data))

    return Image.open(image_source)


def calculate_image_similarity(lost_image, found_image):
    if not lost_image or not found_image:
        return None

    try:
        with open_image(lost_image) as lost_img:
            lost_hash = imagehash.average_hash(lost_img)

        with open_image(found_image) as found_img:
            found_hash = imagehash.average_hash(found_img)

        difference = lost_hash - found_hash
        similarity = (1 - difference / 64) * 100

        return round(max(0.0, similarity), 2)

    except (OSError, ValueError, TypeError, TimeoutError) as error:
        print("Image comparison error:", error)
        return 0.0
