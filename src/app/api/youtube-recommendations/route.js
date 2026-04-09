export async function POST(request) {
  try {
    const { dominant_emotions, thread_titles, recent_thoughts, user_id } = await request.json()

    // Step 1: Use Claude to generate targeted search queries
    const userMessage = `Here is what this person has been thinking about this week:

${recent_thoughts || 'Not provided'}

Their dominant emotions: ${dominant_emotions || 'general'}
Their main patterns: ${(thread_titles || []).join(', ') || 'not yet identified'}

Generate 3 specific YouTube search queries that would find genuinely helpful videos for their exact situation.`

    const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 300,
        system: `You generate YouTube search queries for someone based on their private journal entries this week.
Return ONLY a valid JSON array of 3 search queries.
Example: ["overcoming analysis paralysis", "how to make big life decisions", "dealing with uncertainty anxiety"]
Each query must be:
- Under 7 words
- A real type of YouTube video that exists
- Relevant to their specific situation
- Focused on psychology, mindset, or practical advice
No em dashes. Return JSON array only.`,
        messages: [{ role: 'user', content: userMessage }],
      }),
    })

    const claudeData = await claudeRes.json()
    const raw = claudeData.content?.[0]?.text?.trim()
    if (!raw) return Response.json({ recommendations: [] })

    let jsonStr = raw
    const fenceMatch = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
    if (fenceMatch) jsonStr = fenceMatch[1]

    const queries = JSON.parse(jsonStr)

    // Step 2: Search YouTube for each query and take the top result
    const youtubeKey = process.env.YOUTUBE_API_KEY
    console.log('YOUTUBE_API_KEY present:', !!youtubeKey, '| first 6 chars:', youtubeKey?.slice(0, 6))
    if (!youtubeKey) {
      console.log('YOUTUBE_API_KEY not set — returning search queries only')
      return Response.json({
        recommendations: queries.map((q) => ({ search_query: q })),
      })
    }

    const videos = await Promise.all(
      queries.map(async (query) => {
        try {
          const ytRes = await fetch(
            `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query)}&type=video&maxResults=1&relevanceLanguage=en&safeSearch=strict&key=${youtubeKey}`
          )
          const ytData = await ytRes.json()
          const item = ytData.items?.[0]
          if (!item) return null
          return {
            search_query: query,
            videoId: item.id.videoId,
            url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
            thumbnail: item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url,
            title: item.snippet.title,
            channel: item.snippet.channelTitle,
            description: item.snippet.description,
          }
        } catch (err) {
          console.log('YouTube search error for query:', query, err.message)
          return null
        }
      })
    )

    const found = videos.filter(Boolean)

    // Step 3: Generate a short reason for each video using Claude
    if (found.length > 0) {
      const reasonRes = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 300,
          system: `You write one-sentence explanations (max 12 words) of why a YouTube video is relevant to someone's emotional patterns. Be specific to their emotions and patterns. No em dashes. No quotes around the sentence.`,
          messages: [{
            role: 'user',
            content: `The person's dominant emotions this week: ${dominant_emotions}.
Their patterns: ${(thread_titles || []).join(', ') || 'not identified'}.

For each video, write one sentence (max 12 words) explaining why it helps them specifically.
Return ONLY a JSON array of strings, one per video, in the same order.

Videos:
${found.map((v, i) => `${i + 1}. "${v.title}" — ${v.description?.slice(0, 100) || ''}`).join('\n')}`,
          }],
        }),
      })

      const reasonData = await reasonRes.json()
      const reasonRaw = reasonData.content?.[0]?.text?.trim()
      if (reasonRaw) {
        try {
          let reasonJson = reasonRaw
          const rf = reasonRaw.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
          if (rf) reasonJson = rf[1]
          const reasons = JSON.parse(reasonJson)
          reasons.forEach((r, i) => {
            if (found[i]) found[i].reason = r
          })
        } catch (_) {}
      }
    }

    const recommendations = found.map(({ description, ...rest }) => rest)
    console.log('YouTube videos:', recommendations)
    return Response.json({ recommendations })
  } catch (err) {
    console.log('youtube-recommendations error:', err.message)
    return Response.json({ recommendations: [] })
  }
}
