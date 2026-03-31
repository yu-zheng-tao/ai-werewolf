---
name: xiaomi-tts
description: Convert text to speech using Xiaomi MiMo TTS API (free Chinese TTS service with style control).
metadata:
  {
    "openclaw":
      {
        "requires": { "env": ["MIMO_API_KEY"], "bins": ["curl"] },
        "install": []
      }
  }
---

# Xiaomi MiMo TTS

Free Chinese TTS service via Xiaomi MiMo API with advanced style control.

## Setup

1. Get API key from https://platform.xiaomimimo.com
2. Set environment variable:
   ```bash
   export MIMO_API_KEY="your-api-key"
   ```
3. Or add to your shell profile (.bashrc/.zshrc)

## Voices

| 音色名 | voice 参数 |
|--------|-----------|
| MiMo-默认 | mimo_default |
| MiMo-中文女声 | default_zh |
| MiMo-英文女声 | default_en |

## Style Control

### Global Style
Add `<style>风格</style>` at the beginning of assistant content:

```bash
<style>开心</style>明天就是周五了，真开心！
<style>东北话</style>哎呀妈呀，这天儿也忒冷了吧！
<style>粤语</style>呢个真係好正啊！
<style>唱歌</style>目标文本（唱歌必须单独使用）
```

### Supported Styles
- **语速**: 变快/变慢
- **情绪**: 开心/悲伤/生气
- **角色扮演**: 孙悟空/林黛玉
- **风格**: 悄悄话/夹子音/台湾腔
- **方言**: 东北话/四川话/河南话/粤语

### Fine-grained Control (Audio Tags)
Use natural language descriptions in parentheses:

```
（紧张，深呼吸）呼……冷静，冷静。
（极其疲惫，有气无力）师傅……到地方了叫我一声……
（提高音量喊话）大姐！这鱼新鲜着呢！
```

## Usage Example

```bash
curl --location --request POST 'https://api.xiaomimimo.com/v1/chat/completions' \
  --header "api-key: $MIMO_API_KEY" \
  --header 'Content-Type: application/json' \
  --data-raw '{
    "model": "mimo-v2-tts",
    "messages": [
      {
        "role": "user",
        "content": "说句话"
      },
      {
        "role": "assistant",
        "content": "<style>开心</style>你好呀！"
      }
    ],
    "audio": {
      "format": "wav",
      "voice": "mimo_default"
    }
  }' --output output.wav
```

## Notes

- Currently free (as of 2026-03)
- Output format: wav, mp3, etc.
- **Important**: TTS text must be in `assistant` role, not `user` role
- No voice cloning support yet

## 使用脚本 (推荐)

### 快速开始

```bash
# 基本用法
python3 ~/Projects/.openclaw/workspace/skills/xiaomi-tts/scripts/tts.py "你好主人"

# 指定输出文件
python3 ~/Projects/.openclaw/workspace/skills/xiaomi-tts/scripts/tts.py "你好主人" -o output.mp3

# 指定风格
python3 ~/Projects/.openclaw/workspace/skills/xiaomi-tts/scripts/tts.py "明天就是周五了" -s "<style>开心</style>"

# 指定音色
python3 ~/Projects/.openclaw/workspace/skills/xiaomi-tts/scripts/tts.py "Hello World" -v default_en -f mp3
```

### 环境变量

确保设置了 `MIMO_API_KEY` 环境变量：
```bash
export MIMO_API_KEY="your-api-key"
```

### systemd 服务配置

如果 OpenClaw 通过 systemd 运行，需要在服务文件中添加环境变量：
```bash
# 编辑 systemd 服务
nano ~/.config/systemd/user/openclaw-gateway.service

# 在 [Service] 段添加：
Environment=MIMO_API_KEY=your-api-key

# 重载配置
systemctl --user daemon-reload
systemctl --user restart openclaw-gateway.service
```

## 常见问题

### Q: 生成的音频文件是 0 字节
A: 检查 API Key 是否正确配置，确保 systemd 服务已加载环境变量

### Q: OpenClaw 内置 tts 工具不能用
A: 内置工具请求格式有问题，请使用此脚本直接调用 API
