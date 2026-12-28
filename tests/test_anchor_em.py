import runpy
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch


class AnchorTest(unittest.TestCase):
    def test_line_metrics(self):
        fontforge = Mock()
        with patch.dict(sys.modules, fontforge=fontforge):
            anchor = runpy.run_path(str(Path(__file__).parents[1] / "scripts/anchor-em.py"))["anchor"]

        for size, top, depth, expected_top in [
            (6, 7, 1, 7),
            (10, 10, 2, 10),
            (12, 11, 3, 11),
            (14, 14, 3, 15),
            (16, 14, 3, 15),
            (18, 18, 3, 19),
            (20, 20, 4, 20),
            (32, 27, 5, 27),
            (15, 13, 3, 14),
        ]:
            with self.subTest(size=size):
                font = fontforge.open.return_value = Mock(em=size * 128)
                anchor("test.ttf", size, top * 128, -depth * 128)
                self.assertEqual(font.ascent, (size - depth) * 128)
                self.assertEqual(font.descent, depth * 128)
                for ascent, descent in [
                    (font.hhea_ascent, -font.hhea_descent),
                    (font.os2_typoascent, -font.os2_typodescent),
                    (font.os2_winascent, font.os2_windescent),
                ]:
                    self.assertEqual((ascent, descent), (expected_top * 128, depth * 128))
