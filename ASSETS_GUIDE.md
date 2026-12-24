# Three.js + 3D 模型與真實音效安裝指南

目前沙盒無法直接連網下載外部函式庫，因此遊戲已預先準備好 **完整 Three.js PBR 3D 渲染器**（`js/render_three.js`）與 **`.glb` 模型自動載入介面**。

---

## 第一步：安裝 Three.js（只需執行一次）

在你的 Mac **終端機（Terminal）** 執行：

```bash
cd /Users/yungyuanlee/.gemini/antigravity/scratch/cpbl-baseball
sh setup_three.sh
```

執行完成後，`js/vendor/` 會多出：
- `js/vendor/three.min.js`
- `js/vendor/GLTFLoader.js`

重新整理瀏覽器，遊戲就會**自動從內建 WebGL 切換到 Three.js PBR + 2048×2048 即時軟陰影（PCFSoftShadowMap）+ ACES 電影級色調映射模式**！

*(若沒有安裝，遊戲會自動退回原本的內建 WebGL 3D `js/render3d.js`，完全不會壞掉。)*

---

## 第二步（選配）：放入真實 3D 模型（`.glb`）

把下載好的免費/自製 `.glb` 模型放進 `assets/models/`，並編輯 **`assets/models/manifest.json`** 填上對應路徑（預設全為 `null` 以避免多餘 404 請求）：

```json
{
  "stadium": "assets/models/stadium.glb",
  "pitcher": "assets/models/pitcher.glb",
  "batter": "assets/models/batter.glb"
}
```

填入後重新整理瀏覽器，**`js/render_three.js` 就會自動偵測並載入**（填 `null` 的項目會自動使用 Three.js 程序化 PBR 模型代替）：

| 檔案路徑 | 用途 | 建議來源 |
|---|---|---|
| `assets/models/stadium.glb` | 真實 3D 棒球場（例：臺北大巨蛋、洲際棒球場） | Sketchfab / Blender 匯出 `.glb` |
| `assets/models/pitcher.glb` | 帶骨架動畫的 3D 投手 | Mixamo（下載 `Baseball Pitching` 轉 `.glb`） |
| `assets/models/batter.glb` | 帶骨架動畫的 3D 打者 | Mixamo（下載 `Baseball Strike / Swing` 轉 `.glb`） |

### 5 分鐘從 Mixamo 下載真人動態捕捉動作（免費）
1. 打開 **https://www.mixamo.com**（用免費 Adobe 帳號登入）。
2. 左側 **Characters** 選一個運動員/人形角色（例如 `Y Bot` 或 `Remy`）。
3. 上方 **Animations** 搜尋：
   - **投手**：搜尋 **`Baseball Pitching`**（選 `In Place`），點 **Download**（Format 選 `FBX Binary`、`With Skin`）。
   - **打者**：搜尋 **`Baseball Hit`** 或 **`Baseball Strike`**，點 **Download**（`FBX Binary`、`With Skin`）。
4. 把下載的 `.fbx` 用免費線上轉檔（或 Blender：`File → Import → FBX` → `File → Export → glTF 2.0 (.glb)`）轉成：
   - `assets/models/pitcher.glb`
   - `assets/models/batter.glb`
5. 在 `assets/models/manifest.json` 填入路徑並 Push 上 GitHub，遊戲就會**自動偵測骨架、自動等比例縮放至 6.1 呎並腳貼地面，並把動作影格精準同步到投球釋放與揮棒擊球瞬間！**

### 動畫剪輯名稱建議
- 投手模型（`pitcher.glb`）：動畫名稱包含 `pitch` / `windup` / `throw` 都會自動對應（待機則找 `idle`）。
- 打者模型（`batter.glb`）：動畫名稱包含 `swing` / `hit` / `bat` 都會自動對應（準備姿勢找 `idle`）。
- 守備球員額外動作（選配，填進 `assets/models/manifest.json` 即可自動載入，填 `null` 或省略不會產生 404）：
  - `"fielderRun"`：Mixamo 搜尋 `Fast Run` / `Running`
  - `"fielderThrow"`：Mixamo 搜尋 `Throwing` / `Baseball Throw`
  - `"fielderCatch"`：Mixamo 搜尋 `Catching` / `Baseball Catch`
- 若使用 `stadium.glb`，建議本壘板對齊原點 `(0, 0, 0)`、中外野朝 `+Z` 方向（單位：英尺 ft，或在 `js/render_three.js` 調整 `STADIUM_SCALE`）。

---

## 第三步（選配）：放入真實音效（`.mp3` / `.wav`）

把真實音效放到 `assets/audio/`，並編輯 **`assets/audio/manifest.json`** 填入檔名後重新整理（預設全為 `null`，不會產生 404）：

```json
{
  "crack": "assets/audio/crack.mp3",
  "foul": "assets/audio/foul.mp3",
  "mitt": "assets/audio/mitt.mp3",
  "hr": "assets/audio/hr.mp3",
  "cheer": "assets/audio/cheer.mp3",
  "organ": "assets/audio/organ.mp3",
  "strikeout": "assets/audio/strikeout.mp3",
  "crowd": "assets/audio/crowd.mp3"
}
```

## 第四步（選配）：從 YouTube 擷取真實選手動作與球場音效（在你的 Mac 終端機操作）

由於此開發沙盒無法存取 YouTube / 外部網站，若你想加入真實球星投打動作或現場收音音效，可在自己的 Mac 上執行：

1. **下載 YouTube 片段音檔轉 `.mp3`**（需安裝 `yt-dlp` 與 `ffmpeg`：`brew install yt-dlp ffmpeg`）：
   ```bash
   # 下載音效片段
   yt-dlp -x --audio-format mp3 -o "assets/audio/crack.%(ext)s" "YOUTUBE_URL"
   # 用 ffmpeg 裁切出 0.8 秒木棒擊球聲
   ffmpeg -i assets/audio/crack.mp3 -ss 00:00:12.0 -t 0.8 assets/audio/crack_cut.mp3
   ```
2. **從 YouTube 影片自動生成 3D 骨架動作（`.fbx`）**：
   - 先用 `yt-dlp -f mp4 -o swing.mp4 "YOUTUBE_URL"` 下載側面／正面的清楚揮棒或投球影片（建議 2–5 秒單一選手畫面）。
   - 上傳至免費/試用的 AI Video-to-Mocap 工具：**Plask**（plask.ai）、**Rokoko Video**（rokoko.com/products/vision）或 **Move.ai**，即可直接輸出 Mixamo 相容 `.fbx`！
   - 將產生的 `.fbx` 放進 `assets/models/`，並填進 `assets/models/manifest.json` 即可自動載入。
