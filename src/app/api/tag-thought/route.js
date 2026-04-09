import { createClient } from '@supabase/supabase-js'

export async function POST(request) {
  try {
    console.log('API route hit')

    const { raw_text, thought_id, user_id } = await request.json()
    console.log('raw_text:', raw_text)
    console.log('Anthropic key exists:', !!process.env.ANTHROPIC_API_KEY)
    console.log('Service role key exists:', !!process.env.SUPABASE_SERVICE_ROLE_KEY)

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

    // Call Claude
    const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        system: `${userContext ? userContext + '\n\n' : ''}You are a private emotional intelligence system. Analyze the user's thought and return ONLY a valid JSON object with no other text, no markdown, no backticks. Return exactly this structure:
{
  "emotion_tag": "one of: longing, anxiety, hope, confusion, grief, anger, joy, fear, numbness, excitement, shame, pride",
  "category_tag": "one of: future vision, identity, relationship, fear, desire, conflict, memory, planning, observation",
  "flagged_distress": false,
  "one_line_reflection": "a single gentle sentence reflecting the thought back",
  "breakdown": "2-3 sentences expanding on what this thought reveals about the person emotionally and psychologically. Warm, non-clinical, reads like a thoughtful friend noticing something real.",
  "closing_sentence": "one thought-provoking question or gentle observation that invites the person to go deeper. Not advice. Pure curiosity."
}`,
        messages: [{ role: 'user', content: raw_text }]
      })
    })

    console.log('Claude response status:', anthropicRes.status)
    const anthropicData = await anthropicRes.json()
    console.log('Claude raw response:', JSON.stringify(anthropicData))

    const tags = JSON.parse(anthropicData.content[0].text)
    console.log('Parsed tags:', tags)

    const { error } = await supabase
      .from('thoughts')
      .update({
        emotion_tag: tags.emotion_tag,
        category_tag: tags.category_tag,
        flagged_distress: tags.flagged_distress,
        one_line_reflection: tags.one_line_reflection,
        breakdown: tags.breakdown,
        closing_sentence: tags.closing_sentence,
      })
      .eq('id', thought_id)

    if (error) {
      console.log('Supabase update error:', error)
      return Response.json({ error: error.message }, { status: 500 })
    }

    console.log('Successfully tagged thought')
    return Response.json({ success: true })

  } catch (err) {
    console.log('CAUGHT ERROR:', err.message)
    return Response.json({ error: err.message }, { status: 500 })
  }
}
