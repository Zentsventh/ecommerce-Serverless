import io
import unittest

from PIL import Image

from function_app import process_image


class ProcessingTests(unittest.TestCase):
    def test_versions_keep_aspect_ratio(self):
        source = io.BytesIO()
        Image.new("RGB", (1200, 600), "red").save(source, format="JPEG")
        versions = process_image(source.getvalue())
        self.assertEqual(set(versions), {"thumbnail", "catalog", "detail"})
        expected = {"thumbnail": (150, 75), "catalog": (400, 200), "detail": (1000, 500)}
        for name, data in versions.items():
            with Image.open(io.BytesIO(data)) as image:
                self.assertEqual(image.format, "WEBP")
                self.assertEqual(image.size, expected[name])

    def test_invalid_content_is_rejected(self):
        with self.assertRaises(ValueError):
            process_image(b"not an image")

    def test_oversized_content_is_rejected(self):
        with self.assertRaises(ValueError):
            process_image(b"a" * (5 * 1024 * 1024 + 1))


if __name__ == "__main__":
    unittest.main()
