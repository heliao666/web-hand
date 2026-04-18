# Checklist - detail 改名 link + 全功能测试

## 改名验证
- [x] `npx tsx src/cli.ts --help` 中显示 `link` 命令而非 `detail`
- [x] `npx tsx src/cli.ts link -p douyin -i "ID"` 正常执行
- [x] `npx tsx src/cli.ts link -p xhs -i "URL"` 正常执行
- [x] 旧命令 `detail` 不再可用

## 抖音 output 验证
- [x] output/douyin/{id}/video.mp4 存在且大小 > 0
- [x] output/douyin/{id}/文案.txt 包含"标题:"
- [x] output/douyin/{id}/文案.txt 包含"作者:"
- [x] output/douyin/{id}/文案.txt 包含"类型:"
- [x] output/douyin/{id}/文案.txt 包含"#标签:"
- [x] output/douyin/{id}/文案.txt 包含"点赞:"和"收藏:"和"评论:"和"转发:"
- [x] output/douyin/{id}/文案.txt 包含"作品链接:"
- [x] output/douyin/{id}/文案.txt 包含"=== 视频文案 ==="
- [x] output/douyin/{id}/文案.txt 视频文案部分有实际内容（非空）

## 小红书 output 验证
- [x] output/xhs/{id}/video.mp4 存在且大小 > 0
- [x] output/xhs/{id}/文案.txt 包含"标题:"
- [x] output/xhs/{id}/文案.txt 包含"作者:"
- [x] output/xhs/{id}/文案.txt 包含"类型:"
- [x] output/xhs/{id}/文案.txt 包含"#标签:"
- [x] output/xhs/{id}/文案.txt 包含"作品链接:"
- [x] output/xhs/{id}/文案.txt 包含"=== 视频文案 ==="

## 搜索模式验证
- [x] 抖音 search 命令正常执行并写入 JSON 数据（13条PS5搜索结果）
- [x] 小红书 search 命令正常执行并写入 JSON 数据（20条咖啡搜索结果）
