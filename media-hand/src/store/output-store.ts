import * as fs from 'fs';
import * as path from 'path';

class OutputStore {
  private baseDir: string;

  constructor() {
    this.baseDir = path.resolve('output');
  }

  private ensureDir(dir: string): void {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }

  private authorDir(platform: string, authorId: string): string {
    const dir = path.resolve(this.baseDir, platform, authorId);
    this.ensureDir(dir);
    return dir;
  }

  private itemDir(platform: string, authorId: string, contentId: string): string {
    const dir = path.resolve(this.authorDir(platform, authorId), contentId);
    this.ensureDir(dir);
    return dir;
  }

  private metaDir(platform: string, authorId: string, contentId: string): string {
    const dir = path.resolve(this.itemDir(platform, authorId, contentId), 'meta');
    this.ensureDir(dir);
    return dir;
  }

  private contentDir(platform: string, authorId: string, contentId: string): string {
    const dir = path.resolve(this.itemDir(platform, authorId, contentId), 'content');
    this.ensureDir(dir);
    return dir;
  }

  async saveVideo(platform: string, authorId: string, contentId: string, data: Buffer, filename: string): Promise<string> {
    const dir = this.contentDir(platform, authorId, contentId);
    const filePath = path.resolve(dir, filename);
    fs.writeFileSync(filePath, data);
    console.log(`[Output] video saved: ${platform}/${authorId}/${contentId}/content/${filename}`);
    return filePath;
  }

  async saveImage(platform: string, authorId: string, contentId: string, data: Buffer, filename: string): Promise<string> {
    const dir = this.contentDir(platform, authorId, contentId);
    const filePath = path.resolve(dir, filename);
    fs.writeFileSync(filePath, data);
    return filePath;
  }

  async saveTranscript(platform: string, authorId: string, contentId: string, transcript: string): Promise<string> {
    const dir = this.contentDir(platform, authorId, contentId);
    const filePath = path.resolve(dir, '文案.txt');
    fs.writeFileSync(filePath, transcript, 'utf-8');
    console.log(`[Output] transcript saved: ${platform}/${authorId}/${contentId}/content/文案.txt`);
    return filePath;
  }

  async saveMeta(platform: string, authorId: string, contentId: string, filename: string, data: any): Promise<void> {
    const dir = this.metaDir(platform, authorId, contentId);
    const filePath = path.resolve(dir, filename);
    let items: any[] = [];
    if (fs.existsSync(filePath)) {
      try { items = JSON.parse(fs.readFileSync(filePath, 'utf-8')); } catch { items = []; }
    }
    if (Array.isArray(data)) {
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    } else {
      const idx = items.findIndex((e: any) => {
        if ((data as any).aweme_id) return (e as any).aweme_id === (data as any).aweme_id;
        if ((data as any).note_id) return (e as any).note_id === (data as any).note_id;
        if ((data as any).comment_id) return (e as any).comment_id === (data as any).comment_id;
        if ((data as any).user_id) return (e as any).user_id === (data as any).user_id;
        return false;
      });
      if (idx >= 0) items[idx] = data; else items.push(data);
      fs.writeFileSync(filePath, JSON.stringify(items, null, 2), 'utf-8');
    }
  }

  async saveCreatorMeta(platform: string, authorId: string, data: any): Promise<void> {
    const dir = this.authorDir(platform, authorId);
    const filePath = path.resolve(dir, '_creator.json');
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    console.log(`[Output] creator meta saved: ${platform}/${authorId}/_creator.json`);
  }

  buildDouyinTranscript(item: {
    aweme_id: string;
    title: string;
    desc: string;
    nickname: string;
    create_time: number;
    liked_count: string;
    comment_count: string;
    collected_count: string;
    share_count: string;
    ip_location: string;
    source_keyword: string;
  }, transcript?: string): string {
    const lines: string[] = [];
    lines.push(`标题: ${item.title || ''}`);
    lines.push(`作者: ${item.nickname || ''}`);
    lines.push(`类型: 视频`);
    lines.push(`#标签: ${this.extractTags(item.desc || '')}`);
    lines.push(`点赞: ${item.liked_count || '0'}  收藏: ${item.collected_count || '0'}  评论: ${item.comment_count || '0'}  转发: ${item.share_count || '0'}`);
    lines.push(`IP属地: ${item.ip_location || ''}`);
    lines.push(`发布时间: ${item.create_time ? new Date(item.create_time * 1000).toLocaleString('zh-CN') : ''}`);
    lines.push(`作品链接: https://www.douyin.com/video/${item.aweme_id}`);
    if (transcript) {
      lines.push('');
      lines.push('=== 视频文案 ===');
      lines.push(transcript);
    }
    return lines.join('\n');
  }

  buildDouyinCommentTranscript(comments: Array<{
    nickname: string;
    content: string;
    like_count: number;
    ip_location: string;
    create_time: number;
    parent_comment_id: string;
  }>): string {
    const lines: string[] = [];
    lines.push('');
    lines.push('=== 评论区 ===');
    lines.push('');
    for (const c of comments) {
      const prefix = c.parent_comment_id !== '0' ? '  └ ' : '';
      lines.push(`${prefix}${c.nickname}: ${c.content}`);
      if (c.ip_location) lines.push(`${prefix}  [${c.ip_location}] 赞${c.like_count}`);
      lines.push('');
    }
    return lines.join('\n');
  }

  buildXhsTranscript(item: {
    note_id: string;
    title: string;
    desc: string;
    nickname: string;
    type: string;
    liked_count: string;
    comment_count: string;
    collected_count: string;
    share_count: string;
    ip_location: string;
    tag_list: string;
    source_keyword: string;
  }, transcript?: string): string {
    const lines: string[] = [];
    lines.push(`标题: ${item.title || ''}`);
    lines.push(`作者: ${item.nickname || ''}`);
    lines.push(`类型: ${item.type === 'video' ? '视频' : item.type === 'normal' ? '图文' : item.type || ''}`);
    const tags = item.tag_list || this.extractTags(item.desc || '');
    lines.push(`#标签: ${tags}`);
    lines.push(`点赞: ${item.liked_count || '0'}  收藏: ${item.collected_count || '0'}  评论: ${item.comment_count || '0'}  转发: ${item.share_count || '0'}`);
    lines.push(`IP属地: ${item.ip_location || ''}`);
    lines.push(`作品链接: https://www.xiaohongshu.com/explore/${item.note_id}`);
    if (transcript) {
      lines.push('');
      lines.push('=== 视频文案 ===');
      lines.push(transcript);
    }
    return lines.join('\n');
  }

  buildXhsCommentTranscript(comments: Array<{
    nickname: string;
    content: string;
    like_count: number;
    ip_location: string;
    sub_comment_count: number;
  }>): string {
    const lines: string[] = [];
    lines.push('');
    lines.push('=== 评论区 ===');
    lines.push('');
    for (const c of comments) {
      lines.push(`${c.nickname}: ${c.content}`);
      if (c.ip_location) lines.push(`  [${c.ip_location}] 赞${c.like_count}`);
      lines.push('');
    }
    return lines.join('\n');
  }

  private extractTags(text: string): string {
    const tags: string[] = [];
    const hashMatch = text.match(/#[^#\s]+/g);
    if (hashMatch) {
      for (const t of hashMatch) {
        tags.push(t.replace(/^#/, '').replace(/\[话题\]/g, ''));
      }
    }
    return tags.join(', ');
  }

  videoExists(platform: string, authorId: string, contentId: string, filename: string): boolean {
    return fs.existsSync(path.resolve(this.baseDir, platform, authorId, contentId, 'content', filename));
  }

  transcriptExists(platform: string, authorId: string, contentId: string): boolean {
    return fs.existsSync(path.resolve(this.baseDir, platform, authorId, contentId, 'content', '文案.txt'));
  }

  videoPath(platform: string, authorId: string, contentId: string, filename: string): string {
    return path.resolve(this.baseDir, platform, authorId, contentId, 'content', filename);
  }

  transcriptPath(platform: string, authorId: string, contentId: string): string {
    return path.resolve(this.baseDir, platform, authorId, contentId, 'content', '文案.txt');
  }

  async appendTranscript(platform: string, authorId: string, contentId: string, extraContent: string): Promise<void> {
    const dir = this.contentDir(platform, authorId, contentId);
    const filePath = path.resolve(dir, '文案.txt');
    if (fs.existsSync(filePath)) {
      const existing = fs.readFileSync(filePath, 'utf-8');
      fs.writeFileSync(filePath, existing + '\n' + extraContent, 'utf-8');
    } else {
      fs.writeFileSync(filePath, extraContent, 'utf-8');
    }
    console.log(`[Output] transcript appended: ${platform}/${authorId}/${contentId}/content/文案.txt`);
  }
}

let _store: OutputStore | null = null;

export function outputStore(): OutputStore {
  if (!_store) _store = new OutputStore();
  return _store;
}
