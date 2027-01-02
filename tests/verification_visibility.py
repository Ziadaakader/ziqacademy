"""Offline regression test for the migration's actual predicate and UPDATE.
Run with python3 tests/verification_visibility.py. This does not run PL/pgSQL.
"""
from pathlib import Path
import re
import sqlite3
import unittest

migration = (Path(__file__).resolve().parents[1] / "supabase/portal_updates.sql").read_text()
body = migration.split("function public.verify_tutor(", 1)[1].split("$$;", 1)[0]
predicate = re.search(r"first_verification\s*:=\s*([^;]+);", body).group(1)
update = re.search(r"update public\.tutors\s+set\s+[^;]+;", body, re.I).group(0)
# Bind PL/pgSQL locals as parameters while leaving the visibility expression intact.
update = re.sub(r"\b(first_verification|profile_id|rate)\b", r":\1", update)


class VerificationVisibility(unittest.TestCase):
    def check_transition(self, status, visible, expected_first, expected_visible):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.execute("ATTACH DATABASE ':memory:' AS public")
        db.execute("CREATE TABLE public.tutors(id INTEGER, wwcc_status TEXT, visible BOOLEAN, rate_cents_per_hour INTEGER)")
        db.execute("INSERT INTO public.tutors VALUES (1, ?, ?, 5000)", (status, visible))
        first, = db.execute("SELECT " + predicate + " FROM (SELECT wwcc_status AS previous FROM public.tutors)").fetchone()
        self.assertEqual(first, expected_first)
        db.execute(update, dict(first_verification=first, rate=6500, profile_id=1))
        row = db.execute("SELECT wwcc_status, visible, rate_cents_per_hour FROM public.tutors").fetchone()
        self.assertEqual(row, ("verified", expected_visible, 6500))

    def test_first_approval_publishes(self):
        self.check_transition("pending", False, True, True)

    def test_hidden_stays_hidden(self):
        self.check_transition("verified", False, False, False)

    def test_visible_stays_visible(self):
        self.check_transition("verified", True, False, True)


if __name__ == "__main__":
    unittest.main()
