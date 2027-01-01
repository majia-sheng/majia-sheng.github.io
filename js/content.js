/**
 * ============================================================
 * 深夜 AI 小屋 — 站点内容配置文件 (js/content.js)
 * ============================================================
 * 想修改网站上的任何文字、项目介绍、单词卡、联系链接或小机器人台词，
 * 只需要编辑这个文件并推送到 GitHub main 分支，几分钟内自动生效。
 *
 * 隐私说明：请勿在公开仓库中写入真实姓名、手机号、私人邮箱或住址。
 */

export const SITE_CONTENT = {
  siteTitle: "深夜 AI 小屋",
  siteSubtitle: "一个人与 AI 折腾项目的深夜角落",

  // 开场小机器人欢迎语
  introGreeting: "欢迎来到深夜 AI 小屋！点点屋里的东西看看吧~",

  // 点击小机器人时轮播的预设对话（纯本地，不调用任何 API）
  robotDialogues: [
    "深夜写代码的时候，暖橙色台灯最让人安心啦。",
    "试着点点桌上的电脑、书架或者窗户看看？",
    "听说屋里藏着 3 个小彩蛋……台灯好像挺耐点的？",
    "我在努力记住 VOXIS 里的 23,384 个英文单词！",
    "点一下窗外，就能在深夜和白天之间切换光影哦。",
    "桌上的热咖啡好像一直在冒气，要不要戳一下？",
    "如果你赶时间，右上角有「快速浏览」可以直接看全部内容。"
  ],

  // 6 个可交互物件的基础标签
  objects: {
    computer: { name: "电脑 · 项目桌面", shortName: "电脑" },
    bookshelf: { name: "书架 · VOXIS 单词卡", shortName: "书架" },
    phone: { name: "手机 · AI 操控实验室", shortName: "手机" },
    tv: { name: "电视 · 视频作品", shortName: "电视" },
    window: { name: "窗户 · 切换昼夜", shortName: "窗户" },
    mailbox: { name: "信箱 · 联系方式", shortName: "信箱" }
  },

  // 1. 电脑：迷你桌面系统里的可拖动项目窗口
  computer: {
    osTitle: "MidnightOS v1.0",
    hint: "点击桌面图标打开项目窗口，可自由拖动窗口标题栏",
    projects: [
      {
        id: "voxis",
        icon: "📘",
        title: "VOXIS",
        subtitle: "纯离线英语学习安卓 App",
        status: "代表作",
        summary: "专为离线场景打造的安卓英语学习应用，内置美式离线发音引擎，不依赖网络也能随时背词。",
        highlights: [
          "完全离线运行，无需联网",
          "内置美式离线发音",
          "收录 23,384 个英文词汇",
          "包含四级 / 六级 / 雅思 / 日常四本词书"
        ],
        note: "应用截图与安装包下载页：装修中"
      },
      {
        id: "ai-phone-lab",
        icon: "📱",
        title: "AI 操控安卓手机",
        subtitle: "实验室项目",
        status: "实验中",
        summary: "探索让 AI 直接理解并操作安卓手机应用的工作流与后台副屏交互体验。",
        highlights: [
          "无需 adb / root 的手机应用操作探索",
          "自然语言驱动多步操作流程",
          "更多实测演示与技术笔记整理中"
        ],
        note: "演示视频与详细说明：装修中"
      },
      {
        id: "more-projects",
        icon: "🛠️",
        title: "更多项目",
        subtitle: "装修中",
        status: "装修中",
        summary: "新的小工具和想法正在打磨中，完成后会陆续摆进这间小屋。",
        highlights: [
          "暂未公开更多条目",
          "你可以在 js/content.js 中随时新增项目窗口"
        ],
        note: "内容持续补充中"
      }
    ]
  },

  // 2. 书架：VOXIS 与可翻转单词卡
  bookshelf: {
    appName: "VOXIS",
    tagline: "纯离线英语学习安卓 App",
    stats: [
      { label: "收录词量", value: "23,384 词" },
      { label: "离线发音", value: "内置美式发音" },
      { label: "运行方式", value: "纯离线 · Android" },
      { label: "内置词书", value: "四级 / 六级 / 雅思 / 日常" }
    ],
    underConstructionNote: "App 实机截图与下载入口：装修中",
    books: ["全部", "四级", "六级", "雅思", "日常"],
    flashcards: [
      {
        book: "四级",
        word: "resilient",
        phonetic: "/rɪˈzɪljənt/",
        pos: "adj.",
        meaning: "有弹性的；能迅速恢复的；坚韧的",
        example: "A resilient system recovers quickly after an unexpected failure."
      },
      {
        book: "四级",
        word: "curiosity",
        phonetic: "/ˌkjʊriˈɑːsəti/",
        pos: "n.",
        meaning: "好奇心；求知欲",
        example: "Curiosity often leads to the most interesting late-night projects."
      },
      {
        book: "六级",
        word: "ephemeral",
        phonetic: "/ɪˈfemərəl/",
        pos: "adj.",
        meaning: "短暂的；瞬息的",
        example: "Neon reflections on rain-soaked streets feel wonderfully ephemeral."
      },
      {
        book: "六级",
        word: "lucid",
        phonetic: "/ˈluːsɪd/",
        pos: "adj.",
        meaning: "清晰的；头脑清醒的；易懂的",
        example: "She wrote a lucid explanation of how the offline engine works."
      },
      {
        book: "雅思",
        word: "ubiquitous",
        phonetic: "/juːˈbɪkwɪtəs/",
        pos: "adj.",
        meaning: "无处不在的；普遍存在的",
        example: "Smartphones have become ubiquitous tools for everyday learning."
      },
      {
        book: "雅思",
        word: "pragmatic",
        phonetic: "/præɡˈmætɪk/",
        pos: "adj.",
        meaning: "务实的；讲究实效的",
        example: "Taking a pragmatic approach helped ship the first version on time."
      },
      {
        book: "日常",
        word: "cozy",
        phonetic: "/ˈkoʊzi/",
        pos: "adj.",
        meaning: "温暖舒适的；惬意的",
        example: "A warm desk lamp makes the room feel cozy at midnight."
      },
      {
        book: "日常",
        word: "unwind",
        phonetic: "/ˌʌnˈwaɪnd/",
        pos: "v.",
        meaning: "放松；解开；松弛下来",
        example: "Listening to soft rain helps me unwind after a long day."
      }
    ]
  },

  // 3. 手机：实验室（AI 操控安卓手机）
  phone: {
    title: "实验室 · AI 操控安卓手机",
    badge: "装修中",
    description: "探索让 AI 助手直接理解屏幕并操作安卓应用，把重复的手机操作变成一句话就能完成的事。",
    cards: [
      {
        title: "方向说明",
        text: "聚焦自然语言指令到手机界面操作的闭环体验，减少繁琐的手动切换。"
      },
      {
        title: "实机演示与录屏",
        text: "装修中 — 正在整理可公开展示的演示片段与说明文档。"
      },
      {
        title: "更新计划",
        text: "装修中 — 后续会在本页陆续补充实验记录。"
      }
    ]
  },

  // 4. 电视：视频作品
  tv: {
    title: "视频作品",
    badge: "装修中",
    channels: [
      {
        ch: "CH 01",
        title: "项目演示频道",
        status: "装修中",
        desc: "VOXIS 与 AI 手机实验室的实机演示视频正在筹备中。"
      },
      {
        ch: "CH 02",
        title: "深夜折腾记录",
        status: "装修中",
        desc: "创作过程与灵感片段暂未上传，敬请期待。"
      },
      {
        ch: "CH 03",
        title: "待定频道",
        status: "装修中",
        desc: "可在 js/content.js 中随时添加视频链接或介绍。"
      }
    ]
  },

  // 5. 窗户：昼夜切换说明
  windowPanel: {
    nightTitle: "深夜模式",
    nightDesc: "深蓝紫夜空、暖橙台灯与青色屏幕光，适合安静折腾。",
    dayTitle: "白天模式",
    dayDesc: "晴朗柔和的日光洒进小屋，换一种明快的心情看看房间。"
  },

  // 6. 信箱：联系方式（严禁写入未授权的个人隐私信息）
  mailbox: {
    title: "信箱 · 联系方式",
    subtitle: "目前仅公开 GitHub 主页，其他联络方式暂在整理中。",
    links: [
      {
        label: "GitHub",
        value: "@majia-sheng",
        url: "https://github.com/majia-sheng",
        status: "可用"
      },
      {
        label: "更多社交 / 联络方式",
        value: "装修中",
        url: "",
        status: "装修中"
      }
    ]
  },

  // 3 个隐藏彩蛋配置
  easterEggs: {
    lamp: {
      id: "lamp",
      title: "派对灯开启！",
      message: "发现彩蛋 1：连点台灯触发深夜派对灯模式，再连点或点击关闭可恢复暖光。",
      hint: "书桌上的暖橙色台灯，多点几下会怎样？"
    },
    robot: {
      id: "robot",
      title: "开心转圈舞！",
      message: "发现彩蛋 2：小机器人被你逗开心了，跳起了一段转圈舞！",
      hint: "多戳几下在屋里散步的小机器人试试？"
    },
    coffee: {
      id: "coffee",
      title: "深夜续命咖啡！",
      message: "发现彩蛋 3：热腾腾的深夜咖啡已续杯，灵感 +100%！",
      hint: "书桌一角有杯一直在冒热气的饮品……"
    }
  }
};
