# SALIS Fleet — API keys & rotation

Keys live **only** in a gitignored `.env.fleet` on each device (copy from
`.env.fleet.example`). Never put a key in any committed file. Rotate any key that
has been pasted into chat, email, or a shared file.

**Rotate = create a new key, paste it into `.env.fleet`, confirm it works, then
revoke the old one.**

## Where to rotate each key

| Key (env var) | Provider / page | Direct link |
|---|---|---|
| `GLM_API_KEY` | Zhipu / z.ai — API keys | https://z.ai/manage-apikey/apikey-list |
| `MINIMAX_API_KEY` | MiniMax platform — Interface Key | https://platform.minimax.io/user-center/basic-information/interface-key |
| `BYTEPLUS_API_KEY` | BytePlus ModelArk console — use the **Coding Plan** key | https://console.byteplus.com/ark |
| `OPENCODE_API_KEY` | OpenCode Zen dashboard | https://opencode.ai/ |
| `COMMANDCODE_API_KEY` | CommandCode dashboard ⚠️ verify path | https://commandcode.ai/ |
| `GEMINI_API_KEY` | Google AI Studio — API keys (expect `AIza…`) | https://aistudio.google.com/apikey |
| `MANUS_API_KEY` | Manus — Settings → API Keys | https://open.manus.ai/ |
| `ANTHROPIC_API_KEY` | Anthropic Console — API keys (Claude reviewer) | https://console.anthropic.com/settings/keys |
| `OPENAI_API_KEY` | OpenAI Platform — API keys (Codex reviewer) | https://platform.openai.com/api-keys |

⚠️ **CommandCode**: the exact dashboard path wasn't confirmed — after signing in,
look for "Dashboard" or "API keys". If the link 404s, search "commandcode.ai api key".

## Which key goes on which device

Each plan's key sits only on the device that runs it (see `config/devices.json`):

| Device | Keys in its `.env.fleet` |
|---|---|
| **HP** | `GLM_API_KEY`, `OPENCODE_API_KEY`, `BYTEPLUS_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY` |
| **DELL** | `MINIMAX_API_KEY`, `COMMANDCODE_API_KEY`, `MANUS_API_KEY`, `OPENAI_API_KEY` |

## Setup on each device

```powershell
copy tools\orchestrator\.env.fleet.example tools\orchestrator\.env.fleet
# edit .env.fleet, paste the rotated keys for THIS device
git status --porcelain tools\orchestrator\.env.fleet   # must print nothing (ignored)
node tools\orchestrator\bin\salis-fleet.mjs status
```

## Notes

- The Anthropic-lane plans (GLM, MiniMax, BytePlus) run through the `claude` CLI
  pointed at their own endpoint; `ANTHROPIC_API_KEY` is blanked for those runs so
  they never draw your real Anthropic quota.
- `GEMINI_API_KEY` should start with `AIza…`. A key starting `AQ.` is a different
  Google credential — regenerate a proper API key in AI Studio if auth fails.
