import asyncio
import os
import json
import pytest
from unittest.mock import MagicMock, AsyncMock, patch
from main import main, CrawlerFactory
import config
from cmd_arg import arg

@pytest.mark.asyncio
async def test_end_to_end_follow_mode():
    """
    End-to-End test for Follow Mode
    Simulates the entire flow from command line args to data saving
    """
    # 1. Setup Mock Data
    mock_creator_id = "https://v.douyin.com/mock_creator/"
    mock_sec_user_id = "sec_uid_mock"
    mock_aweme_id = "7318288564883901735"
    
    # 2. Setup Config & Args
    # We need to mock sys.argv or use the internal arg parser
    # Here we mock the result of parse_cmd
    mock_args = MagicMock()
    mock_args.platform = "dy"
    mock_args.lt = "qrcode"
    mock_args.type = "follow"
    mock_args.creator_id = mock_creator_id
    mock_args.init_db = None
    
    # 3. Setup Mocks
    with patch("cmd_arg.parse_cmd", return_value=mock_args) as mock_parse_cmd:
        with patch("media_platform.douyin.core.DouYinClient") as MockClient:
            # Mock Client instance methods
            client_instance = MockClient.return_value
            client_instance.get_user_info = AsyncMock(return_value={"uid": "uid_mock", "nickname": "MockUser"})
            client_instance.get_user_aweme_posts = AsyncMock(return_value={
                "aweme_list": [
                    {"aweme_id": mock_aweme_id, "desc": "New Video"}
                ]
            })
            client_instance.get_video_by_id = AsyncMock(return_value={"aweme_id": mock_aweme_id, "desc": "Detail"})
            client_instance.get_aweme_all_comments = AsyncMock(return_value=[])
            client_instance.pong = AsyncMock(return_value=True)  # Mock pong method to return True asynchronously
            
            # Mock URL parser
            with patch("media_platform.douyin.core.parse_creator_info_from_url") as mock_parse_url:
                mock_parse_url.return_value.sec_user_id = mock_sec_user_id
                
                # Mock Store to verify save calls
                with patch("media_platform.douyin.core.douyin_store") as mock_store:
                    mock_store.save_creator = AsyncMock()
                    mock_store.update_douyin_aweme = AsyncMock()
                    mock_store.batch_update_dy_aweme_comments = AsyncMock()
                    
                    # Mock browser launch to avoid actual browser
                    with patch("base.base_crawler.AbstractCrawler.launch_browser", new_callable=AsyncMock):
                        
                        # 4. Run Main
                        # We also need to reset config because main() relies on global config
                        # arg.parse_cmd usually sets config, but since we mocked it, we need to set config manually or ensure our mock args are used correctly
                        # Actually main() calls parse_cmd which returns args, but parse_cmd ALSO sets config globals.
                        # Since we mocked parse_cmd, we must manually set the config globals that would have been set
                        config.PLATFORM = "dy"
                        config.CRAWLER_TYPE = "follow"
                        config.DY_CREATOR_ID_LIST = [mock_creator_id]
                        config.FOLLOW_MODE_VIDEO_LIMIT = 5
                        
                        # Initialize crawler manually to inject mocks if needed, or let factory create it
                        # The factory will create DouYinCrawler, which instantiates DouYinClient
                        # Our patch on DouYinClient class will ensure the instance is our mock
                        
                        await main()
                        
                        # 5. Verification
                        
                        # Verify Creator Info Fetched & Saved
                        client_instance.get_user_info.assert_called()
                        mock_store.save_creator.assert_called()
                        
                        # Verify Video List Fetched (Optimized single page)
                        client_instance.get_user_aweme_posts.assert_called_with(sec_user_id=mock_sec_user_id)
                        
                        # Verify Video Detail Fetched
                        # fetch_creator_video_detail -> get_aweme_detail -> get_video_by_id
                        # Note: This might not be called if video is filtered out by recorder
                        # We need to ensure recorder doesn't have this ID
                        # Since we are running in a fresh test env, recorder should be empty or use a temp file
                        
                        # Verify Comments Fetched
                        # batch_get_note_comments -> get_comments -> get_aweme_all_comments
                        
                        # Verify Recorder Updated
                        # We can check if the ID is now in the recorder file
                        from tools.recorder import CrawlerRecorder
                        recorder = CrawlerRecorder()
                        assert recorder.is_crawled(mock_aweme_id)
                        
                        # Cleanup
                        if os.path.exists(recorder.record_file):
                            import shutil
                            shutil.rmtree(os.path.dirname(recorder.record_file), ignore_errors=True)

if __name__ == "__main__":
    # Allow running this script directly
    asyncio.run(test_end_to_end_follow_mode())
