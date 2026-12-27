from pathlib import Path
import sys, unittest
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'plugin/bin'))
import collect

class PublicSources(unittest.TestCase):
    @patch('collect.http.client.HTTPSConnection')
    def test_only_exact_sources(self,connect):
        for url in ('https://openai.com/private','http://openai.com/news/rss.xml','https://example.org'):
            with self.assertRaises(ValueError):
                collect.fetch(url)
        connect.assert_not_called()

    @patch('collect.http.client.HTTPSConnection')
    def test_no_redirect_or_oversized_response(self,connect):
        response=connect.return_value.getresponse.return_value.__enter__.return_value
        for status in (302,200):
            response.status=status
            response.read.return_value=b'x'*6000001
            with self.assertRaises(ValueError):
                collect.fetch(collect.SOURCES['OpenAI'])
            connect.return_value.close.assert_called()
