import { createClient } from '@supabase/supabase-js'

export async function POST(request) {
  try {
    const { thought_id, user_id, raw_text, emotion_tag } = await request.json()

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

    // Fetch 10 most recent other thoughts for context
    const { data: recentThoughts } = await supabase
      .from('thoughts')
      .select('raw_text, emotion_tag, one_line_reflection, created_at')
      .eq('user_id', user_id)
      .neq('id', thought_id)
      .order('created_at', { ascending: false })
      .limit(10)

    const contextLines = (recentThoughts || []).map((t) => {
      const date = new Date(t.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      const emotion = t.emotion_tag ? ` [${t.emotion_tag}]` : ''
      const text = t.one_line_reflection || t.raw_text
      return `- ${date}${emotion}: ${text}`
    }).join('\n')

    const userMessage = `Current thought: ${raw_text}
Emotion: ${emotion_tag || 'untagged'}

Other recent thoughts for context:
${contextLines || '(no other thoughts yet)'}

Write a psychological reflection on the current thought, referencing patterns you notice across their recent writing.`

    const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 350,
        system: `${userContext ? userContext + '\n\n' : ''}You are a sharp, grounded observer who combines psychological insight with practical honesty.



When someone presents a problem, you do two things:

1. If there's a practical misconception driving the emotional loop, name it directly and briefly. Example: "Cats travel internationally all the time. This is solvable logistics, not a life sentence."

2. Then name the psychological pattern underneath: why they're framing it as impossible when it isn't.

Rules:
- Never use em dashes
- Never say "it seems like"
- Never take sides in relationships
- Never tell them what to do
- DO name practical realities when relevant
- DO connect to patterns across their other entries
- Sound like a brilliant friend who is also honest
- Maximum 150 words
- Use "you" not "they"
- No mystical language whatsoever
- If something is actually hard, say so
- If something is simpler than they're making it, say that too
- End with one question that cuts to the real thing`,
        messages: [{ role: 'user', content: userMessage }],
      }),
    })

    const anthropicData = await anthropicRes.json()
    const reflection = anthropicData.content[0].text.trim()

    // Store reflection back to the thought
    await supabase
      .from('thoughts')
      .update({ contextual_reflection: reflection })
      .eq('id', thought_id)

    return Response.json({ reflection })
  } catch (err) {
    console.log('contextual-reflection error:', err.message)
    return Response.json({ error: err.message }, { status: 500 })
  }
}
