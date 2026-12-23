# D3Builder · 3D 属性编辑器

本项目用于在能源行业数字孪生项目中，创建厂区的3D模型。目前简单覆盖电热厂。

基于 **Electron + three.js** 的 3D 建模场景属性编辑器：从应用内 `3DM` 目录读取模型素材，支持弹窗预览素材、把素材加入建模场景、用鼠标拖拽或属性面板编辑整体模型的基本属性（位置、旋转、长宽高、颜色等），并将场景保存为 JSON。

![界面总览](docs/images/overview.png)

## 目录

- [启动方式](#启动方式)
- [功能一：素材库（3DM 目录）](#功能一素材库3dm-目录)
- [功能二：弹窗查看素材](#功能二弹窗查看素材)
- [功能三：把素材加入建模场景](#功能三把素材加入建模场景)
- [功能四：编辑模型基本属性](#功能四编辑模型基本属性)
- [功能五：鼠标拖拽移动模型](#功能五鼠标拖拽移动模型)
- [功能六：锁定 / 解锁对象](#功能六锁定--解锁对象)
- [功能七：保存场景与成功提示](#功能七保存场景与成功提示)
- [功能八：打开场景 JSON（自动取景）](#功能八打开场景-json自动取景)
- [内置模型素材一览](#内置模型素材一览)
- [素材与场景 JSON 格式](#素材与场景-json-格式)
- [根目录网页查看器 index.html](#根目录网页查看器-indexhtml)
- [项目结构与工具脚本](#项目结构与工具脚本)

## 启动方式

**方式一：双击运行应用（推荐）**

在访达中双击项目根目录的 `D3Builder.app` 即可，无需联网、无需命令行。

**方式二：从源码启动**

```bash
cd D3Play
npm install        # 首次运行
npm start
```

**重新打包为 .app**

```bash
npm run package    # 生成 D3Builder.app（内置运行时、three.js 与 3DM 素材）
```

> 提示：更新应用后请先按 `⌘Q` 完全退出旧窗口再重新打开，确保加载的是新版本。

界面分为四块：**顶栏**（打开/保存/另存为/重置视角/重读素材库）、**左侧素材库与场景对象**、**中间 3D 视口**、**右侧基本属性面板**，底部为状态栏。

---

## 功能一：素材库（3DM 目录）

应用启动时会自动扫描 `D3Builder.app/Contents/Resources/app/3DM/` 目录中的所有 `*.json` 模型素材，列在左侧“素材库”中。每行显示素材名称、默认尺寸摘要，以及两个按钮：

- **查看**：弹出独立小窗预览该素材
- **+ 加入**：把该模型素材加入当前建模场景

![素材库面板](docs/images/library.png)

**新增素材**：把整体模型 JSON 放入 `3DM` 目录（源码运行时为 `D3Play/3DM/`），点击顶栏 **重读素材库** 即可看到。

---

## 功能二：弹窗查看素材

点击某个素材行的 **查看** 按钮，会弹出一个独立预览小窗（约 680×560），单独渲染该素材的模型，可拖拽旋转、滚轮缩放、右键平移；小窗左上角显示“素材预览 · 素材名”。

![素材预览小窗](docs/images/preview-office.png)

重复点击其他素材的“查看”会复用该小窗并切换为对应模型。

---

## 功能三：把素材加入建模场景

点击素材行的 **+ 加入**，素材作为整体模型实例加入主窗口的建模场景：

- 左侧“场景对象”列表新增一行，显示实例名称、来源素材、锁头按钮和删除按钮
- 新实例自动错开摆放（第 1 个在原点，后续按尺寸向右错开）
- 场景第一次加入模型时会自动取景，把模型完整框入视口
- 视口中：**空白处拖拽** 旋转视角、**滚轮** 缩放、**右键平移**、**点击模型** 选中（蓝色包围框高亮）
- 顶栏 **重置视角** 会把所有场景对象重新框入画面

![建模场景](docs/images/scene.png)

---

## 功能四：编辑模型基本属性

点选场景对象后，右侧“基本属性”面板显示并可编辑该整体模型的属性：

| 属性组 | 可编辑内容 |
|---|---|
| 基本信息 | 名称、对象类型（只读） |
| 位置与朝向 | 位置 X / Y / Z (m)、旋转 Y (°) |
| 模型尺寸 | 宽度 X、长度 Z、高度 / 层高、层数等（按素材类型显示） |
| 外观 | 墙面颜色、屋顶颜色、玻璃颜色等（取色器或十六进制输入） |

![属性面板](docs/images/props.png)

说明：

- 编辑器只对**整体模型**做属性编辑，不拆分内部零件；修改参数后整个模型按参数一次性重建
- 所有素材的长、宽类尺寸上限统一限制在 **600 m** 以内，弧度类参数按直径换算（半径 ≤ 300 m）后同样受 600 m 限制，超限输入会自动钳制
- 属性修改即时生效，标题栏出现未保存标记 `*`

---

## 功能五：鼠标拖拽移动模型

在视口中**按住模型直接拖动**即可改变它的位置：

- 普通拖拽：沿地面在 X / Z 方向移动
- **Shift + 拖拽**：沿垂直方向（Y）上下移动（不低于地面 y = 0）
- 拖动时属性面板的“位置 X/Y/Z”输入框实时同步，底部状态栏显示实时坐标
- 锁定状态的对象不可拖动（见下一节）

![拖拽移动模型](docs/images/drag.png)

---

## 功能六：锁定 / 解锁对象

每个场景对象行尾（删除按钮 `×` 左侧）有一个锁头按钮：

- 点击**锁定**（锁头变为琥珀色闭合状态）后：
  - 右侧所有属性输入框禁用变灰，顶部出现“已锁定：属性不可修改”提示条
  - 视口中无法拖拽移动该模型
  - 无法从场景中删除该对象
- 再点击一次**解除锁定**，即可继续编辑与拖拽
- 锁定状态随场景 JSON 一起保存

![锁定状态下的场景对象](docs/images/lock-list.png)

![锁定状态下的属性面板](docs/images/lock-props.png)

---

## 功能七：保存场景与成功提示

- 顶栏 **保存**（`⌘S`）写回当前场景文件；**另存为**（`⇧⌘S`）选择新路径
- 未打开过文件时点击保存会弹出系统对话框选择保存位置
- 保存成功后，界面顶部中央弹出绿色提示条 **“✓ 保存成功：文件名.json”**，约 2.6 秒后淡出；同时底部状态栏显示完整保存路径，未保存标记消失

![保存成功提示](docs/images/toast.png)

---

## 功能八：打开场景 JSON（自动取景）

点击顶栏 **打开 JSON**（`⌘O`）或菜单“文件 → 打开 JSON…”：

- 支持本应用的建模场景 JSON（`instances` 数组）
- 也兼容直接打开单个整体模型素材 JSON（`objects` 数组），会自动包成一个场景实例
- 打开后会**自动取景**：视野自动调整到能完整显示场景中的全部元素；空场景则使用 JSON 中的默认机位
- 旧版细节节点格式（`nodes` 数组）会提示不支持

---

## 内置模型素材一览

应用内置 31 个参数化整体模型素材（基础建筑 + 电厂工艺设施两批 + 厂区环境第三批），均可预览、加入场景并编辑基本属性：

| 素材 | 预览 | 默认尺寸 | 可编辑尺寸参数 |
|---|---|---|---|
| **储煤穹顶** (`coalDome`) | ![储煤穹顶](docs/images/preview-dome.png) | 半径 26 m，穹顶高 21.3 m，底墙高 5.7 m | 平面半径、穹顶高度、底墙高度 |
| **冷却塔** (`coolingTower`) | ![冷却塔](docs/images/preview-tower.png) | 高 55 m，底半径 22 m，喉部半径 11 m，顶半径 14.5 m | 高度、底部/喉部/顶部半径 |
| **办公楼** (`officeBuilding`) | ![办公楼](docs/images/preview-office.png) | 40 × 26 m，2 层，层高 4.5 m | 宽度、长度、层高（3～15）、层数 |
| **办公楼 2** (`officeBlock`) | ![办公楼 2](docs/images/preview-office2.png) | 72 × 18 m，2 层，层高 4.2 m（首层柱廊 + 上层悬挑） | 宽度、长度、层高（3～15）、层数（2～10） |
| **厂房整体模型** (`factoryModel`) | ![厂房](docs/images/preview-factory.png) | 11.5 × 20 m，檐高 8 m | 宽度、长度、高度、屋顶出挑、屋顶厚度 |
| **地板** (`floorSlab`) | ![地板](docs/images/preview-floor.png) | 22.2 × 30.5 m，厚 0.56 m | 宽度、长度、厚度、颜色 |
| **干煤棚** (`coalShed`) | ![干煤棚](docs/images/preview-shed.png) | 跨度 30 m，长度 80 m，拱高 12 m | 跨度、长度、拱高 |
| **绿地** (`grassSlab`) | ![绿地](docs/images/preview-grass.png) | 30 × 20 m，厚 0.2 m | 宽度、长度、厚度、颜色 |
| **锅炉房** (`boilerHouse`) | ![锅炉房](docs/images/preview-boiler.png) | 36 × 24 m，4 层，层高 5 m（平屋顶） | 宽度、长度、层高（2～15）、层数 |
| **烟囱** (`chimney`) | ![烟囱](docs/images/preview-chimney.png) | 高 180 m，底半径 9 m，顶半径 3.2 m（红白航标条带） | 高度、底部半径、顶部半径 |
| **脱硫吸收塔** (`absorberTower`) | ![脱硫吸收塔](docs/images/preview-absorber.png) | 直径 14 m，高 38 m | 直径、高度 |
| **烟气净化区** (`flueGasUnit`) | ![烟气净化区](docs/images/preview-fluegas.png) | 36 × 18 m，高 16 m（除尘器 + 烟道 + 引风机房） | 宽度、长度、高度 |
| **主厂房** (`mainPowerHouse`) | ![主厂房](docs/images/preview-powerhouse.png) | 70 × 40 m，高 48 m（前低汽机房 + 后高锅炉房） | 宽度、长度、高度 |
| **输煤栈桥** (`conveyorGallery`) | ![输煤栈桥](docs/images/preview-gallery.png) | 水平长 80 m，落差 28 m，廊宽 5 m | 水平长度、落差高度、廊道宽度 |
| **转运站** (`transferStation`) | ![转运站](docs/images/preview-transfer.png) | 10 × 10 m，高 22 m | 宽度、长度、高度 |
| **升压站** (`substation`) | ![升压站](docs/images/preview-substation.png) | 60 × 40 m，构架高 16 m（主变 ×3 + 构架龙门 + 控制楼） | 宽度、长度、构架高度 |
| **热网首站** (`heatingStation`) | ![热网首站](docs/images/preview-heatstation.png) | 42 × 22 m，高 16 m（车间 + 缓冲罐 + 出口集箱） | 宽度、长度、高度 |
| **蒸汽管廊** (`pipeRack`) | ![蒸汽管廊](docs/images/preview-piperack.png) | 长 60 m，高 6 m，宽 4 m | 长度、管廊高度、管廊宽度 |
| **空冷岛** (`airCooledIsland`) | ![空冷岛](docs/images/preview-acc.png) | 60 × 25 m，高 18 m（平台 + 2 排风机 + 两侧管束墙） | 宽度、长度、高度 |
| **灰库** (`ashSilo`) | ![灰库](docs/images/preview-ashsilo.png) | 直径 8 m，高 24 m（锥底筒仓 + 支腿） | 直径、高度 |
| **化学水处理车间** (`waterTreatment`) | ![化学水处理车间](docs/images/preview-watertreat.png) | 42 × 26 m，高 12 m（车间 + 储罐群 + 集管） | 宽度、长度、高度 |
| **消防水池** (`fireWaterPool`) | ![消防水池](docs/images/preview-firepool.png) | 30 × 20 m，池壁高 2.2 m（含水面 + 消防泵房） | 宽度、长度、池壁高度 |
| **点火油罐区** (`oilTankArea`) | ![点火油罐区](docs/images/preview-oiltank.png) | 24 × 16 m，3 座 6 × 8 m 油罐（防火堤围堰） | 宽度、长度、油罐直径、油罐高度、油罐数量（1～6） |
| **氨区** (`ammoniaArea`) | ![氨区](docs/images/preview-ammonia.png) | 26 × 18 m，罐径 5 m，罐高 10 m（立式 ×2 + 卧式 + 气化小间） | 宽度、长度、罐体直径、罐体高度 |
| **围墙** (`perimeterWall`) | ![围墙](docs/images/preview-wall.png) | 长 40 m，高 2.4 m，厚 0.3 m（柱墩 + 压顶） | 长度、高度、厚度 |
| **厂区大门** (`gateHouse`) | ![厂区大门](docs/images/preview-gate.png) | 16 × 8 m，门卫室高 4 m（门柱 + 栅栏门 + 门卫室 + 道闸） | 宽度、长度、门卫室高 |
| **厂区道路** (`roadSlab`) | ![厂区道路](docs/images/preview-road.png) | 路长 60 m，路宽 8 m，厚 0.15 m | 路长、路宽、厚度 |
| **地磅房** (`weighBridge`) | ![地磅房](docs/images/preview-weigh.png) | 18 × 12 m，值守室高 3.6 m（地磅台 + 引坡 + 道闸） | 宽度、长度、值守室高 |
| **运煤卡车** (`coalTruck`) | ![运煤卡车](docs/images/preview-truck.png) | 车长 9 m，车宽 2.8 m，车高 3.4 m | 车长、车宽、车高 |
| **检修车间** (`workshop`) | ![检修车间](docs/images/preview-workshop.png) | 30 × 18 m，高 8 m（双卷帘门） | 宽度、长度、高度 |
| **绿化树木** (`treeRow`) | ![绿化树木](docs/images/preview-trees.png) | 排列长 20 m，5 棵，树高 6 m，冠幅半径 1.8 m | 排列长度、树木数量（1～30）、树高、冠幅半径 |

各素材还支持颜色参数（墙体/屋顶/塔筒/玻璃/草色等），见右侧属性面板。

---

## 素材与场景 JSON 格式

**模型素材 JSON**（位于 `3DM/`）：包含 `meta`、`camera`、`environment`、`objects`（单个整体模型对象，`type` 为素材类型，`params` 为参数）。

**建模场景 JSON**（保存/打开）：在其基础上用 `instances` 数组描述场景，每个实例记录 `type`、`params`、`transform`（位置/旋转Y）、`locked` 等：

```json
{
  "format": "d3play.scene",
  "version": 3,
  "meta": { "name": "建模场景", "units": "m", "rotationUnit": "deg" },
  "camera": { "fov": 26, "position": [31.5, 21.5, 23.5], "target": [10.2, 3.1, -9] },
  "environment": { "background": {}, "lights": {}, "ground": {} },
  "instances": [
    {
      "id": "inst-1",
      "type": "officeBuilding",
      "asset": "办公楼.json",
      "name": "办公楼",
      "locked": false,
      "params": { "width": 40, "depth": 26, "floorHeight": 4.5, "floors": 2 },
      "transform": { "position": [0, 0, 0], "rotationY": 0 }
    }
  ]
}
```

---

## 根目录网页查看器 index.html

项目根目录的 `index.html` 是一个独立的网页版查看器：读取同目录的 `factoryjson.json` 场景数据，复用应用相同的渲染内核生成全部 3D 模型，并按内容自动取景。

![网页查看器](docs/images/viewer.png)

由于浏览器限制本地模块加载与 `fetch`，需通过本地 HTTP 服务打开：

```bash
cd D3Play
python3 -m http.server 8080
# 浏览器访问 http://localhost:8080/index.html
```

---

## 项目结构与工具脚本

```
D3Play/
├─ D3Builder.app/            # 可双击运行的 macOS 应用（内置 3DM 素材）
├─ 3DM/                      # 模型素材目录（31 个）：基础建筑 9 个 + 电厂第一批 9 个 + 电厂第二批 6 个 + 厂区环境第三批 7 个（围墙、厂区大门、厂区道路、地磅房、运煤卡车、检修车间、绿化树木）
├─ app/
│  ├─ main.js / preload.js   # Electron 主进程与预加载脚本（文件对话框、素材库、预览小窗）
│  ├─ index.html / app.js / style.css   # 编辑器界面与交互逻辑
│  ├─ preview.html / preview.js         # 素材预览小窗
│  └─ kernel/                # 渲染内核：models.js（参数化模型）、textures.js（贴图）、build.js（环境/工具）
├─ tools/                    # 素材生成与打包脚本
│  ├─ build-factory.mjs  build-tower.mjs  build-floor.mjs  build-grass.mjs
│  ├─ build-dome.mjs  build-coal-shed.mjs  build-boiler-house.mjs  build-office.mjs  build-office2.mjs
│  ├─ build-plant.mjs         # 电厂第一批素材（烟囱、脱硫吸收塔、烟气净化区、主厂房、输煤栈桥、转运站、升压站、热网首站、蒸汽管廊）
│  ├─ build-plant2.mjs        # 电厂第二批素材（空冷岛、灰库、化学水处理车间、消防水池、点火油罐区、氨区）
│  ├─ build-site.mjs          # 厂区环境第三批素材（围墙、厂区大门、厂区道路、地磅房、运煤卡车、检修车间、绿化树木）
│  ├─ make-icon.py           # 生成应用图标
│  └─ package-mac.sh         # 打包 D3Builder.app
├─ index.html                # 网页版场景查看器（加载 factoryjson.json）
├─ factoryjson.json          # 示例场景数据（供 index.html 使用）
└─ docs/images/              # README 截图
```

**常用命令**

```bash
npm start                  # 源码方式运行编辑器
npm run package            # 打包 D3Builder.app
node tools/build-office.mjs   # 重新导出某个素材 JSON 到 3DM/
```

**快捷键**

| 快捷键 | 功能 |
|---|---|
| `⌘O` | 打开场景 JSON |
| `⌘S` | 保存 |
| `⇧⌘S` | 另存为 |
| `⌘0` | 重置视角（按场景内容取景） |
| `Esc` | 取消选中 |
