#!/usr/bin/env python3
"""
Xiaomi MiMo TTS Script
直接调用小米 TTS API，生成语音文件
"""

import os
import sys
import json
import base64
import argparse

API_URL = "https://api.xiaomimimo.com/v1/chat/completions"
DEFAULT_MODEL = "mimo-v2-tts"
DEFAULT_VOICE = "mimo_default"
DEFAULT_FORMAT = "mp3"

def get_api_key():
    """获取 API Key"""
    # 首先从环境变量获取
    api_key = os.environ.get("MIMO_API_KEY")
    if api_key:
        return api_key
    
    # 如果没有，尝试读取配置文件
    config_path = os.path.expanduser("~/.openclaw/config.json")
    if os.path.exists(config_path):
        try:
            with open(config_path, "r") as f:
                config = json.load(f)
                # 可以在这里添加从配置文件读取的逻辑
        except:
            pass
    
    print("错误: 请设置 MIMO_API_KEY 环境变量", file=sys.stderr)
    print("或从 https://platform.xiaomimimo.com 获取 API Key", file=sys.stderr)
    sys.exit(1)

def generate_speech(text, output_file=None, voice=DEFAULT_VOICE, format=DEFAULT_FORMAT, style=None):
    """
    调用小米 TTS API 生成语音
    
    Args:
        text: 要转换成语音的文本
        output_file: 输出文件路径
        voice: 音色参数
        format: 音频格式 (mp3, wav)
        style: 风格标签，如 <style>开心</style>
    """
    api_key = get_api_key()
    
    # 构建请求内容
    content = text
    if style:
        content = f"{style}{text}"
    
    # 构建 messages - 关键：必须有 user 和 assistant 两个角色
    messages = [
        {"role": "user", "content": "说句话"},
        {"role": "assistant", "content": content}
    ]
    
    # 构建请求数据
    data = {
        "model": DEFAULT_MODEL,
        "messages": messages,
        "audio": {
            "format": format,
            "voice": voice
        }
    }
    
    # 转换为 JSON 字符串
    import urllib.request
    import urllib.error
    
    # 构建请求
    req = urllib.request.Request(
        API_URL,
        data=json.dumps(data).encode('utf-8'),
        headers={
            "api-key": api_key,
            "Content-Type": "application/json"
        },
        method="POST"
    )
    
    try:
        with urllib.request.urlopen(req, timeout=30) as response:
            result = json.loads(response.read().decode('utf-8'))
            
            # 从响应中提取音频数据
            if "choices" in result and len(result["choices"]) > 0:
                message = result["choices"][0]["message"]
                if "audio" in message and "data" in message["audio"]:
                    audio_data = message["audio"]["data"]
                    
                    # 解码 base64
                    audio_bytes = base64.b64decode(audio_data)
                    
                    # 确定输出文件
                    if not output_file:
                        output_file = f"tts_output.{format}"
                    
                    # 写入文件
                    with open(output_file, "wb") as f:
                        f.write(audio_bytes)
                    
                    print(f"语音已保存到: {output_file}")
                    return output_file
                else:
                    print("错误: 响应中没有音频数据", file=sys.stderr)
                    sys.exit(1)
            else:
                print(f"错误: API 响应格式异常: {result}", file=sys.stderr)
                sys.exit(1)
                
    except urllib.error.HTTPError as e:
        error_body = e.read().decode('utf-8')
        print(f"HTTP 错误: {e.code}", file=sys.stderr)
        print(f"错误信息: {error_body}", file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        print(f"错误: {e}", file=sys.stderr)
        sys.exit(1)

def main():
    parser = argparse.ArgumentParser(description="小米 MiMo TTS 语音生成")
    parser.add_argument("text", help="要转换成语音的文本")
    parser.add_argument("-o", "--output", help="输出文件路径")
    parser.add_argument("-v", "--voice", default=DEFAULT_VOICE, help=f"音色 (默认: {DEFAULT_VOICE})")
    parser.add_argument("-f", "--format", default=DEFAULT_FORMAT, help=f"音频格式 (默认: {DEFAULT_FORMAT})")
    parser.add_argument("-s", "--style", help="风格标签，如 <style>开心</style>")
    
    args = parser.parse_args()
    
    generate_speech(
        text=args.text,
        output_file=args.output,
        voice=args.voice,
        format=args.format,
        style=args.style
    )

if __name__ == "__main__":
    main()