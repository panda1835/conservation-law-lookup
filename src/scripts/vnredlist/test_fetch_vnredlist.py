#!/usr/bin/env python3
"""Offline smoke tests for Vietnam Red List extraction."""

from unittest import TestCase, main
from unittest.mock import Mock

from bs4 import BeautifulSoup

from fetch_vnredlist_status import (
    extract_status,
    fetch_conservation_status,
    scientific_name_to_url_slug,
)

HTML = "<h1>Elephas maximus (Linnaeus, 1758)</h1><h3>Phân hạng bảo tồn</h3><p>EN</p>"


class VietnamRedListTests(TestCase):
    def test_scientific_name_to_slug_preserves_infraspecific_rank(self):
        self.assertEqual(scientific_name_to_url_slug("Abies delavayi subsp. fansipanensis"),
                         "abies-delavayi-fansipanensis")

    def test_extract_status_from_labeled_section(self):
        self.assertEqual(extract_status(BeautifulSoup(HTML, "html.parser")), "EN")
        self.assertIsNone(extract_status(BeautifulSoup("<p>CR</p>", "html.parser")))

    def test_fetch_matches_page_taxon(self):
        session = Mock()
        page = session.get.return_value
        page.content = HTML.encode()
        page.url = "http://vnredlist.vast.vn/elephas-maximus/"
        page.status_code = 200
        self.assertEqual(fetch_conservation_status(session, ("Elephas", "maximus")),
                         ("EN", page.url))
        self.assertIsNone(fetch_conservation_status(session, ("Elephas", "maximus", "indicus")))


if __name__ == "__main__":
    main()
