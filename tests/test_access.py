"""The clock and the local stop switch decide whether data may be read."""

import os
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from serve import scope_allowed


class AccessTests(unittest.TestCase):
    def test_deadline(self):
        self.assertTrue(
            scope_allowed(datetime(2027, 2, 3, 22, 59, 59, tzinfo=timezone.utc))
        )
        self.assertFalse(
            scope_allowed(datetime(2027, 2, 3, 23, 0, tzinfo=timezone.utc))
        )

    def test_process_stop(self):
        during = datetime(2026, 12, 13, tzinfo=timezone.utc)
        with patch.dict(os.environ, {"STL_STOP": "1"}):
            self.assertFalse(scope_allowed(during))


if __name__ == "__main__":
    unittest.main()
