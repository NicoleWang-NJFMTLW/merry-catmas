# 🎄 Merry Catmas

**一棵由上千朵花组成的 3D 圣诞树，飘着雪的夜晚花园 —— 还可以放进你自己的猫。**
*A 3D Christmas tree made of a thousand flowers in a snowy night garden — and you can add your own cats.*

### 👉 [在线体验 / Live demo](https://nicolewang-njfmtlw.github.io/merry-catmas/) · [下载桌面版 / Download](https://github.com/NicoleWang-NJFMTLW/merry-catmas/releases/latest)

![GitHub stars](https://img.shields.io/github/stars/NicoleWang-NJFMTLW/merry-catmas?style=flat&color=e59bbb) ![Downloads](https://img.shields.io/github/downloads/NicoleWang-NJFMTLW/merry-catmas/total?style=flat&color=b79be6&label=downloads)

![Merry Catmas](docs/preview.jpg)

---

## ✨ 能做什么

- 🌸 **满天花 → 花树**：开场花朵在夜空里一朵朵亮起，再盘旋聚成一棵发光的花树，树顶开出一朵发光的白玫瑰
- ❄️ **雪落在花园里**：飘雪、花上积雪、远处的花丛和月光
- 🌙 / ☀️ **夜晚和白天**两种风格，右上角切换
- 🐱 **放进你自己的猫**：选一个品种，树下就会坐着一只 **Q 版的它**（摇尾巴、眨眼、偶尔蹦一下）；照片会变成飘在空中、挂在树上的「照片花」，正脸照还会被拼成一张立体的**花瓣猫脸**
- ✋ **手势控制**（用电脑摄像头）：

| 手势 | 效果 |
|---|---|
| 🖐 张开手掌 | 花树散开成满天花，左右挥手像风一样吹动花朵 |
| ✊ 握拳 | 聚回花树 |
| ☝️ 竖食指左右移动 | 转动花树 / 猫脸 |
| ✌️ 比耶 | 变成花瓣猫脸，再比一次换下一只 |
| 🤏 捏合 | 弹出一张猫猫照片，再捏一下换下一张 |
| 🐱 猫出现在镜头前 | 自动变成花瓣猫脸 |

键盘也可以：`空格` 散开/聚合，`1`~`9` 看对应猫的脸，`Esc` 回到花树，鼠标点照片花看大图。

## 🐱 怎么放进自己的猫

1. 打开[网页](https://nicolewang-njfmtlw.github.io/merry-catmas/)，点右上角 **🐱**
2. 写上猫的名字，点「选择照片」（或直接把照片拖进框里），每只猫最多 20 张
3. **选品种**：英短蓝、英短金渐层、美短、狸花、橘猫、玳瑁、三花、奶牛猫、黑猫、白猫、布偶、暹罗、金吉拉、缅因，或者「按照片配色」自动取毛色；再挑眼睛颜色（可以选异色眼）、长毛 / 短毛、小奶猫。左边会实时预览 Q 版的样子
4. 点一张照片设为「正脸」—— 脸正对镜头、光线亮、脸占画面大一些的效果最好
5. 点「生成 ✨」，等几秒到几十秒。最多可以放 9 只猫

### 🔒 隐私

- **照片不会上传**：所有处理（找猫、抠出猫的轮廓、拼花瓣脸）都在你自己的浏览器里完成，用的是你设备的算力
- 结果只保存在**这个浏览器**里，换设备或换浏览器看不到；点 🐱 →「清除我的猫」随时删除
- 照片重新压缩时，拍摄地点等隐藏信息会被去掉
- 网页只统计**数字**（打开次数、生成次数、猫和照片的数量），不收集名字、照片或任何个人信息。统计代码在 [`stats-worker/`](stats-worker/worker.js)

## 🖥 桌面 mini 版（Mac / Windows）

一棵透明背景的小花树，浮在你的电脑桌面最上层，一直下着雪。

- **下载**：到 [Releases](https://github.com/NicoleWang-NJFMTLW/merry-catmas/releases/latest) 下载
  - Mac（苹果芯片和英特尔芯片都可以）：`Merry.Catmas_*_universal.dmg`，打开后把 Merry Catmas 拖进「应用程序」
  - Windows 10 / 11：`Merry.Catmas_*_x64-setup.exe`，双击安装
- **第一次打开**：因为没有付费做签名，系统会有安全提示
  - Mac 提示"无法验证开发者"：打开「系统设置 → 隐私与安全性」，找到 Merry Catmas，点「仍要打开」
  - Windows 提示"Windows 已保护你的电脑"：点「更多信息」→「仍要运行」
- **用法**：按住拖动位置 · 双击散开 / 聚合 · 拖边缘改大小 · 鼠标移上去点右上角 × 关闭

> 桌面版用的是系统自带的网页内核（Tauri），所以安装包很小、占内存也少。源码在 [`desktop/`](desktop/)。

## 💻 在自己电脑上运行

需要一个本地网页服务器（直接双击 `index.html` 打不开）：

```bash
git clone https://github.com/NicoleWang-NJFMTLW/merry-catmas.git
cd merry-catmas
python3 -m http.server 8000
```

然后用浏览器打开 <http://localhost:8000>。不需要安装任何依赖。

## 🛠 用到的技术

- [Three.js](https://threejs.org/) —— 3D 画面：每朵花都是一个粒子，由自己写的着色器控制飞行、翻转、发光
- [MediaPipe](https://developers.google.com/mediapipe) —— 手势识别、识别画面里的猫、抠出猫的轮廓（全部在浏览器本地运行）
- [Tauri](https://tauri.app/) —— 桌面 mini 版
- 花朵素材是用 Google Gemini 生成的莫奈风水彩花

## 📄 许可证 License

代码采用 [MIT License](LICENSE)。第三方库的许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

---

## English

**Merry Catmas** is a dreamy 3D Christmas tree built from over a thousand watercolor flowers, set in a snowy night garden.

- Flowers light up one by one in the night sky, then swirl together into a glowing flower tree
- Day / night themes, falling snow, moonlight
- **Add your own cats**: pick a breed (British Shorthair, tabby, calico, tuxedo, ragdoll, Siamese…), eye color and fur length, and a chibi version of your cat sits under the tree; your photos become "photo flowers", and the front-facing photo is turned into a 3D **petal cat face**
- **Hand gestures** via webcam: open palm to scatter, fist to gather, ✌️ for cat faces, pinch to view photos

**Privacy:** photos never leave your device. Everything runs locally in your browser and results are stored only in that browser (clear them anytime). Only anonymous counts (page views, number of generations) are collected — no names or photos.

**Desktop mini (macOS & Windows):** a tiny transparent flower tree that floats above your desktop. Download from [Releases](https://github.com/NicoleWang-NJFMTLW/merry-catmas/releases/latest): `.dmg` for macOS, `-setup.exe` for Windows. The app is unsigned: on macOS open *System Settings → Privacy & Security → Open Anyway*; on Windows click *More info → Run anyway*. Drag to move, double-click to scatter / gather.

**Run locally:** `python3 -m http.server 8000` in this folder, then open <http://localhost:8000>.

Built with Three.js and MediaPipe. Flower artwork generated with Google Gemini. Code under the MIT License.
