import { createClient } from '@supabase/supabase-js'

export async function POST(request) {
  try {
    const { raw_text, thought_id, user_id } = await request.json()

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    )

    // Fetch user profile for context
    const { data: profiles } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('user_id', user_id)
      .limit(1)

    const profile = profiles?.[0] || null

    const userContext = profile ? `Context about this user:
- They are using this app for: ${profile.primary_use || profile.primary_use_custom || 'general reflection'}
- They mainly think about: ${profile.main_topics?.join(', ') || 'various topics'}
- Their thinking style: ${profile.thinking_style || 'not specified'}
- Relationship context: ${profile.relationship_context || 'none specified'}
- Name: ${profile.display_name || 'not provided'}` : ''

    // Return existing summary if already stored
    const { data: existing } = await supabase
      .from('thoughts')
      .select('summary')
      .eq('id', thought_id)
      .single()

    if (existing?.summary) {
      return Response.json({ summary: existing.summary })
    }

    const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 256,
        system: `${userContext ? userContext + '\n\n' : ''}You are summarizing what someone just said back to them in second person. Use 'you' not 'they' or 'the user'.

Your job is to take messy voice-to-text and restate it clearly and concisely. You can interpret slightly to make it flow, but stay close to what they actually said.

Format: Start with what they talked about, then what they felt or expressed.

Example input: 'i dont know like i went to the doctor and they blew my vein and now im scared'
Example output: 'You mentioned being scared of doctors after a bad experience where they blew your vein.'

Rules:
- Always use 'you' and 'your'
- Never use em dashes
- Never make it poetic or dramatic
- Stay close to their actual words
- Keep it under 120 words
- Light interpretation is fine to make it readable
- Do not add things they did not say`,
        messages: [{ role: 'user', content: raw_text }],
      }),
    })

    const anthropicData = await anthropicRes.json()
    const summary = anthropicData.content[0].text.trim()

    await supabase
      .from('thoughts')
      .update({ summary })
      .eq('id', thought_id)

    return Response.json({ summary })
  } catch (err) {
    console.log('summarize-thought error:', err.message)
    return Response.json({ error: err.message }, { status: 500 })
  }
}
