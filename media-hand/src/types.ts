export type CrawlerMode = 'search' | 'link' | 'creator' | 'follow';

export enum SearchChannel {
  GENERAL = 'aweme_general',
  VIDEO = 'aweme_video_web',
  USER = 'aweme_user_web',
  LIVE = 'aweme_live',
}

export enum SearchSort {
  GENERAL = 0,
  MOST_LIKE = 1,
  LATEST = 2,
}

export enum PublishTime {
  UNLIMITED = 0,
  ONE_DAY = 1,
  ONE_WEEK = 7,
  SIX_MONTHS = 180,
}

export interface AwemeRaw {
  aweme_id: string;
  aweme_type: number;
  desc: string;
  create_time: number;
  ip_label: string;
  author: {
    uid: string;
    sec_uid: string;
    short_id: string;
    unique_id: string;
    signature: string;
    nickname: string;
    avatar_thumb: { url_list: string[] };
    avatar_300x300?: { url_list: string[] };
    avatar_168x168?: { url_list: string[] };
    avatar_medium?: { url_list: string[] };
  };
  statistics: {
    digg_count: number;
    collect_count: number;
    comment_count: number;
    share_count: number;
    play_count: number;
  };
  video?: {
    play_addr?: { url_list: string[] };
    play_addr_h264?: { url_list: string[] };
    play_addr_256?: { url_list: string[] };
    raw_cover?: { url_list: string[] };
    origin_cover?: { url_list: string[] };
  };
  images?: Array<{ url_list: string[]; download_url_list: string[] }>;
  music?: { play_url?: { uri: string } };
}

export interface CommentRaw {
  cid: string;
  aweme_id: string;
  text: string;
  create_time: number;
  ip_label: string;
  digg_count: number;
  reply_comment_total: number;
  reply_id: string;
  user: {
    uid: string;
    sec_uid: string;
    short_id: string;
    unique_id: string;
    signature: string;
    nickname: string;
    avatar_thumb?: { url_list: string[] };
    avatar_300x300?: { url_list: string[] };
    avatar_168x168?: { url_list: string[] };
    avatar_medium?: { url_list: string[] };
  };
  image_list?: Array<{ origin_url?: { url_list: string[] } }>;
}

export interface ContentSaveItem {
  aweme_id: string;
  aweme_type: string;
  title: string;
  desc: string;
  create_time: number;
  user_id: string;
  sec_uid: string;
  short_user_id: string;
  user_unique_id: string;
  user_signature: string;
  nickname: string;
  avatar: string;
  liked_count: string;
  collected_count: string;
  comment_count: string;
  share_count: string;
  ip_location: string;
  last_modify_ts: number;
  aweme_url: string;
  cover_url: string;
  video_download_url: string;
  music_download_url: string;
  note_download_url: string;
  source_keyword: string;
}

export interface CommentSaveItem {
  comment_id: string;
  create_time: number;
  ip_location: string;
  aweme_id: string;
  content: string;
  user_id: string;
  sec_uid: string;
  short_user_id: string;
  user_unique_id: string;
  user_signature: string;
  nickname: string;
  avatar: string;
  sub_comment_count: string;
  like_count: number;
  last_modify_ts: number;
  parent_comment_id: string;
  pictures: string;
}

export interface CreatorSaveItem {
  user_id: string;
  nickname: string;
  gender: string;
  avatar: string;
  desc: string;
  ip_location: string;
  follows: number;
  fans: number;
  interaction: number;
  videos_count: number;
  last_modify_ts: number;
}

export interface AppOptions {
  mode: CrawlerMode;
  keywords: string;
  limit: number;
  startPage: number;
  maxPages: number;
  publishTime: PublishTime;
  enableComments: boolean;
  enableSubComments: boolean;
  enableMedia: boolean;
  sleepSec: number;
  concurrency: number;
  maxCommentsPerNote: number;
  specifiedIds: string[];
  creatorIds: string[];
  followVideoLimit: number;
  followCommentLimit: number;
  headless: boolean;
  savePath: string;
}
