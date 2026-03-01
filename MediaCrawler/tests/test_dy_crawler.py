import pytest
from unittest.mock import AsyncMock, patch
from media_platform.douyin.core import DouYinCrawler
import config

@pytest.fixture
def dy_crawler():
    with patch("media_platform.douyin.core.DouYinClient"):
        with patch("media_platform.douyin.core.douyin_store") as MockStore:
            MockStore.update_douyin_aweme = AsyncMock()
            MockStore.save_creator = AsyncMock()
            crawler = DouYinCrawler()
            crawler.dy_client = AsyncMock()
            crawler.recorder.record_file = "data/record/test_dy_crawler_videos.json"
            crawler.recorder.record_data = {}
            yield crawler
            import os
            if os.path.exists(crawler.recorder.record_file):
                os.remove(crawler.recorder.record_file)

@pytest.mark.asyncio
async def test_search_deduplication(dy_crawler):
    dy_crawler.dy_client.search_info_by_keyword.return_value = {
        "extra": {"logid": "logid"},
        "data": [
            {"aweme_info": {"aweme_id": "old_id"}},
            {"aweme_info": {"aweme_id": "new_id"}}
        ]
    }
    dy_crawler.recorder.add_record("old_id")

    dy_crawler.get_aweme_media = AsyncMock()
    dy_crawler.batch_get_note_comments = AsyncMock()

    config.CRAWLER_MAX_NOTES_COUNT = 20
    config.MAX_SEARCH_PAGES_LIMIT = 1
    config.KEYWORDS = "test"
    config.START_PAGE = 1
    config.CRAWLER_MAX_SLEEP_SEC = 0
    
    await dy_crawler.search()

    dy_crawler.batch_get_note_comments.assert_called_once_with(["new_id"])

@pytest.mark.asyncio
async def test_follow_mode_deduplication(dy_crawler):
    config.DY_CREATOR_ID_LIST = ["https://v.douyin.com/test/"]
    config.FOLLOW_MODE_VIDEO_LIMIT = 2

    with patch("media_platform.douyin.core.parse_creator_info_from_url") as mock_parse:
        mock_parse.return_value.sec_user_id = "sec_uid_123"

        dy_crawler.dy_client.get_user_info.return_value = {"uid": "uid_123"}
        dy_crawler.dy_client.get_user_aweme_posts.return_value = {
            "aweme_list": [
                {"aweme_id": "vid_1", "desc": "Newest"},
                {"aweme_id": "vid_2", "desc": "Old"},
                {"aweme_id": "vid_3", "desc": "Older"}
            ]
        }

        dy_crawler.recorder.add_record("vid_2")

        dy_crawler.fetch_creator_video_detail = AsyncMock()
        async def mock_batch(ids):
            for vid in ids:
                dy_crawler.recorder.add_record(vid)

        dy_crawler.batch_get_note_comments = AsyncMock(side_effect=mock_batch)

        await dy_crawler.get_creators_and_videos_follow_mode()

        dy_crawler.dy_client.get_user_aweme_posts.assert_called_once()

        call_args = dy_crawler.fetch_creator_video_detail.call_args[0][0]
        assert len(call_args) == 1
        assert call_args[0]["aweme_id"] == "vid_1"

        dy_crawler.batch_get_note_comments.assert_called_once_with(["vid_1"])

        assert dy_crawler.recorder.is_crawled("vid_1")
