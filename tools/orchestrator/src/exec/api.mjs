// api execution kind — call a provider's HTTP endpoint directly.
//
// IMPORTANT: a raw API call returns TEXT; it does not edit files in the worktree.
// So `api` is right for REVIEWERS and PLANNERS (they return a verdict / a plan),
// but a file-editing coding task needs a harness — use the `cli` kind with env
// overrides for those. The runner/gate handle a text-only result gracefully (an
// api coding task that changes nothing is bounced by the empty-diff check).
//
// agent.api: { format: "openai"|"anthropic", baseUrl, model?, maxTokens? }
// Key is read from agent.auth.env.
export async function runApi(agent, promptText) {
  const api = agent.api || {}
  const key = process.env[agent.auth?.env || '']
  if (!api.baseUrl || !key) {
    return { kind: 'unconfigured', reason: `${agent.id}: need api.baseUrl and ${agent.auth?.env || 'an API key env'}` }
  }
  const model = api.model || agent.model
  const maxTokens = api.maxTokens || 4096
  try {
    let url, headers, body, pick
    if ((api.format || 'openai') === 'anthropic') {
      url = `${api.baseUrl.replace(/\/$/, '')}/v1/messages`
      headers = { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' }
      body = { model, max_tokens: maxTokens, messages: [{ role: 'user', content: promptText }] }
      pick = (j) => (j.content || []).map((b) => b.text || '').join('')
    } else {
      url = `${api.baseUrl.replace(/\/$/, '')}/v1/chat/completions`
      headers = { 'content-type': 'application/json', authorization: `Bearer ${key}` }
      body = { model, max_tokens: maxTokens, messages: [{ role: 'user', content: promptText }] }
      pick = (j) => j.choices?.[0]?.message?.content || ''
    }
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) })
    if (res.status === 429) return { kind: 'result', configured: true, stdout: '', code: 1, rateLimited: true, tokens: 0 }
    if (!res.ok) return { kind: 'result', configured: true, stdout: '', code: 1, error: `HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`, tokens: 0 }
    const json = await res.json()
    const text = pick(json)
    const tokens = (json.usage?.total_tokens) || ((json.usage?.input_tokens || 0) + (json.usage?.output_tokens || 0)) || null
    return { kind: 'result', configured: true, stdout: text, code: 0, tokens, rateLimited: false }
  } catch (e) {
    return { kind: 'result', configured: true, stdout: '', code: 1, error: e.message, tokens: 0 }
  }
}
