// Bruhza AI: talks to the Anthropic API and lets the model act on tabs through a few safe tools.
// There is deliberately no tool that opens an address, so text on a web page cannot make the AI send data out.
const ids = { type: 'array', items: { type: 'integer' }, description: 'Tab ids from the list of open tabs' };
const TOOLS = [
  { name: 'close_tabs', description: 'Close open tabs. Only when the user asks to close tabs. The user can undo it.', input_schema: { type: 'object', properties: { ids }, required: ['ids'] } },
  { name: 'move_tabs', description: 'Group tabs by moving them into a workspace. Creates the workspace if no workspace has that name.', input_schema: { type: 'object', properties: { ids, workspace: { type: 'string', description: 'Short workspace name' } }, required: ['ids', 'workspace'] } },
  { name: 'switch_tab', description: 'Show one of the open tabs.', input_schema: { type: 'object', properties: { id: { type: 'integer' } }, required: ['id'] } },
  { name: 'search_history', description: "Search the titles and addresses of pages the user visited. Use when they ask about something they saw before. Try several related words.", input_schema: { type: 'object', properties: {
    queries: { type: 'array', items: { type: 'string' }, description: 'Each is searched on its own; words inside one query must all match. An empty string matches everything in the date range.' },
    from_days_ago: { type: 'number', description: 'Oldest day to include' }, to_days_ago: { type: 'number', description: 'Newest day to include, 0 for now' } }, required: ['queries'] } }
];
async function askAi({ key, model, system, messages, runTool, fetchFn = fetch }) {
  const talk = [...messages];
  for (let round = 0; round < 8; round++) {
    const r = await fetchFn('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: 1500, system, messages: talk, tools: TOOLS })
    });
    const j = await r.json();
    if (!r.ok) return { error: j.error?.message || `Request failed (${r.status})` };
    const calls = j.content.filter(c => c.type === 'tool_use');
    if (!calls.length || j.stop_reason !== 'tool_use') return { text: j.content.filter(c => c.type === 'text').map(c => c.text).join('') };
    talk.push({ role: 'assistant', content: j.content });
    talk.push({ role: 'user', content: calls.map(c => {
      let out, bad = false;
      try { out = runTool(c.name, c.input || {}); } catch (e) { out = e.message; bad = true; }
      return { type: 'tool_result', tool_use_id: c.id, content: String(out), ...(bad ? { is_error: true } : {}) };
    }) });
  }
  return { error: 'That took too many steps. Try asking for one thing at a time.' };
}
module.exports = { askAi, TOOLS };
