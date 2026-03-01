import os
import pytest
from unittest.mock import AsyncMock, patch
from media_platform.douyin.core import DouYinCrawler
import config


@pytest.mark.asyncio
async def test_follow_mode_flow():
    config.DY_CREATOR_ID_LIST = ["https://v.douyin.com/test/"]
    config.FOLLOW_MODE_VIDEO_LIMIT = 2
    config.FOLLOW_MODE_COMMENT_LIMIT = 1

    with patch("media_platform.douyin.core.DouYinClient"), patch("media_platform.douyin.core.douyin_store") as mock_store, patch("media_platform.douyin.core.parse_creator_info_from_url") as mock_parse:
        mock_store.save_creator = AsyncMock()
        mock_parse.return_value.sec_user_id = "sec_uid_123"

        crawler = DouYinCrawler()
        crawler.dy_client = AsyncMock()
        crawler.dy_client.get_user_info.return_value = {"uid": "uid_123"}
        crawler.dy_client.get_user_aweme_posts.return_value = {
            "aweme_list": [
                {"aweme_id": "a1"},
                {"aweme_id": "a2"},
            ]
        }

        async def mock_batch(ids):
            for vid in ids:
                crawler.recorder.add_record(vid)

        crawler.fetch_creator_video_detail = AsyncMock()
        crawler.batch_get_note_comments = AsyncMock(side_effect=mock_batch)
        crawler.recorder.record_file = "data/record/test_integration_videos.json"
        crawler.recorder.record_data = {}

        await crawler.get_creators_and_videos_follow_mode()

        assert crawler.recorder.is_crawled("a1")
        assert crawler.recorder.is_crawled("a2")

        if os.path.exists(crawler.recorder.record_file):
            os.remove(crawler.recorder.record_file)
