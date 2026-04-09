import { createClient } from '@supabase/supabase-js'

function titleOverlap(title1, title2) {
  const words1 = (title1 || '').toLowerCase().split(' ')
  const words2 = (title2 || '').toLowerCase().split(' ')
  return words1.filter((w) => w.length > 3 && words2.includes(w)).length
}

function findMatchingThread(proposedTitle, existingThreads) {
  if (!proposedTitle) return null
  for (const t of existingThreads) {
    if (!t.title) continue
    if (titleOverlap(proposedTitle, t.title) >= 2) return t
  }
  return null
}

async function generateThreadInsight(supabase, threadId) {
  console.log('Generating insight for thread:', threadId)

  const { data: threadThoughts } = await supabase
    .from('thoughts')
    .select('raw_text, emotion_tag, created_at')
    .eq('thread_id', threadId)
    .order('created_at', { ascending: true })

  console.log('Thought count:', threadThoughts?.length ?? 0)
  console.log('Thoughts being sent to Claude:', JSON.stringify(threadThoughts, null, 2))

  if (!threadThoughts || threadThoughts.length < 2) return null

  const entriesList = threadThoughts.map((t) =>
    `Entry: ${t.raw_text}`
  ).join('\n---\n')

  const userMessage = `Here are ${threadThoughts.length} journal entries that share a pattern:\n\n${entriesList}\n\n---\nGenerate the thread insight JSON.`

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 900,
      system: `You generate psychological thread insights for a private journal app. You receive multiple journal entries that share a pattern. Return ONLY valid JSON, no markdown, no backticks.

Return exactly this structure:
{
  "title": "A tendency to [specific pattern] OR The belief that [specific belief] OR A pattern of [specific behavior]. Under 8 words. No em dashes. Should feel like a psychological insight the user will want to click on.",
  "insight_headline": "One sentence that names the core pattern directly. No em dashes. No flowery language. Direct and specific. Example: You tend to wait for external conditions to give you permission to begin.",
  "evidence_quotes": ["1-2 sentence summary of what they said in one entry that shows the pattern", "1-2 sentence summary of what they said in another entry", "1-2 sentence summary from another entry"],
  "meaning": "What this pattern creates internally. 2-3 sentences. Use direct observation language: it seems like, you tend to, there is a pattern of. Not a report. A direct read. Example: It seems like you have tied your sense of possibility entirely to things you do not have yet. This means you are effectively waiting for permission to begin your life. The waiting itself becomes the obstacle, not the missing pieces.",
  "life_reflection": "How this shows up in their actual life. 2-3 sentences. Name specific things they mentioned. Use: it seems like, you tend to, instead of moving forward you. Example: It seems like instead of moving forward with what is in front of you, you tend to hyperfixate on the gap between where you are and where you think you need to be.",
  "reflection_prompt": "A 3-part closing. Sentence 1: Based on everything above, you [direct observation connecting all sections]. Sentence 2: This could be because [compassionate non-judgmental possible reason]. Sentence 3: [One optimistic open question that invites growth not just reflection]."
}

Rules for ALL fields:
- Never use em dashes anywhere
- Never use: beautiful, wrestle, cosmic, soul, universe, journey, liminal, energy, vibration, magical
- title must start with: A tendency, The belief, A pattern, The habit, or A cycle
- evidence_quotes should be SUMMARIES not direct quotes
- meaning and life_reflection use tentative direct language: it seems like, you tend to, there is a pattern of
- reflection_prompt ends with optimism not just a question
- Use you throughout
- Sound like a sharp psychologically informed friend`,
      messages: [{ role: 'user', content: userMessage }],
    }),
  })

  const data = await res.json()
  const raw = data.content?.[0]?.text?.trim()

  console.log('Raw insight response:', raw)

  if (!raw) {
    console.log('Empty response from Claude. Full API response:', JSON.stringify(data))
    return { error: 'Empty Claude response', thoughtCount: threadThoughts.length }
  }

  // Strip markdown code fences if Claude wrapped the JSON
  let jsonStr = raw
  const fenceMatch = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
  if (fenceMatch) {
    jsonStr = fenceMatch[1]
    console.log('Stripped code fences from response')
  }

  try {
    const parsed = JSON.parse(jsonStr)
    console.log('Parsed insight:', JSON.stringify(parsed, null, 2))
    return { parsed, thoughtCount: threadThoughts.length }
  } catch (e) {
    console.log('JSON parse error:', e.message)
    console.log('Raw string that failed:', jsonStr)
    return { error: `JSON parse failed: ${e.message}`, raw: jsonStr, thoughtCount: threadThoughts.length }
  }
}

export async function POST(request) {
  try {
    const { user_id } = await request.json()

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

    // Check for unthreaded thoughts
    const { count: unthreadedCount } = await supabase
      .from('thoughts')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user_id)
      .is('thread_id', null)
      .not('emotion_tag', 'is', null)

    // Check for threads missing insight data (need to backfill)
    const { data: threadsNeedingInsights } = await supabase
      .from('threads')
      .select('id')
      .eq('user_id', user_id)
      .is('insight_headline', null)

    const hasUnthreaded = unthreadedCount && unthreadedCount > 0
    const hasMissingInsights = threadsNeedingInsights && threadsNeedingInsights.length > 0

    // If nothing to do at all, exit early
    if (!hasUnthreaded && !hasMissingInsights) {
      return Response.json({ success: true, message: 'All threads up to date' })
    }

    // If no new thoughts to cluster but some threads need insights, skip to insight generation
    if (!hasUnthreaded && hasMissingInsights) {
      for (const { id: threadId } of threadsNeedingInsights) {
        const result = await generateThreadInsight(supabase, threadId)
        if (result?.parsed) {
          const { parsed: insight, thoughtCount } = result
          await supabase
            .from('threads')
            .update({
              title: insight.title ?? null,
              insight_headline: insight.insight_headline ?? null,
              evidence_quotes: insight.evidence_quotes ?? null,
              meaning: insight.meaning ?? null,
              life_reflection: insight.life_reflection ?? null,
              reflection_prompt: insight.reflection_prompt ?? null,
              summary: insight.meaning ?? null,
              thought_count: thoughtCount,
            })
            .eq('id', threadId)
        }
      }
      return Response.json({ success: true, message: 'Insights generated' })
    }

    // Fetch all tagged thoughts for this user
    const { data: thoughts, error: fetchError } = await supabase
      .from('thoughts')
      .select('id, raw_text, emotion_tag')
      .eq('user_id', user_id)
      .not('emotion_tag', 'is', null)

    if (fetchError) {
      return Response.json({ error: fetchError.message }, { status: 500 })
    }

    if (!thoughts || thoughts.length < 2) {
      return Response.json({ success: true, threads: [] })
    }

    // Fetch all existing threads for dedup + limit check
    const { data: existingThreads } = await supabase
      .from('threads')
      .select('id, title')
      .eq('user_id', user_id)

    const allExisting = existingThreads || []
    const atLimit = allExisting.length >= 20

    // Ask Claude to cluster
    const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 2048,
        system: `${userContext ? userContext + '\n\n' : ''}You group journal entries into threads ONLY when there is a clear recurring pattern across multiple entries.



Rules:
- A thread requires MINIMUM 2 thoughts
- Only group thoughts that share a genuine underlying theme, not just similar words
- If a thought does not clearly connect to others, leave it ungrouped
- Thread titles should name the PATTERN not the topic
  Good: 'The Either-Or Trap'
  Bad: 'Career Confusion'
- Return thought_ids only for thoughts that genuinely belong together
- It is okay to return fewer threads or even no threads if the thoughts do not have clear connections yet

Return ONLY valid JSON, no markdown, no backticks:
{
  "threads": [
    {
      "title": "pattern name",
      "dominant_emotion": "most common emotion in this cluster",
      "thought_ids": ["id1", "id2"]
    }
  ],
  "ungrouped": ["id3", "id4"]
}`,
        messages: [
          {
            role: 'user',
            content: JSON.stringify(thoughts.map(({ id, raw_text, emotion_tag }) => ({ id, raw_text, emotion_tag }))),
          },
        ],
      }),
    })

    const anthropicData = await anthropicRes.json()
    const parsed = JSON.parse(anthropicData.content[0].text)
    const threads = parsed.threads || []
    const ungrouped = parsed.ungrouped || []

    // Clear thread_id for ungrouped thoughts
    if (ungrouped.length > 0) {
      const { error: ungroupError } = await supabase
        .from('thoughts')
        .update({ thread_id: null })
        .in('id', ungrouped)
        .eq('user_id', user_id)

      if (ungroupError) {
        console.log('Ungroup error:', ungroupError)
      }
    }

    const processedThreadIds = []
    const insightDebug = []

    for (const thread of threads) {
      if (!thread.thought_ids || thread.thought_ids.length < 2) continue

      const match = findMatchingThread(thread.title, allExisting)

      let threadId

      if (match) {
        const { data: updated, error: updateError } = await supabase
          .from('threads')
          .update({
            dominant_emotion: thread.dominant_emotion,
            updated_at: new Date().toISOString(),
          })
          .eq('id', match.id)
          .select('id')
          .single()

        if (updateError) {
          console.log('Thread update error:', updateError)
          continue
        }
        threadId = updated.id
      } else if (atLimit) {
        console.log('Thread limit reached, skipping:', thread.title)
        continue
      } else {
        const { data: inserted, error: insertError } = await supabase
          .from('threads')
          .insert({
            user_id,
            title: thread.title,
            dominant_emotion: thread.dominant_emotion,
          })
          .select('id')
          .single()

        if (insertError) {
          console.log('Thread insert error:', insertError)
          continue
        }
        threadId = inserted.id
        allExisting.push({ id: threadId, title: thread.title })
      }

      processedThreadIds.push(threadId)

      // Assign thoughts to this thread
      const { error: thoughtUpdateError } = await supabase
        .from('thoughts')
        .update({ thread_id: threadId })
        .in('id', thread.thought_ids)
        .eq('user_id', user_id)

      if (thoughtUpdateError) {
        console.log('Thought assignment error:', thoughtUpdateError)
      }

      // Generate structured insight from all thoughts in this thread
      const result = await generateThreadInsight(supabase, threadId)

      if (result?.error) {
        insightDebug.push({ threadId, status: 'error', error: result.error, raw: result.raw ?? null })
      } else if (result?.parsed) {
        const { parsed: insight, thoughtCount } = result
        const { error: insightError } = await supabase
          .from('threads')
          .update({
            title: insight.title ?? null,
            insight_headline: insight.insight_headline ?? null,
            evidence_quotes: insight.evidence_quotes ?? null,
            meaning: insight.meaning ?? null,
            life_reflection: insight.life_reflection ?? null,
            reflection_prompt: insight.reflection_prompt ?? null,
            summary: insight.meaning ?? null,
            thought_count: thoughtCount,
          })
          .eq('id', threadId)

        if (insightError) {
          insightDebug.push({ threadId, status: 'db_error', error: insightError.message })
        } else {
          insightDebug.push({ threadId, status: 'ok', headline: insight.insight_headline })
        }
      } else {
        insightDebug.push({ threadId, status: 'null_result' })
      }
    }

    // Delete threads with fewer than 2 thoughts
    const { data: threadCounts } = await supabase
      .from('thoughts')
      .select('thread_id')
      .eq('user_id', user_id)
      .not('thread_id', 'is', null)

    const countMap = {}
    for (const row of threadCounts || []) {
      countMap[row.thread_id] = (countMap[row.thread_id] || 0) + 1
    }

    const threadIdsToDelete = allExisting
      .map((t) => t.id)
      .filter((id) => !countMap[id] || countMap[id] < 2)

    if (threadIdsToDelete.length > 0) {
      await supabase
        .from('thoughts')
        .update({ thread_id: null })
        .in('thread_id', threadIdsToDelete)
        .eq('user_id', user_id)

      const { error: deleteError } = await supabase
        .from('threads')
        .delete()
        .in('id', threadIdsToDelete)
        .eq('user_id', user_id)

      if (deleteError) {
        console.log('Thread delete error:', deleteError)
      }
    }

    // Re-fetch final thread state so response reflects what's actually in the DB
    const { data: finalThreads } = await supabase
      .from('threads')
      .select('*')
      .eq('user_id', user_id)
      .order('updated_at', { ascending: false })

    return Response.json({ success: true, threads: finalThreads || [], debug: insightDebug })
  } catch (err) {
    console.log('Full clustering error:', err.message, err.stack)
    return Response.json({ error: err.message }, { status: 500 })
  }
}
