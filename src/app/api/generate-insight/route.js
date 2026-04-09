import { createClient } from '@supabase/supabase-js'

function getWeekStart(date = new Date()) {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day
  return new Date(d.setDate(diff))
}

export async function POST(request) {
  try {
    const { user_id } = await request.json()

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    )

    const thisWeekStart = getWeekStart()
    const nextWeekStart = new Date(thisWeekStart)
    nextWeekStart.setDate(nextWeekStart.getDate() + 7)
    const next_insight_date = nextWeekStart.toISOString()

    const week_start = thisWeekStart.toISOString()

    // Return existing insight for this week if it exists
    const { data: existing } = await supabase
      .from('insights')
      .select('*')
      .eq('user_id', user_id)
      .eq('week_start', week_start)
      .single()

    if (existing) {
      return Response.json({ success: true, insight: existing, next_insight_date })
    }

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

    // Fetch threads and recent thoughts
    const [{ data: threads }, { data: recentThoughts }] = await Promise.all([
      supabase
        .from('threads')
        .select('*')
        .eq('user_id', user_id)
        .order('updated_at', { ascending: false })
        .limit(6),
      supabase
        .from('thoughts')
        .select('*')
        .eq('user_id', user_id)
        .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
    ])

    if (!recentThoughts || recentThoughts.length < 3) {
      return Response.json({ success: true, insight: null, next_insight_date })
    }

    const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 512,
        system: `${userContext ? userContext + '\n\n' : ''}You are a private reflection system. You have access to one person's thoughts and emotional threads from the past 7 days.

Write a weekly insight using this exact format:

Paragraph 1 (2-3 sentences): What themes kept showing up in their thinking this week. Use tentative language: 'it seems like', 'you returned to', 'there's a pull toward'

Paragraph 2 (1 sentence): Name the emotional undercurrent underneath everything.

Paragraph 3 (1 sentence): A single gentle open question. Not advice. Pure curiosity.

Tone rules:
- Sounds like a thoughtful friend not a therapist
- No em dashes
- No clinical language
- No predictions
- Warm and grounding
- Maximum 120 words total
- Plain text only, no formatting`,
        messages: [
          {
            role: 'user',
            content: JSON.stringify({ threads: threads ?? [], thoughts: recentThoughts }),
          },
        ],
      }),
    })

    const anthropicData = await anthropicRes.json()
    const content = anthropicData.content[0].text.trim()

    const { data: inserted, error: insertError } = await supabase
      .from('insights')
      .insert({ user_id, content, week_start })
      .select()
      .single()

    if (insertError) {
      return Response.json({ error: insertError.message }, { status: 500 })
    }

    return Response.json({ success: true, insight: inserted, next_insight_date })
  } catch (err) {
    console.log('generate-insight error:', err.message)
    return Response.json({ error: err.message }, { status: 500 })
  }
}
