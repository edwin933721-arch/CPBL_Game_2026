# CPBL Baseball 2026 · 中華職棒 3D 網頁棒球遊戲

Fan-made browser baseball game featuring the 6 current CPBL teams (2026 rosters), full **Traditional Chinese / English (繁體中文 / EN)** switching, **Three.js PBR 3D** rendering with soft shadows, **real-time WebGL 3D** fallback, and synthesized **WebAudio** ballpark sound effects.

一款可在瀏覽器直接遊玩的**中華職棒（CPBL）2026** 3D 棒球遊戲，支援**繁體中文 / English** 即時切換、**Three.js PBR + 即時軟陰影**（附內建原生 WebGL 3D 與 2D Canvas 自動備援）、以及 WebAudio 球場音效。

---

## Features · 遊戲特色

- **6 CPBL Teams (2026 Rosters)**：中信兄弟 (CTBC Brothers)、統一7-ELEVEn獅 (Uni-President Lions)、樂天桃猿 (Rakuten Monkeys)、富邦悍將 (Fubon Guardians)、味全龍 (Wei Chuan Dragons)、台鋼雄鷹 (TSG Hawks)。
- **3-Tier Rendering Pipeline**：
  1. **Three.js r147 PBR**（`js/render_three.js`）— 2048×2048 軟陰影、`ACESFilmicToneMapping`、黃昏天空穹頂 Shader、背光廣告牆、即時中外野大螢幕球速雷達、`.glb` 骨架模型自動載入介面。
  2. **Built-in WebGL 3D**（`js/render3d.js`）— 零外部依賴 3D 備援引擎。
  3. **Canvas 2D Overlay / Fallback**（`js/render.js`）— 好球帶、雙橢圓 PCI、球路落點標記。
- **Physics & Simulation Engine**（`js/engine.js`）：7 種球種（四縫線、伸卡、卡特、滑球、曲球、變速、指叉）、空氣阻力與重力軌跡、守備/傳球/雙殺/高飛犧牲打/失誤、投手體力與牛棚換投 AI。
- **Bilingual UI**（`js/i18n.js`）：按 **`L`** 或點擊右上角 **`EN` / `中文`** 即時切換繁體中文 / English。
- **WebAudio Sound Effects**（`js/audio.js`）：木棒清脆擊球聲（含初速動態變化）、捕手皮革手套聲、揮棒風聲、控球條音效、三振銅管音效、全壘打汽笛與煙火、球場風琴 `Charge!` 與台式應援鼓聲。

---

## Controls · 操作說明

| Action · 動作 | Controls · 按鍵 |
|---|---|
| Batting PCI · 移動打擊框 | Mouse / `WASD` / Arrow Keys |
| Normal Swing · 一般揮棒 | Left-click / `Space` |
| Power Swing · 強力揮棒 | Right-click / `Shift + Space` |
| Bunt · 觸擊短打 | `B` |
| Select Pitch · 選擇球種 | `1–5` or click pitch panel |
| Lock / Release Pitch · 鎖定與投球 | Left-click / `Space` |
| Switch Language · 切換語言 | `L` or `EN` / `中文` button |
| Pause / Bullpen · 暫停 / 牛棚 | `Esc` |
| Skip Replay · 跳過重播 | `Enter` or click |
| Mute · 靜音 | `M` |
| Cheer Drums · 應援鼓聲 | `N` |

---

## Run Locally · 本機執行

```bash
python3 -m http.server 8765
```
Open `http://127.0.0.1:8765/` (or open `index.html` directly).

*(If `js/vendor/three.min.js` is not included, run `sh setup_three.sh` once to enable Three.js PBR mode. See `ASSETS_GUIDE.md` for optional `.glb` 3D models & real audio files.)*

---

## Vercel 部署（推薦，台灣連線更快）

1. 將此 Repo Push 至 GitHub。
2. 前往 [vercel.com](https://vercel.com) → **Add New Project** → 匯入 `CPBL_Game_2026`（免填建置指令，直接 **Deploy**）。
3. 部署完成即享全球 CDN 加速、HTTPS 與 `vercel.json` 最佳化快取！

## 朋友線上對戰（方案 A · PeerJS WebRTC）

- 點主畫面 **`🌐 朋友線上對戰`** → 房主按「建立房間」產生 4 碼房號或一鍵複製邀請連結傳給朋友即可直接開打！
- 採用逐球確定性鎖步同步（打者本機即時揮棒零延遲），免費免註冊，支援換投／代打／代跑與即時表情互動。

---

## GitHub Pages

1. Push this repo to GitHub.
2. Go to **Settings → Pages → Build and deployment → Deploy from a branch (`main` / `/ (root)`)**.
3. Wait ~1 minute and play directly in your browser!

---

*Fan-made project. Player ratings in `js/rosters.js` are estimates and freely editable.*
