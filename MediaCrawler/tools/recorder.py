import json
import os
import time
import shutil
from typing import Dict
import portalocker
from config import base_config


class CrawlerRecorder:
    def __init__(self, record_file: str = "data/record/crawled_videos.json"):
        self.record_file = record_file
        self.backup_dir = "data/backup"
        self.record_data: Dict[str, Dict] = {}
        self._ensure_dir()
        self._auto_backup()
        self.load()
        self._auto_archive()

    def _ensure_dir(self):
        os.makedirs(os.path.dirname(self.record_file), exist_ok=True)
        os.makedirs(self.backup_dir, exist_ok=True)

    def _auto_backup(self):
        if not getattr(base_config, "ENABLE_RECORDER_BACKUP", True):
            return

        if os.path.exists(self.record_file):
            timestamp = int(time.time())
            backup_file = os.path.join(self.backup_dir, f"crawled_videos_backup_{timestamp}.json")
            try:
                shutil.copy2(self.record_file, backup_file)
                backups = sorted([f for f in os.listdir(self.backup_dir) if f.startswith("crawled_videos_backup_")])
                if len(backups) > 5:
                    for old_backup in backups[:-5]:
                        os.remove(os.path.join(self.backup_dir, old_backup))
            except Exception as e:
                print(f"[CrawlerRecorder] Backup failed: {e}")

    def load(self):
        if not os.path.exists(self.record_file):
            self.record_data = {}
            return

        try:
            with open(self.record_file, "r", encoding="utf-8") as f:
                portalocker.lock(f, portalocker.LOCK_SH)
                try:
                    content = f.read()
                    if content:
                        self.record_data = json.loads(content)
                    else:
                        self.record_data = {}
                finally:
                    portalocker.unlock(f)
        except Exception as e:
            print(f"[CrawlerRecorder] Load record failed: {e}")
            self.record_data = {}

    def save(self):
        try:
            with open(self.record_file, "w", encoding="utf-8") as f:
                portalocker.lock(f, portalocker.LOCK_EX)
                try:
                    json.dump(self.record_data, f, ensure_ascii=False, indent=2)
                finally:
                    portalocker.unlock(f)
        except Exception as e:
            print(f"[CrawlerRecorder] Save record failed: {e}")

    def is_crawled(self, aweme_id: str) -> bool:
        return str(aweme_id) in self.record_data

    def add_record(self, aweme_id: str, platform: str = "dy"):
        self.record_data[str(aweme_id)] = {
            "last_crawl_ts": int(time.time() * 1000),
            "platform": platform,
        }
        self.save()

    def _auto_archive(self):
        expiration_days = getattr(base_config, "RECORD_EXPIRATION_DAYS", 30)
        if expiration_days <= 0:
            return

        current_ts = int(time.time() * 1000)
        expiration_ms = expiration_days * 24 * 60 * 60 * 1000

        new_data = {}
        archived_data = {}
        has_changes = False

        for aid, data in self.record_data.items():
            if current_ts - data.get("last_crawl_ts", 0) > expiration_ms:
                archived_data[aid] = data
                has_changes = True
            else:
                new_data[aid] = data

        if has_changes:
            self.record_data = new_data
            self.save()

            archive_file = os.path.join(os.path.dirname(self.record_file), "archived_videos.json")
            existing_archive = {}
            if os.path.exists(archive_file):
                try:
                    with open(archive_file, "r", encoding="utf-8") as f:
                        content = f.read()
                        if content:
                            existing_archive = json.loads(content)
                except Exception:
                    existing_archive = {}

            existing_archive.update(archived_data)
            try:
                with open(archive_file, "w", encoding="utf-8") as f:
                    portalocker.lock(f, portalocker.LOCK_EX)
                    try:
                        json.dump(existing_archive, f, ensure_ascii=False, indent=2)
                    finally:
                        portalocker.unlock(f)
            except Exception as e:
                print(f"[CrawlerRecorder] Archive failed: {e}")
