# 政治背默 · 小奶娃陪伴版

<a href="https://anexecutor.github.io/politics-recall/"><img src="screenshots/play.svg" width="126" height="42" alt="在线试玩"></a> &nbsp; <a href="https://github.com/anexecutor/politics-recall/releases/latest/download/politics-recall-demo.zip"><img src="screenshots/download.svg" width="144" height="42" alt="下载离线版"></a>

**这周背马原，下周背自己的期末提纲。** 导入复习资料，选出想背的章节，从填核心词练到整段默写。答错的词会回到原句里，方便下次重练。

[换成自己的资料](#换成自己的资料) · [资料格式说明](MATERIALS.md) · [JSON 模板](examples/template.json) · [从源码运行](#本地构建)

![小奶娃戴上圣诞帽和围巾，轻点卡片上沿扫雪，积雪又慢慢补齐。](screenshots/christmas-loop.gif)

在 **我的 → 外观与个性化 → 圣诞模式** 打开开关，回到首页点点积雪。轻触小奶娃，换一句鼓励。开始答题后，彩灯和飘雪会自动停下。

## 先背一道马原简答题

**矛盾的两种基本属性是什么？** 从双方相互依存和相互排斥这两个角度试着回答。

1. 点 **在线试玩**，或下载离线包，解压后用浏览器打开 `index.html`。
2. 点 **开始新练习 → 下一步 → 开始练习**。第一空填「同一性」，第二空填「斗争性」。
3. 也可以两空都填「同一性」，点 **核对本节** 看看错在哪里。订正后交卷，再从 **错题** 回到原句。

| 回忆原理，填入关键词 | 对照原句，订正易混词 |
|:---:|:---:|
| <img src="screenshots/practice.png" width="245" alt="默写矛盾的同一性和斗争性"> | <img src="screenshots/review.png" width="245" alt="把斗争性误填为同一性后的逐字对照"> |

在 **题库** 里可以按章节多选，也可以直接搜「剩余价值」或「因果关系」。

| 内置材料 | 知识点 | 适合练习的内容 |
|---|---:|---|
| 大学马原 · 马克思主义哲学 | 6 | 辩证法、实践与认识、社会基本矛盾、人民群众的作用 |
| 大学马原 · 马克思主义政治经济学 | 4 | 商品二因素、劳动二重性、价值量、两种剩余价值生产方法 |
| 大学马原 · 科学社会主义 | 2 | 两大发现与科学社会主义、共产主义社会的基本特征 |
| 高中政治 · 校园议题与推理练习 | 6 | 调查、公共决策、推断、因果关系与反例 |

## 换成自己的资料

**一两处改动**　打开「我的 → 编辑题库」，改写正文、指定必挖词或补充认可答案。

**换整套笔记**　打开「题库 → 更换资料」，下载模板。把一条简答题的标题、答案和核心词分别填进 `title`、`text`、`core`。选文件或粘贴 JSON，检查第一条的挖空位置，再点 **确认使用**。

| 选择文件或粘贴文字 | 先看挖空位置，再切换 |
|:---:|:---:|
| <img src="screenshots/materials.png" width="245" alt="更换资料、下载模板和本机资料列表"> | <img src="screenshots/material-preview.png" width="245" alt="马原期末复习资料的一档挖空预览"> |

每套资料单独保存草稿、错题、成绩和个人改稿。切回旧资料就能接着背。手机上点 **格式说明与示例 → 填入示例**，可以直接在网页里改一份模板。

[查看完整字段、示例和常见错误](MATERIALS.md) · [打开两题模板](examples/template.json) · [查看内置 18 题](examples/demo.json)

## 四种练法

| 方式 | 用法 |
|---|---|
| 输入默写 | 从核心名词、重点词语、关键短语练到整段默写。逐空、逐节或整篇核对 |
| 遮挡背诵 | 先在心里背，再点开遮挡处，自评熟练度 |
| 原文阅读 | 顺着高亮词读完整段，找出句子里的关键关系 |
| 问答闪卡 | 先读题干，自己组织答案，再翻面核对 |

更换设备前，在 **我的 → 导出备份** 保存所有资料和学习记录。在新设备用 **导入备份** 合并。只想分享笔记时，发送自己编写的资料 JSON 即可。

## 本地构建

在源码目录运行下列命令。构建和测试只用 Node.js 内置模块，已用 Node.js 22.23.2 验证。

```sh
node build.cjs
node --test tests/demo.test.cjs
node build.cjs --check examples/template.json
```

用浏览器打开 `dist/index.html`。复制这个文件到手机也能练习。要制作自己的单文件版本，可以按[格式说明](MATERIALS.md)替换 `examples/demo.json` 再构建。

## 目录

| 路径 | 用途 |
|---|---|
| `MATERIALS.md`、`examples/template.json` | 资料格式与可改写的模板 |
| `examples/demo.json` | 大学马原和高中政治的内置资料 |
| `build.cjs`、`src/materials.js`、`src/decks.js` | 构建、校验、导入及切换资料 |
| `src/engine.js`、`src/study.js` | 挖空、核对、订正、评分与复习 |
| `src/app.js`、`src/library.js`、`src/events.js` | 界面、目录、启动与输入事件 |
| `src/store.js`、`src/backup.js` | 浏览器存储、编辑与备份 |
| `assets/mascot/`、`src/art.cjs` | 日常、圣诞小奶娃与装饰 |
| `src/skin.*`、`src/launch.*`、`src/snow.*` | 主题、开场和积雪互动 |
| `screenshots/`、`tests/demo.test.cjs` | 动图、截图、入口按钮和自动测试 |

## 数据与素材

- **材料**　马原部分为自编复习提要。选题参考[高校课程大纲](https://mks.gzhs.edu.cn/info/1011/1100.htm)，劳动二重性和两种剩余价值生产方法分别参照[西南大学的文献研析](https://epc.swu.edu.cn/info/1130/3314.htm)与[西安工业大学的教学材料](https://xgszb.xatu.edu.cn/info/12337/120617_5.htm)。科学社会主义部分参考[两大发现与科学社会主义的创立](https://qgxb.zzuli.edu.cn/zzqgyxyxb/article/doi/10.3969/j.issn.1009-3729.2018.02.002)。高中政治部分使用自拟校园情境。
- **进度**　导入的资料和练习记录保存在当前浏览器。看到临时模式提示时，请在离开前导出备份。
- **小奶娃**　日常与圣诞各 9 种造型，另有 6 张装饰，来自项目的 AI 辅助图集。[日常首页](screenshots/home.png) · [圣诞首页](screenshots/christmas.png)
- **图标**　来自 [Lucide](https://lucide.dev/license)，ISC 和 MIT 声明见[图标许可](src/lucide-LICENSE.txt)。角色与装饰的再利用请联系作者。
