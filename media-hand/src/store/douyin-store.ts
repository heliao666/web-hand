import * as fs from 'fs';
import * as path from 'path';
import {
  AwemeRaw, CommentRaw,
  ContentSaveItem, CommentSaveItem, CreatorSaveItem,
} from '../types.js';
import { outputStore } from './output-store.js';

function ts(): number { return Date.now(); }

function imageList(aweme: any): string[] {
  return (aweme.images || []).map((img: any) => {
    const urls = img.url_list || [];
    return urls.length > 0 ? urls[urls.length - 1] : '';
  }).filter(Boolean);
}

function commentImageList(comment: any): string[] {
  return (comment.image_list || []).map((img: any) => {
    const urls = img.origin_url?.url_list || [];
    return urls.length > 1 ? urls[1] : '';
  }).filter(Boolean);
}

function coverUrl(aweme: any): string {
  const cover = aweme.video?.raw_cover || aweme.video?.origin_cover || {};
  const urls: string[] = cover.url_list || [];
  return urls.length > 1 ? urls[1] : '';
}

function videoUrl(aweme: any): string {
  const v = aweme.video || {};
  const h264: string[] = v.play_addr_h264?.url_list || [];
  const p256: string[] = v.play_addr_256?.url_list || [];
  const normal: string[] = v.play_addr?.url_list || [];
  const list = h264.length ? h264 : p256.length ? p256 : normal;
  return list.length >= 2 ? list[list.length - 1] : '';
}

function musicUrl(aweme: any): string {
  return aweme.music?.play_url?.uri || '';
}

export function toContentItem(aweme: any, keyword = ''): ContentSaveItem {
  const a = aweme.author || {};
  const s = aweme.statistics || {};
  return {
    aweme_id: aweme.aweme_id,
    aweme_type: String(aweme.aweme_type),
    title: aweme.desc || '',
    desc: aweme.desc || '',
    create_time: aweme.create_time,
    user_id: a.uid,
    sec_uid: a.sec_uid,
    short_user_id: a.short_id,
    user_unique_id: a.unique_id,
    user_signature: a.signature,
    nickname: a.nickname,
    avatar: (a.avatar_thumb?.url_list || [''])[0],
    liked_count: String(s.digg_count),
    collected_count: String(s.collect_count),
    comment_count: String(s.comment_count),
    share_count: String(s.share_count),
    ip_location: aweme.ip_label || '',
    last_modify_ts: ts(),
    aweme_url: `https://www.douyin.com/video/${aweme.aweme_id}`,
    cover_url: coverUrl(aweme),
    video_download_url: videoUrl(aweme),
    music_download_url: musicUrl(aweme),
    note_download_url: imageList(aweme).join(','),
    source_keyword: keyword,
  };
}

export function toCommentItem(awemeId: string, c: any): CommentSaveItem {
  const u = c.user || {};
  const av = u.avatar_medium || u.avatar_300x300 || u.avatar_168x168 || u.avatar_thumb || {};
  return {
    comment_id: c.cid,
    create_time: c.create_time,
    ip_location: c.ip_label || '',
    aweme_id: awemeId,
    content: c.text,
    user_id: u.uid,
    sec_uid: u.sec_uid,
    short_user_id: u.short_id,
    user_unique_id: u.unique_id,
    user_signature: u.signature,
    nickname: u.nickname,
    avatar: (av.url_list || [''])[0],
    sub_comment_count: String(c.reply_comment_total || 0),
    like_count: c.digg_count || 0,
    last_modify_ts: ts(),
    parent_comment_id: c.reply_id || '0',
    pictures: commentImageList(c).join(','),
  };
}

export function toCreatorItem(userId: string, data: any): CreatorSaveItem {
  const u = data.user || {};
  const gMap: Record<number, string> = { 0: 'Unknown', 1: 'Male', 2: 'Female' };
  const avUri = u.avatar_300x300?.uri || '';
  return {
    user_id: userId,
    nickname: u.nickname,
    gender: gMap[u.gender] || 'Unknown',
    avatar: `https://p3-pc.douyinpic.com/img/${avUri}~c5_300x300.jpeg?from=2956013662`,
    desc: u.signature,
    ip_location: u.ip_location,
    follows: u.following_count || 0,
    fans: u.max_follower_count || 0,
    interaction: u.total_favorited || 0,
    videos_count: u.aweme_count || 0,
    last_modify_ts: ts(),
  };
}

export { imageList, videoUrl, coverUrl };

class JsonStore {
  async saveContent(item: ContentSaveItem): Promise<void> {
    const authorId = item.sec_uid || item.user_id || 'unknown';
    await outputStore().saveMeta('douyin', authorId, item.aweme_id, 'content.json', item as any);
    console.log(`[Store] aweme ${item.aweme_id} | ${item.title?.slice(0, 30)}`);
  }

  async saveComment(item: CommentSaveItem): Promise<void> {
    const authorId = item.sec_uid || item.user_id || 'unknown';
    await outputStore().saveMeta('douyin', authorId, item.aweme_id, 'comments.json', item as any);
  }

  async saveCreator(item: CreatorSaveItem): Promise<void> {
    const authorId = item.user_id;
    await outputStore().saveCreatorMeta('douyin', authorId, item);
    console.log(`[Store] creator ${item.nickname}`);
  }
}

let _json: JsonStore | null = null;

export function jsonStore(): JsonStore {
  if (!_json) _json = new JsonStore();
  return _json;
}
