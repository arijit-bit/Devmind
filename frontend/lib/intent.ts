export function detectIntent(userMessage: string, selectedChip: string | null) {
  const lowerMsg = userMessage.trim().toLowerCase();

  // 1. Smart Image Detection
  const imageAction = "(?:create|generate|make|draw|design|paint|show me|give me|i want|i need)";
  const imageType = "(?:image|picture|poster|logo|art|photo|photograph|illustration|avatar|drawing|mockup)";
  const imageRegex1 = new RegExp(`^(?:please\\s+)?(?:can you\\s+)?(?:could you\\s+)?${imageAction}\\s+(?:a\\s+|an\\s+|some\\s+|the\\s+|a beautiful\\s+|a realistic\\s+)?${imageType}\\b`, "i");
  const imageRegex2 = new RegExp(`^${imageType}\\s+(?:of|for)\\b`, "i");

  const isAutoImage = imageRegex1.test(lowerMsg) || imageRegex2.test(lowerMsg);

  // 2. Smart Web Search Detection
  const searchAction = "(?:search|search the web|search internet|search the internet|look up|google|find information|find out)";
  const searchRegex1 = new RegExp(`^(?:please\\s+)?(?:can you\\s+)?(?:could you\\s+)?${searchAction}\\b`, "i");
  const searchRegex2 = /^(?:what is|what's|what are)\s+(?:the latest|the current|today's|news on)\b/i;

  const isAutoSearch = searchRegex1.test(lowerMsg) || searchRegex2.test(lowerMsg);

  return {
    isImageRequest: selectedChip === "Create Image" || isAutoImage,
    isWebSearchRequest: selectedChip === "Web Search" || (isAutoSearch && !isAutoImage),
  };
}
