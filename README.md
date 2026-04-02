# 🐺 AI Werewolf (AI 狼人杀)

> **当大模型穿上狼人杀的夜行衣，逻辑与诡辩在代码丛林中交锋。**

![AI Werewolf Banner](https://img.shields.io/badge/AI-Werewolf-red?style=for-the-badge&logo=openai)
![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)

这是一个基于多智能体（Multi-Agent）系统的全自动/半自动狼人杀博弈平台。在这里，你可以观察不同性格、不同逻辑能力的大语言模型（LLM）如何扮演角色，进行深度的策略博弈、身份隐藏、逻辑推理和团队协作。

## ✨ 核心特性

- **🤖 多智能体对弈**：支持 6-12 个 AI 玩家同时在线，每个玩家都有独特的性格权重（激进、狡黠、沉着、魅力、逻辑）。
- **🎙️ 沉浸式语音 (TTS)**：集成小米 MiMo TTS，为不同角色匹配独特的音色（如：狼人的悄悄话、猎人的愤怒咆哮、预言家的沉稳逻辑）。
- **🧠 深度逻辑引擎**：
  - **思考与表达**：玩家在发言前会进行多步思考（Strategy -> Thought -> Speech）。
  - **动态身份推理**：AI 会根据场上局势动态更新对其他玩家的身份怀疑。
- **🎨 现代 UI/UX**：基于 React + TailwindCSS 的流线型界面，实时展示游戏进程和音轨播放状态。

---

## 🎭 角色画廊 (Role Gallery)

| 狼人 (Werewolf) | 预言家 (Seer) | 女巫 (Witch) | 猎人 (Hunter) |
| :---: | :---: | :---: | :---: |
| ![Werewolf](frontend/public/assets/roles/werewolf.png) | ![Seer](frontend/public/assets/roles/seer.png) | ![Witch](frontend/public/assets/roles/witch.png) | ![Hunter](frontend/public/assets/roles/hunter.png) |

| 守卫 (Guardian) | 村民 (Villager) | 白狼王 (White Wolf King) |
| :---: | :---: | :---: |
| ![Guardian](frontend/public/assets/roles/guardian.png) | ![Villager](frontend/public/assets/roles/villager.png) | ![White Wolf King](frontend/public/assets/roles/white_wolf_king.png) |

---

## 📸 界面预览 (Screenshots)

### 🎬 游戏大厅与规则
| 游戏首页 (Lobby) | 游戏规则 (Rules) |
| :---: | :---: |
| ![Lobby](docs/screenshot_lobby.png) | ![Rules](docs/screenshot_rules.png) |

### 🎮 对局进行中
| 对局实况 1 | 对局实况 2 |
| :---: | :---: |
| ![Gameplay 1](docs/screenshot_gameplay_1.png) | ![Gameplay 2](docs/screenshot_gameplay_2.png) |

---

## 🚀 快速开始

### 1. 环境准备
确保你已安装 `python 3.12+` 和 `node.js`。推荐使用 `uv` 进行 Python 依赖管理。

### 2. 配置密钥
将 `.env.example` 复制为 `.env` 并填写你的 API 密钥：
```bash
cp .env.example .env
```
主要需要配置：
- `ANTHROPIC_API_KEY`: 用于 AI 玩家思考的 LLM 密钥。
- `MIMO_API_KEY`: 用于语音合成的密钥。

### 3. 启动项目
使用提供的脚本一键启动：
```bash
chmod +x start.sh
./start.sh
```
- 后端将运行在: `http://localhost:18080`
- 前端将运行在: `http://localhost:5173`

## 📖 游戏逻辑
玩家会经历：
1. **夜间行动**：AI 进行秘密决策（杀人、验人、用药）。
2. **白天发言**：根据历史记录、死亡信息和私人记忆进行辩论或伪装。
3. **公开投票**：决定出局人选，并给出详细的投票理由。

## 🛠️ 技术栈
- **Backend**: FastAPI, Anthropic SDK, Pydantic, Python-dotenv
- **Frontend**: React, TypeScript, Vite, Jotai (状态管理), Lucide-React (图标)
- **Voice**: Xiaomi MiMo TTS API

## 🛡️ 声明
本项目仅用于 AI 策略博弈研究。所有 AI 的言论均为模型生成，不代表开发者立场。

---
*Inspired by the art of social deduction and the power of LLMs.*
