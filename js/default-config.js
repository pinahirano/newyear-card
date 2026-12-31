// 自動生成。直接編集せず、tools/build-default.mjs で作り直してください。
export default {
  "version": 1,
  "locale": "ja",
  "card": {
    "recipient": "",
    "sender": "Pina",
    "title": "Happy New Year",
    "message": "今年もよろしくお願いします",
    "musicId": "hata",
    "newsTitle": "2026年 十大ニュース",
    "news": [
      {
        "rank": 10,
        "headline": "",
        "date": "",
        "comment": ""
      },
      {
        "rank": 9,
        "headline": "",
        "date": "",
        "comment": ""
      },
      {
        "rank": 8,
        "headline": "",
        "date": "",
        "comment": ""
      },
      {
        "rank": 7,
        "headline": "",
        "date": "",
        "comment": ""
      },
      {
        "rank": 6,
        "headline": "",
        "date": "",
        "comment": ""
      },
      {
        "rank": 5,
        "headline": "",
        "date": "",
        "comment": ""
      },
      {
        "rank": 4,
        "headline": "",
        "date": "",
        "comment": ""
      },
      {
        "rank": 3,
        "headline": "",
        "date": "",
        "comment": ""
      },
      {
        "rank": 2,
        "headline": "",
        "date": "",
        "comment": ""
      },
      {
        "rank": 1,
        "headline": "2027年もよろしくお願いします！",
        "date": "",
        "comment": ""
      }
    ]
  },
  "copy": {
    "ja": {
      "localeName": "日本語",
      "pageTitle": "{sender}さんからの新年カード",
      "loadingLabel": "カードを準備しています",
      "introName": "{recipient}",
      "introNameEmpty": "For You",
      "signature": "{sender}",
      "language": "言語を選ぶ",
      "audioOn": "音楽を再生する",
      "audioOff": "音楽を消す",
      "audioUnavailable": "音声を再生できないため、映像のみで続けます。",
      "createPrompt": "🎍 あなたの十大ニュースを送ろう",
      "recipientLabel": "受取人のお名前",
      "recipientPlaceholder": "例：山田 花子 様（空欄でも送れます）",
      "senderLabel": "贈り主のお名前",
      "senderPlaceholder": "👉 お名前を入力してください",
      "createButton": "👉 作る",
      "editorHeading": "あなたのカード",
      "titleLabel": "見出し",
      "messageLabel": "メッセージ",
      "musicLabel": "音楽",
      "preview": "プレビュー",
      "back": "戻る",
      "share": "共有する",
      "copyLink": "リンクをコピー",
      "copied": "リンクをコピーしました。",
      "manualCopy": "リンクを選択してコピーしてください。",
      "shareTitle": "{sender}さんからの新年カード",
      "logging": "リンクを作っています…",
      "logFailed": "通信状態を確認して、もう一度お試しください。",
      "required": "{field}を入力してください。",
      "tooLong": "{field}は{max}文字以内にしてください。",
      "lineLimit": "{field}は{max}行以内にしてください。",
      "loadFailed": "通信できず、カードを読み込めませんでした。少し待ってから、再読み込みしてください。",
      "invalidLink": "カードの情報を読み取れないため、標準のカードを表示します。",
      "startButton": "発表スタート ▶",
      "nextAction": "次へ進む",
      "skipButton": "最後へ ▶▶",
      "rankName": "第{rank}位",
      "rankRead": "第{rank}位、{headline}。{date}。{comment}",
      "newsHeading": "十大ニュース",
      "newsProgress": "10件中{count}件 入力済み",
      "newsHeadlineLabel": "ニュースの見出し",
      "newsDateLabel": "時期（任意）",
      "newsCommentLabel": "ひとこと（任意）",
      "newsHeadlinePlaceholder": "20文字まで",
      "newsDatePlaceholder": "例：7月28日",
      "newsEmpty": "未入力",
      "newsUp": "↑",
      "newsDown": "↓",
      "newsSwap": "第{rank}位と入れ替える",
      "newsCheck": "パネルで確認",
      "pasteOpen": "まとめて貼り付け",
      "pasteLabel": "1行に1件ずつ、10行まで貼り付けてください",
      "pasteFrom10": "第10位が先頭",
      "pasteFrom1": "第1位が先頭",
      "pasteApply": "割り当てる",
      "pasteDone": "{count}件を割り当てました。",
      "lineLength": "{field}を改行するときは、1行{max}文字以内にしてください。",
      "newsMissing": "第{rank}位の見出しを入力してください。",
      "draftFound": "入力の途中のカードがあります。",
      "draftResume": "続きから",
      "draftNew": "新しく作る",
      "draftClear": "入力を消す",
      "draftClearAsk": "入力した内容をすべて消しますか？",
      "exportButton": "内容をファイルに書き出す",
      "logOff": "保存先が未設定のため、まだ共有できません。",
      "newsTitleLabel": "十大ニュースのタイトル",
      "newsFirst": "2027年もよろしくお願いします！"
    }
  },
  "audio": {
    "enabled": true,
    "startOn": "board",
    "volume": 0.4,
    "duck": 0.4,
    "duckEffects": 0.25,
    "loop": true,
    "fadeInMs": 150,
    "fadeOutMs": 450,
    "tracks": [
      {
        "id": "hata",
        "label": {
          "ja": "「旗」を立てろ"
        },
        "src": "./audio/hata.m4a",
        "startSec": 0,
        "loopSec": 216.3,
        "volume": 0.78,
        "bpm": 170,
        "beatSec": 0.121
      },
      {
        "id": "studio",
        "label": {
          "ja": "スタジオ（オリジナル）"
        },
        "src": "./audio/studio.m4a",
        "startSec": 0,
        "loopSec": 58.18182,
        "bpm": 132,
        "beatSec": 0
      },
      {
        "id": "silent",
        "label": {
          "ja": "音楽なし"
        },
        "src": null,
        "startSec": 0,
        "loopSec": 0
      }
    ],
    "flapVolume": 0.5,
    "effects": {
      "opening": {
        "src": "./audio/opening.m4a",
        "volume": 0.55
      },
      "fix": {
        "src": "./audio/fix.m4a",
        "volume": 0.6
      },
      "drumroll": {
        "src": "./audio/drumroll.m4a",
        "volume": 0.55
      },
      "first": {
        "src": "./audio/first.m4a",
        "volume": 0.65
      },
      "gate": {
        "src": "./audio/gate.m4a",
        "volume": 0.45
      }
    }
  },
  "timingMs": {
    "scene": {
      "intro": 1600
    },
    "start": {
      "title": 1700,
      "reveal": 2900,
      "lights": 3000,
      "zoom": 5400,
      "zoomEnd": 7900,
      "first": 8400,
      "drop": [
        3300,
        5600
      ]
    },
    "rank": {
      "normal": {
        "fix": 2800,
        "hold": 3600
      },
      "high": {
        "fix": 3400,
        "hold": 4000
      },
      "top": {
        "fix": 5000,
        "hold": 5000
      },
      "commentDelay": 300,
      "readBase": 1500,
      "readPerChar": 110
    },
    "finale": {
      "gate": 1200,
      "pullBack": 2200,
      "signature": 4000,
      "greeting": 4200,
      "panelIn": 600,
      "lift": [
        200,
        2400
      ],
      "music": 4900
    },
    "droneShow": {
      "hold": 3400,
      "morph": 1500
    }
  },
  "style": {
    "displayFont": "'Hiragino Mincho ProN', 'Yu Mincho', serif",
    "bodyFont": "'Hiragino Sans', 'Yu Gothic', sans-serif",
    "ledFont": "'Hiragino Maru Gothic ProN', 'Hiragino Sans', 'Yu Gothic', 'Noto Sans JP', sans-serif",
    "ledTitle": "#FFC24A",
    "ledMessage": "#F6F3FF",
    "ledName": "#A8FFB8",
    "gold": "#FFD369",
    "text": "#FFFFFF",
    "panel": "#04140B",
    "button": "#10733B",
    "boardFont": "'Hiragino Sans', 'Yu Gothic', 'Noto Sans JP', sans-serif",
    "boardText": "#FFFFFF",
    "boardRank": "#FFD94A"
  },
  "limits": {
    "recipient": {
      "maxChars": 24,
      "maxLines": 1
    },
    "sender": {
      "maxChars": 24,
      "maxLines": 1
    },
    "title": {
      "maxChars": 32,
      "maxLines": 2
    },
    "message": {
      "maxChars": 96,
      "maxLines": 3
    },
    "newsHeadline": {
      "maxChars": 20,
      "maxLines": 2,
      "lineChars": 10
    },
    "newsDate": {
      "maxChars": 6,
      "maxLines": 1
    },
    "newsComment": {
      "maxChars": 40,
      "maxLines": 1
    },
    "newsTitle": {
      "maxChars": 20,
      "maxLines": 1
    }
  },
  "log": {
    "url": ""
  },
  "sharing": {
    "enabled": true,
    "allowTextEdit": true,
    "allowMusicChoice": true
  }
};
