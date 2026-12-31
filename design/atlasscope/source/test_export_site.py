"""Exercise the real exporter with the design dependencies listed in SPEC.md."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import export_site


class ExportTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.repo = Path(tmp.name) / "AtlasSkills"
        self.site = self.repo.parent / "atlasscope-mcp/website"
        self.app = self.site / "app"
        self.app.mkdir(parents=True)
        (self.site / "components").mkdir()

    def test_sibling_preserves_the_site_preview(self):
        image = self.app / "opengraph-image.png"
        alt = self.app / "opengraph-image.alt.txt"
        image.write_bytes(b"website artwork")
        alt.write_text("Website description")
        with patch.object(export_site, "REPO", self.repo), patch("sys.argv", ["export_site.py"]), \
                patch.dict("os.environ", {}, clear=True):
            export_site.main()
        self.assertTrue((self.site / "components/AtlasScopeLogo.tsx").is_file())
        self.assertEqual(image.read_bytes(), b"website artwork")
        self.assertEqual(alt.read_text(), "Website description")

    def test_default_pair_only_when_both_missing(self):
        image = self.app / "opengraph-image.png"
        alt = self.app / "opengraph-image.alt.txt"
        with patch("sys.argv", ["export_site.py", str(self.site)]):
            alt.write_text("Pending artwork")
            export_site.main()
            self.assertFalse(image.exists())
            self.assertEqual(alt.read_text(), "Pending artwork")
            alt.unlink()
            export_site.main()
            self.assertTrue(image.is_file())
            self.assertEqual(alt.read_text(), "AtlasSkills by AtlasScope\n")

    def test_combined_checkout_and_direct_override(self):
        with patch.dict("os.environ", {"ATLASSCOPE_SITE": str(self.site.parent)}), patch("sys.argv", ["export_site.py"]):
            self.assertEqual(export_site.site_dir(), self.site.resolve())
            with patch("sys.argv", ["export_site.py", str(self.site)]):
                self.assertEqual(export_site.site_dir(), self.site.resolve())
            with patch("sys.argv", ["export_site.py", str(self.site / "missing")]):
                with self.assertRaises(SystemExit):
                    export_site.site_dir()


if __name__ == "__main__":
    unittest.main()
