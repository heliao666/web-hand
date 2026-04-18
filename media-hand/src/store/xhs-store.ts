import * as fs from 'fs';
import * as path from 'path';
import { XhsNoteSaveItem, XhsCommentSaveItem, XhsCreatorSaveItem } from '../xhs-types.js';
import { outputStore } from './output-store.js';

function ts(): number { return Date.now(); }

export function toNoteItem(noteCard: any, keyword = '', xsecToken = '', noteId?: string): XhsNoteSaveItem {
  const user = noteCard?.user || {};
  const interact = noteCard?.interact_info || noteCard?.interactInfo || {};
  const id = noteId || noteCard?.note_id || noteCard?.noteId || '';
  const type = noteCard?.type || '';
  const title = noteCard?.title || noteCard?.display_title || '';
  const desc = noteCard?.desc || '';

  let videoUrl = '';
  if (noteCard?.video?.consumer?.origin_video_key) {
    videoUrl = `https://sns-video-bd.xhscdn.com/${noteCard.video.consumer.origin_video_key}`;
  }

  const imageList = (noteCard?.image_list || noteCard?.imageList || []).map((img: any) => {
    const info = img.info_list?.find((i: any) => i.image_scene === 'WB_DFT') || img.info_list?.[0] || {};
    return info.url || '';
  }).filter(Boolean);

  const tagList = (noteCard?.tag_list || noteCard?.tagList || []).map((t: any) => t.name || t.id || '').filter(Boolean);

  return {
    note_id: id,
    type,
    title,
    desc,
    video_url: videoUrl,
    time: noteCard?.time || 0,
    last_update_time: noteCard?.last_update_time || noteCard?.lastUpdateTime || 0,
    user_id: user.user_id || user.userId || '',
    nickname: user.nickname || '',
    avatar: user.avatar || '',
    liked_count: interact.liked_count || interact.likedCount || '0',
    collected_count: interact.collected_count || interact.collectedCount || '0',
    comment_count: interact.comment_count || interact.commentCount || '0',
    share_count: interact.share_count || interact.shareCount || '0',
    ip_location: noteCard?.ip_location || noteCard?.ipLocation || '',
    image_list: imageList.join(','),
    tag_list: tagList.join(','),
    last_modify_ts: ts(),
    note_url: `https://www.xiaohongshu.com/explore/${id}`,
    source_keyword: keyword,
    xsec_token: xsecToken || noteCard?.xsecToken || '',
  };
}

export function toCommentItem(noteId: string, c: any): XhsCommentSaveItem {
  const user = c.user_info || {};
  const avatar = user.image || '';
  const pictures = (c.image_list || []).map((img: any) => img.info_list?.[0]?.url || img.url_default || '').filter(Boolean);
  return {
    comment_id: c.id || '',
    create_time: c.create_time || '',
    ip_location: c.ip_location || '',
    note_id: noteId,
    content: c.content || '',
    user_id: user.user_id || '',
    nickname: user.nickname || '',
    avatar,
    sub_comment_count: c.sub_comment_count || 0,
    pictures: pictures.join(','),
    parent_comment_id: c.target_comment_id || '',
    last_modify_ts: ts(),
    like_count: c.like_count || 0,
  };
}

export function toCreatorItem(data: any): XhsCreatorSaveItem {
  const tags = (data?.tag_info || []).map((t: any) => t.name || t.id || '').filter(Boolean);
  return {
    user_id: data?.user_id || '',
    nickname: data?.nickname || '',
    gender: data?.gender || null,
    avatar: data?.image || '',
    desc: data?.desc || '',
    ip_location: data?.ip_location || '',
    follows: data?.follows || 0,
    fans: data?.fans || 0,
    interaction: data?.interaction || 0,
    tag_list: tags.join(','),
    last_modify_ts: ts(),
  };
}

export function extractImageList(noteCard: any): string[] {
  return (noteCard?.image_list || []).map((img: any) => {
    const info = img.info_list?.find((i: any) => i.image_scene === 'WB_DFT') || img.info_list?.[0] || {};
    return info.url || '';
  }).filter(Boolean);
}

export function extractVideoUrl(noteCard: any): string {
  if (noteCard?.video?.consumer?.origin_video_key) {
    return `https://sns-video-bd.xhscdn.com/${noteCard.video.consumer.origin_video_key}`;
  }
  const streams = noteCard?.video?.media?.stream;
  if (streams) {
    const h264 = streams.h264 || streams.H264;
    if (h264?.[0]?.masterUrl) return h264[0].masterUrl;
    const h265 = streams.h265 || streams.H265;
    if (h265?.[0]?.masterUrl) return h265[0].masterUrl;
    for (const key of Object.keys(streams)) {
      const arr = streams[key];
      if (Array.isArray(arr) && arr[0]?.masterUrl) return arr[0].masterUrl;
    }
  }
  if (noteCard?.video?.url) return noteCard.video.url;
  return '';
}

class XhsJsonStore {
  async saveNote(item: XhsNoteSaveItem): Promise<void> {
    const authorId = item.user_id || 'unknown';
    await outputStore().saveMeta('xhs', authorId, item.note_id, 'content.json', item as any);
    console.log(`[XhsStore] note ${item.note_id} | ${item.title?.slice(0, 30)}`);
  }

  async saveComment(item: XhsCommentSaveItem): Promise<void> {
    const authorId = item.user_id || 'unknown';
    await outputStore().saveMeta('xhs', authorId, item.note_id, 'comments.json', item as any);
  }

  async saveCreator(item: XhsCreatorSaveItem): Promise<void> {
    const authorId = item.user_id;
    await outputStore().saveCreatorMeta('xhs', authorId, item);
    console.log(`[XhsStore] creator ${item.nickname}`);
  }
}

let _json: XhsJsonStore | null = null;

export function xhsJsonStore(): XhsJsonStore {
  if (!_json) _json = new XhsJsonStore();
  return _json;
}
