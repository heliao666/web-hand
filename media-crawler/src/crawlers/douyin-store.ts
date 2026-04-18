import * as fs from 'fs';
import * as path from 'path';
import { DouyinAwemeItem, DouyinCommentItem, DouyinContentSaveItem, DouyinCommentSaveItem, DouyinCreatorSaveItem, Platform } from './types.js';
import { getConfig } from './config.js';

function getCurrentTimestamp(): number {
  return Math.floor(Date.now() / 1000);
}

function extractNoteImageList(awemeDetail: any): string[] {
  const imagesRes: string[] = [];
  const images = awemeDetail.images || [];
  if (!images || images.length === 0) return [];
  for (const image of images) {
    const imageUrlList = image.url_list || [];
    if (imageUrlList.length > 0) {
      imagesRes.push(imageUrlList[imageUrlList.length - 1]);
    }
  }
  return imagesRes;
}

function extractCommentImageList(commentItem: any): string[] {
  const imagesRes: string[] = [];
  const imageList = commentItem.image_list || [];
  if (!imageList || imageList.length === 0) return [];
  for (const image of imageList) {
    const imageUrlList = image.origin_url?.url_list || [];
    if (imageUrlList.length > 1) {
      imagesRes.push(imageUrlList[1]);
    }
  }
  return imagesRes;
}

function extractContentCoverUrl(awemeDetail: any): string {
  const videoItem = awemeDetail.video || {};
  const coverObj = videoItem.raw_cover || videoItem.origin_cover || {};
  const rawCoverUrlList = coverObj.url_list || [];
  if (rawCoverUrlList.length > 1) {
    return rawCoverUrlList[1];
  }
  return '';
}

function extractVideoDownloadUrl(awemeDetail: any): string {
  const videoItem = awemeDetail.video || {};
  const urlH264List: string[] = videoItem.play_addr_h264?.url_list || [];
  const url256List: string[] = videoItem.play_addr_256?.url_list || [];
  const urlList: string[] = videoItem.play_addr?.url_list || [];
  const actualUrlList = urlH264List.length > 0 ? urlH264List : url256List.length > 0 ? url256List : urlList;
  if (!actualUrlList || actualUrlList.length < 2) return '';
  return actualUrlList[actualUrlList.length - 1];
}

function extractMusicDownloadUrl(awemeDetail: any): string {
  const musicItem = awemeDetail.music || {};
  const playUrl = musicItem.play_url || {};
  return playUrl.uri || '';
}

function updateDouyinAweme(awemeItem: any, sourceKeyword: string = ''): DouyinContentSaveItem {
  const awemeId = awemeItem.aweme_id;
  const userInfo = awemeItem.author || {};
  const interactInfo = awemeItem.statistics || {};
  return {
    aweme_id: awemeId,
    aweme_type: String(awemeItem.aweme_type),
    title: awemeItem.desc || '',
    desc: awemeItem.desc || '',
    create_time: awemeItem.create_time,
    user_id: userInfo.uid,
    sec_uid: userInfo.sec_uid,
    short_user_id: userInfo.short_id,
    user_unique_id: userInfo.unique_id,
    user_signature: userInfo.signature,
    nickname: userInfo.nickname,
    avatar: (userInfo.avatar_thumb?.url_list || [''])[0],
    liked_count: String(interactInfo.digg_count),
    collected_count: String(interactInfo.collect_count),
    comment_count: String(interactInfo.comment_count),
    share_count: String(interactInfo.share_count),
    ip_location: awemeItem.ip_label || '',
    last_modify_ts: getCurrentTimestamp(),
    aweme_url: `https://www.douyin.com/video/${awemeId}`,
    cover_url: extractContentCoverUrl(awemeItem),
    video_download_url: extractVideoDownloadUrl(awemeItem),
    music_download_url: extractMusicDownloadUrl(awemeItem),
    note_download_url: extractNoteImageList(awemeItem).join(','),
    source_keyword: sourceKeyword,
  };
}

function updateDyAwemeComment(awemeId: string, commentItem: any): DouyinCommentSaveItem {
  const commentAwemeId = commentItem.aweme_id;
  if (awemeId !== commentAwemeId) {
    console.error(`[store.douyin.updateDyAwemeComment] comment_aweme_id: ${commentAwemeId} != aweme_id: ${awemeId}`);
  }
  const userInfo = commentItem.user || {};
  const commentId = commentItem.cid;
  const parentCommentId = commentItem.reply_id || '0';
  const avatarInfo = userInfo.avatar_medium || userInfo.avatar_300x300 || userInfo.avatar_168x168 || userInfo.avatar_thumb || {};
  return {
    comment_id: commentId,
    create_time: commentItem.create_time,
    ip_location: commentItem.ip_label || '',
    aweme_id: awemeId,
    content: commentItem.text,
    user_id: userInfo.uid,
    sec_uid: userInfo.sec_uid,
    short_user_id: userInfo.short_id,
    user_unique_id: userInfo.unique_id,
    user_signature: userInfo.signature,
    nickname: userInfo.nickname,
    avatar: (avatarInfo.url_list || [''])[0],
    sub_comment_count: String(commentItem.reply_comment_total || 0),
    like_count: commentItem.digg_count || 0,
    last_modify_ts: getCurrentTimestamp(),
    parent_comment_id: parentCommentId,
    pictures: extractCommentImageList(commentItem).join(','),
  };
}

function saveCreator(userId: string, creator: { user: any }): DouyinCreatorSaveItem {
  const userInfo = creator.user || {};
  const genderMap: Record<number, string> = { 0: 'Unknown', 1: 'Male', 2: 'Female' };
  const avatarUri = userInfo.avatar_300x300?.uri || '';
  return {
    user_id: userId,
    nickname: userInfo.nickname,
    gender: genderMap[userInfo.gender] || 'Unknown',
    avatar: `https://p3-pc.douyinpic.com/img/${avatarUri}~c5_300x300.jpeg?from=2956013662`,
    desc: userInfo.signature,
    ip_location: userInfo.ip_location,
    follows: userInfo.following_count || 0,
    fans: userInfo.max_follower_count || 0,
    interaction: userInfo.total_favorited || 0,
    videos_count: userInfo.aweme_count || 0,
    last_modify_ts: getCurrentTimestamp(),
  };
}

class DouyinJsonStore {
  private dataDir: string;

  constructor(dataDir?: string) {
    const configSavePath = getConfig().SAVE_DATA_PATH;
    this.dataDir = configSavePath ? path.resolve(configSavePath, 'douyin') : path.resolve('data', 'douyin');
    this.ensureDirs();
  }

  private ensureDirs(): void {
    const dirs = [
      path.resolve(this.dataDir, 'json'),
    ];
    for (const dir of dirs) {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
  }

  private getDatedFileName(itemType: string): string {
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    return path.resolve(this.dataDir, 'json', `${itemType}_${dateStr}.json`);
  }

  private async appendToJSONFile(filePath: string, item: Record<string, unknown>): Promise<void> {
    let items: Record<string, unknown>[] = [];
    if (fs.existsSync(filePath)) {
      try {
        const content = fs.readFileSync(filePath, 'utf-8');
        items = JSON.parse(content);
      } catch {
        items = [];
      }
    }

    const existingIndex = items.findIndex((existing: any) => {
      if ((item as any).aweme_id) return (existing as any).aweme_id === (item as any).aweme_id;
      if ((item as any).comment_id) return (existing as any).comment_id === (item as any).comment_id;
      if ((item as any).user_id) return (existing as any).user_id === (item as any).user_id;
      return false;
    });

    if (existingIndex >= 0) {
      items[existingIndex] = item;
    } else {
      items.push(item);
    }

    fs.writeFileSync(filePath, JSON.stringify(items, null, 2), 'utf-8');
  }

  async storeContent(contentItem: DouyinContentSaveItem): Promise<void> {
    const filePath = this.getDatedFileName('search_contents');
    await this.appendToJSONFile(filePath, contentItem as any);
    console.log(`[store.douyin] douyin aweme id:${contentItem.aweme_id}, title:${contentItem.title}`);
  }

  async storeComment(commentItem: DouyinCommentSaveItem): Promise<void> {
    const filePath = this.getDatedFileName('search_comments');
    await this.appendToJSONFile(filePath, commentItem as any);
    console.log(`[store.douyin] douyin aweme comment: ${commentItem.comment_id}, content: ${commentItem.content}`);
  }

  async storeCreator(creatorItem: DouyinCreatorSaveItem): Promise<void> {
    const filePath = this.getDatedFileName('creators');
    await this.appendToJSONFile(filePath, creatorItem as any);
    console.log(`[store.douyin] creator: ${creatorItem.nickname}`);
  }
}

class DouyinMediaStore {
  private imageStorePath: string;
  private videoStorePath: string;

  constructor() {
    const configSavePath = getConfig().SAVE_DATA_PATH;
    const basePath = configSavePath ? path.resolve(configSavePath, 'douyin') : path.resolve('data', 'douyin');
    this.imageStorePath = path.resolve(basePath, 'images');
    this.videoStorePath = path.resolve(basePath, 'videos');
  }

  async updateDyAwemeImage(awemeId: string, picContent: Buffer, extensionFileName: string): Promise<void> {
    const dir = path.resolve(this.imageStorePath, awemeId);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const saveFileName = path.resolve(dir, extensionFileName);
    fs.writeFileSync(saveFileName, picContent);
    console.log(`[DouYinImageStore] save image ${saveFileName} success ...`);
  }

  async updateDyAwemeVideo(awemeId: string, videoContent: Buffer, extensionFileName: string): Promise<void> {
    const dir = path.resolve(this.videoStorePath, awemeId);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const saveFileName = path.resolve(dir, extensionFileName);
    fs.writeFileSync(saveFileName, videoContent);
    console.log(`[DouYinVideoStore] save video ${saveFileName} success ...`);
  }
}

let jsonStore: DouyinJsonStore | null = null;
let mediaStore: DouyinMediaStore | null = null;

export function getJsonStore(): DouyinJsonStore {
  if (!jsonStore) {
    jsonStore = new DouyinJsonStore();
  }
  return jsonStore;
}

export function getMediaStore(): DouyinMediaStore {
  if (!mediaStore) {
    mediaStore = new DouyinMediaStore();
  }
  return mediaStore;
}

export {
  extractNoteImageList,
  extractCommentImageList,
  extractContentCoverUrl,
  extractVideoDownloadUrl,
  extractMusicDownloadUrl,
  updateDouyinAweme,
  updateDyAwemeComment,
  saveCreator,
  DouyinJsonStore,
  DouyinMediaStore,
};
