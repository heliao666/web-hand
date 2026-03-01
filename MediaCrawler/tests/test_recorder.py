import os
import json
import time
import pytest
from tools.recorder import CrawlerRecorder
from config import base_config

base_config.ENABLE_RECORDER_BACKUP = False
base_config.RECORD_EXPIRATION_DAYS = 1

@pytest.fixture
def recorder():
    test_file = "data/record/test_crawled_videos.json"
    if os.path.exists(test_file):
        os.remove(test_file)
    recorder = CrawlerRecorder(record_file=test_file)
    yield recorder
    if os.path.exists(test_file):
        os.remove(test_file)

def test_add_and_check_record(recorder):
    aweme_id = "123456789"
    assert not recorder.is_crawled(aweme_id)
    
    recorder.add_record(aweme_id)
    assert recorder.is_crawled(aweme_id)
    
    with open(recorder.record_file, 'r') as f:
        data = json.load(f)
        assert aweme_id in data
        assert data[aweme_id]["platform"] == "dy"

def test_persistence(recorder):
    aweme_id = "987654321"
    recorder.add_record(aweme_id)
    
    new_recorder = CrawlerRecorder(record_file=recorder.record_file)
    assert new_recorder.is_crawled(aweme_id)

def test_auto_archive(recorder):
    expired_id = "expired_video"
    expired_ts = int(time.time() * 1000) - (2 * 24 * 60 * 60 * 1000)
    
    recorder.record_data[expired_id] = {
        "last_crawl_ts": expired_ts,
        "platform": "dy"
    }
    recorder.save()
    
    recorder._auto_archive()
    
    assert not recorder.is_crawled(expired_id)
    
    archive_file = os.path.join(os.path.dirname(recorder.record_file), "archived_videos.json")
    assert os.path.exists(archive_file)
    with open(archive_file, 'r') as f:
        data = json.load(f)
        assert expired_id in data
    
    if os.path.exists(archive_file):
        os.remove(archive_file)
