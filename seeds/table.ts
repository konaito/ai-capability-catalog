// 種の32項目。2026-12-02 に公式ページを読んで作った表を、そのまま写したもの。実測は1件も無い。
// - about は「別項目にする理由」の文。表の文のまま
// - fetch は、URL を取りに来る道具が公式ページに書いてあるかどうか
//   記載あり＝URL やページを開く道具の記載がある。検索のみ＝検索の記載だけ。
//   未記載＝公式ページで確認できていない。端末あり＝手元か VM の端末を持つと公式に書いてある
// - pages は、その項目について読んだ公式ページ。製品名の一致で割り当てた
// - aboutUnverified は、about の文を「未確認」にする理由（公式ページの記載で裏づけられていないもの）
export type Fetch = "記載あり" | "検索のみ" | "未記載" | "端末あり";

export type SeedRow = {
  id: string;
  slug: string;
  about: string;
  fetch: Fetch;
  pages: string[];
  aliases?: string[];
  aboutUnverified?: string;
};

// 公式ページを読んだ日
export const SEED_CHECKED_ON = "2026-12-02";

const OPENAI_HELP = "https://help.openai.com/articles/20001275-chatgpt-work-and-codex";
const OPENAI_WORK = "https://openai.com/index/chatgpt-for-your-most-ambitious-work/";
const OPENAI_DOTS_DOC = "https://learn.chatgpt.com/docs/dots.md";
const OPENAI_DOTS = "https://openai.com/index/introducing-dots/";
const CLAUDE_ONE = "https://support.claude.com/en/articles/16761823-claude-cowork-and-chat-are-one-claude";
const CLAUDE_CODE = "https://code.claude.com/docs/en/overview";
const CLAUDE_CHROME = "https://claude.com/claude-in-chrome";
const CLAUDE_M365 = "https://claude.com/resources/articles/collaborate-with-claude-across-excel-powerpoint-word-and-outlook";
const GROK_CURSOR = "https://grok.com/news/cursor-is-now-grok-build";
const GROK_BUILD = "https://docs.grok.com/build/whats-new";
const GROK_BOT = "https://grok.com/product/bot";
const GROK = "https://grok.com/product/grok";
const MUSE_NEWS = "https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/";
const MUSE_CODE = "https://research.meta.ai/blog/introducing-muse-code-and-muse-spark-1-2";
const MUSE = "https://muse.ai/";
const GEMINI_TASK = "https://support.google.com/gemini/answer/17094507?hl=en";
const ANTIGRAVITY = "https://antigravity.google/docs/getting-started";
const COPILOT_COWORK = "https://www.microsoft.com/en-us/microsoft-365/blog/2026/06/16/copilot-cowork-is-now-generally-available";
const M365_COPILOT = "https://support.microsoft.com/topic/6f4e0ad9-d354-461e-8640-03d1629febfc";
const GITHUB_COPILOT = "https://docs.github.com/en/copilot/get-started/features";

export const SEED_ROWS: SeedRow[] = [
  { id: "chatgpt", slug: "chatgpt", about: "Chat。会話と検索", fetch: "検索のみ", pages: [OPENAI_HELP] },
  { id: "chatgpt<work>", slug: "chatgpt-work", about: "Web・モバイルの Work。OpenAI のクラウドで動く。プラグイン、定期タスク", fetch: "未記載", pages: [OPENAI_HELP, OPENAI_WORK] },
  { id: "chatgpt<work>@desktop", slug: "chatgpt-work-desktop", about: "手元のファイルとアプリ、内蔵ブラウザ、Computer Use", fetch: "記載あり", pages: [OPENAI_HELP, OPENAI_WORK] },
  { id: "codex", slug: "codex", about: "デスクトップの Codex ビューと CLI。手元のリポジトリと端末", fetch: "端末あり", pages: [OPENAI_HELP] },
  { id: "codex<cloud>", slug: "codex-cloud", about: "OpenAI 管理の計算機でコーディングのタスクを動かす", fetch: "未記載", pages: [OPENAI_HELP] },
  { id: "chatgpt<dots>", slug: "chatgpt-dots", about: "常駐。dot ごとのクラウド計算機とブラウザ、プラグイン、メモ", fetch: "記載あり", pages: [OPENAI_DOTS_DOC, OPENAI_DOTS] },
  { id: "claude", slug: "claude", about: "Web・モバイル。Cowork と統合済み。検索、コネクタ、コード実行、定期タスク", fetch: "記載あり", pages: [CLAUDE_ONE] },
  { id: "claude@desktop", slug: "claude-desktop", about: "claude の内容に加えて、手元のフォルダ、内蔵ブラウザ、computer use", fetch: "記載あり", pages: [CLAUDE_ONE] },
  { id: "claude-code", slug: "claude-code", about: "CLI・IDE・デスクトップ。手元で動く、MCP、スキル", fetch: "端末あり", pages: [CLAUDE_CODE] },
  { id: "claude-code<web>", slug: "claude-code-web", about: "claude.ai/code。手元の環境なし", fetch: "未記載", pages: [CLAUDE_CODE] },
  { id: "claude<chrome>", slug: "claude-chrome", about: "ログイン済みのページを読み、クリックと入力", fetch: "記載あり", pages: [CLAUDE_CHROME] },
  { id: "claude<m365>", slug: "claude-m365", about: "Excel・PowerPoint・Word・Outlook の中で動く", fetch: "未記載", pages: [CLAUDE_M365] },
  { id: "grok", slug: "grok", about: "チャット（Web・モバイル・X の中）。ライブ検索", fetch: "検索のみ", pages: [GROK] },
  { id: "grok<bot>", slug: "grok-bot", about: "Bot ごとのクラウド計算機。サイトにログインして操作、ルーティン、記憶", fetch: "記載あり", pages: [GROK_BOT] },
  { id: "grok-build", slug: "grok-build", about: "端末の grok。手元のシェルとファイル、MCP、スキル", fetch: "端末あり", pages: [GROK_BUILD, GROK_CURSOR] },
  {
    id: "grok-build@desktop",
    slug: "grok-build-desktop",
    about: "旧 Cursor。手元かクラウド VM、computer use",
    fetch: "記載あり",
    pages: [GROK_CURSOR, GROK_BUILD],
    // 2026-11-30 に Cursor は Grok Build に改名された
    aliases: ["cursor"],
  },
  { id: "muse", slug: "muse", about: "専用の Linux 計算機とフルブラウザ、コネクタ、記憶", fetch: "記載あり", pages: [MUSE_NEWS, MUSE] },
  { id: "muse-code", slug: "muse-code", about: "端末のコーディングエージェント（ベータ）", fetch: "端末あり", pages: [MUSE_CODE] },
  { id: "gemini", slug: "gemini", about: "Chat。道具は公式ページで確認できていない", fetch: "未記載", pages: [], aboutUnverified: "公式ページで確認できていない" },
  { id: "gemini<task>", slug: "gemini-task", about: "旧 Spark。クラウドのブラウザか手元の Chrome、遠隔の計算機、スケジュール", fetch: "記載あり", pages: [GEMINI_TASK] },
  { id: "antigravity", slug: "antigravity", about: "デスクトップ・agy・IDE 拡張。手元で動く、内蔵ブラウザ、端末、MCP", fetch: "記載あり", pages: [ANTIGRAVITY] },
  { id: "dia", slug: "dia", about: "ブラウザ。開いているタブと連携アプリを読む", fetch: "未記載", pages: ["https://www.diabrowser.com/release-notes/latest"] },
  { id: "hermes", slug: "hermes", about: "Hermes Agent。手元か自前のサーバー、端末、cron、Telegram などの入口", fetch: "端末あり", pages: ["https://github.com/NousResearch/hermes-agent"] },
  { id: "opencode", slug: "opencode", about: "OSS のコーディングエージェント。端末、MCP", fetch: "端末あり", pages: ["https://opencode.ai/docs"] },
  { id: "m365-copilot", slug: "m365-copilot", about: "Chat。Work IQ オンで Graph、オフで Bing の索引", fetch: "検索のみ", pages: [M365_COPILOT] },
  {
    id: "m365-copilot<cowork>",
    slug: "m365-copilot-cowork",
    about: "クラウドのみ。手元のファイルとスクリプトは不可",
    fetch: "未記載",
    pages: [COPILOT_COWORK],
    aboutUnverified: "二次情報",
  },
  { id: "github-copilot", slug: "github-copilot", about: "IDE のエージェントと、issue から PR を作るエージェント。面ごとの道具は未確認", fetch: "未記載", pages: [GITHUB_COPILOT] },
  { id: "perplexity<computer>", slug: "perplexity-computer", about: "隔離環境にファイルシステムと本物のブラウザ", fetch: "記載あり", pages: ["https://www.perplexity.ai/hub/blog/introducing-perplexity-computer"] },
  { id: "perplexity<comet>", slug: "perplexity-comet", about: "ブラウザ", fetch: "未記載", pages: [], aboutUnverified: "公式ページを読めていない" },
  { id: "manus", slug: "manus", about: "Cloud Computer、Automations、手元の Computer Use", fetch: "記載あり", pages: ["http://manus.im/blog/introducing-manus-2-0"] },
  { id: "openclaw", slug: "openclaw", about: "OSS。手元で動く、WhatsApp などの入口", fetch: "未記載", pages: ["https://github.com/openclaw/openclaw"] },
  { id: "devin", slug: "devin", about: "セッションごとの VM、自前のブラウザ", fetch: "記載あり", pages: ["https://devin.ai/"] },
];
