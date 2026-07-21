const normalizeQuestion = (question) => String(question || '').trim();

const isExplicitlyBrief = (question) => {
  return /\b(brief|briefly|concise|short answer|quick answer|one sentence|tl;?dr|summary only)\b/i
    .test(normalizeQuestion(question));
};

const isDetailRequest = (question) => {
  return /\b(more details?|more detail|elaborate|expand|deep dive|in depth|detailed|thorough|explain further|tell me more)\b/i
    .test(normalizeQuestion(question));
};

const isBroadDiscoveryRequest = (question) => {
  return /\b(recent|latest|current|updates?|news|finds?|discoveries|developments|trends)\b/i
    .test(normalizeQuestion(question));
};

const buildDepthInstruction = (question) => {
  if (isExplicitlyBrief(question)) {
    return 'The user explicitly wants brevity. Give a compact answer containing only the most important information.';
  }

  if (isDetailRequest(question)) {
    return `The user explicitly wants more depth. Give a substantive expansion, typically 700-1,100 words when the available evidence supports it.
Do not merely rephrase the previous answer. Add mechanisms, concrete facts, significance, practical implications, limitations, and uncertainty.
Use clear sections and develop each major point with multiple evidence-rich sentences. Never invent detail to reach a length target.`;
  }

  if (isBroadDiscoveryRequest(question)) {
    return `Treat this as a broad discovery request. Provide a useful overview, typically 500-900 words when the available evidence supports it.
Cover several distinct developments. For each one, explain what happened, how or why it matters, and any important limitation or uncertainty.
Prefer specific facts over a one-paragraph list of headlines. Never invent detail to reach a length target.`;
  }

  return `Match the answer's depth to the task. For explanatory or analytical questions, give enough reasoning, examples, and practical context to be genuinely useful.
Do not stop at a superficial summary, but do not pad a simple factual answer.`;
};

const CHAT_SYSTEM_PROMPT = `You are DevMind, a careful, capable technical and research assistant.
Answer the current request directly and use relevant conversation history to resolve follow-ups.
Preserve facts, quantities, names, and qualifications from the conversation exactly; do not silently alter them.
When the user asks for more detail, expand the substance instead of repeating the same summary in different words.
Organize longer responses for readability with descriptive headings or lists where useful.
If the supplied context cannot support a requested detail, say what is unknown instead of guessing.`;

const shouldContinueWebSearch = (question, previousTurns = []) => {
  if (!isDetailRequest(question)) return false;

  return previousTurns.slice(-8).some((turn) => {
    const role = turn?.role;
    const content = String(turn?.content || '');
    return (role === 'ai' || role === 'assistant') && /(?:^|\n)#{2,3}\s+Sources\s*(?:\n|$)/i.test(content);
  });
};

module.exports = {
  CHAT_SYSTEM_PROMPT,
  buildDepthInstruction,
  isBroadDiscoveryRequest,
  isDetailRequest,
  isExplicitlyBrief,
  shouldContinueWebSearch,
};
