export async function POST(request) {
  try {
    const { text } = await request.json()

    const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        system: 'You are a transcription editor. Add natural punctuation (periods, commas, question marks) to the transcript. Do not change, add, or remove any words. Only add punctuation. Return only the cleaned text, nothing else.',
        messages: [{ role: 'user', content: text }],
      }),
    })

    const data = await anthropicRes.json()
    const cleaned = data.content[0].text.trim()

    return Response.json({ cleaned })
  } catch (err) {
    console.log('clean-transcript error:', err.message)
    return Response.json({ error: err.message }, { status: 500 })
  }
}
