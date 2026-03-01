import pytest
from base.base_crawler import AbstractCrawler

class MockCrawler(AbstractCrawler):
    async def start(self): pass
    async def search(self): pass
    async def launch_browser(self, *args, **kwargs): pass

@pytest.fixture
def crawler():
    crawler = MockCrawler()
    crawler.recorder.record_file = "data/record/test_base_crawler_videos.json"
    crawler.recorder.record_data = {}
    return crawler

def test_check_and_filter_new_videos(crawler):
    crawler.recorder.add_record("crawled_id")
    
    video_list = [
        {"aweme_id": "crawled_id", "title": "Old Video"},
        {"aweme_id": "new_id", "title": "New Video"}
    ]
    
    new_videos = crawler.check_and_filter_new_videos(video_list, id_key="aweme_id")
    
    assert len(new_videos) == 1
    assert new_videos[0]["aweme_id"] == "new_id"
    
    import os
    if os.path.exists(crawler.recorder.record_file):
        os.remove(crawler.recorder.record_file)
