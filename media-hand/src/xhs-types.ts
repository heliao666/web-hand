export enum XhsSearchSort {
  GENERAL = 'general',
  POPULARITY = 'popularity_descending',
  LATEST = 'time_descending',
}

export enum XhsSearchNoteType {
  ALL = 0,
  VIDEO = 1,
  IMAGE = 2,
}

export interface XhsNoteSaveItem {
  note_id: string;
  type: string;
  title: string;
  desc: string;
  video_url: string;
  time: number;
  last_update_time: number;
  user_id: string;
  nickname: string;
  avatar: string;
  liked_count: string;
  collected_count: string;
  comment_count: string;
  share_count: string;
  ip_location: string;
  image_list: string;
  tag_list: string;
  last_modify_ts: number;
  note_url: string;
  source_keyword: string;
  xsec_token: string;
}

export interface XhsCommentSaveItem {
  comment_id: string;
  create_time: string;
  ip_location: string;
  note_id: string;
  content: string;
  user_id: string;
  nickname: string;
  avatar: string;
  sub_comment_count: number;
  pictures: string;
  parent_comment_id: string;
  last_modify_ts: number;
  like_count: number;
}

export interface XhsCreatorSaveItem {
  user_id: string;
  nickname: string;
  gender: string | null;
  avatar: string;
  desc: string;
  ip_location: string;
  follows: number;
  fans: number;
  interaction: number;
  tag_list: string;
  last_modify_ts: number;
}

export interface XhsAppOptions {
  mode: 'search' | 'link' | 'creator';
  keywords: string;
  limit: number;
  startPage: number;
  maxPages: number;
  sortType: XhsSearchSort;
  noteType: XhsSearchNoteType;
  enableComments: boolean;
  enableSubComments: boolean;
  enableMedia: boolean;
  sleepSec: number;
  concurrency: number;
  maxCommentsPerNote: number;
  specifiedNoteUrls: string[];
  creatorIds: string[];
  headless: boolean;
  savePath: string;
}
