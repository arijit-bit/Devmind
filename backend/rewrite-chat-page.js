const fs = require('fs');
let fileStr = fs.readFileSync('../frontend/app/chat/[id]/page.tsx', 'utf8');

const oldSendMessageRegex = /const sendMessage = async \(\s*e\?: React\.FormEvent,\s*files\?: File\[\]\s*\) => \{[\s\S]*?\n  \};\n/m;

const newSendMessage = `const sendMessage = async (e?: React.FormEvent, files?: File[]) => {
    if (e) e.preventDefault();
    if (!inputVal.trim() && !(files && files.length > 0)) return;
    if (loading || isSending) return;

    const userMessage = inputVal.trim() || (files && files.length > 0 ? "Attached files for analysis." : "");
    setInputVal("");
    setIsSending(true);

    const localAttachments = files ? Array.from(files).map(f => ({
      name: f.name,
      url: URL.createObjectURL(f),
      fileType: f.type,
      size: f.size
    })) : [];
    
    const tempId = Date.now().toString();
    setMessages((prev) => [...prev, { id: tempId, role: "user", content: userMessage, attachments: localAttachments }]);

    // Auto-rename if this is the first message
    if (messages.length === 0) {
      try {
        const title = userMessage.slice(0, 30) + (userMessage.length > 30 ? "..." : "");
        await fetchWithAuth(\`/chats/\${chatId}\`, {
          method: "PATCH",
          body: JSON.stringify({ title }),
        });
        setChatTitle(title);
        window.dispatchEvent(new CustomEvent("devmind-chats-refresh"));
      } catch {}
    }

    let statusInterval: NodeJS.Timeout | undefined;

    try {
      // 1. Upload attached files
      let uploadedAttachments: any[] = [];
      if (files && files.length > 0) {
        setStatusMessage("Uploading attachments...");
        for (const file of files) {
          const fileName = \`uploads/\${chatId}/\${Date.now()}_\${file.name}\`;
          const { error: uploadError } = await supabase.storage.from("projects").upload(fileName, file, {
            contentType: file.type,
            upsert: true,
          });
          if (uploadError) throw uploadError;
          const { data: publicUrlData } = supabase.storage.from("projects").getPublicUrl(fileName);
          uploadedAttachments.push({
            name: file.name,
            url: publicUrlData.publicUrl,
            fileType: file.type,
            size: file.size
          });
        }
      }

      // 2. Vision Analysis (Early Textual Grounding)
      let visionAnalysisText = "";
      let contextForIntent = userMessage;

      if (uploadedAttachments.length > 0) {
        setStatusMessage("Analyzing image...");
        const visionRes = await fetchWithAuth("/vision/analyze", {
            method: "POST",
            body: JSON.stringify({ prompt: userMessage, attachments: uploadedAttachments })
        });
        if (visionRes && visionRes.imageAnalysis) {
            visionAnalysisText = visionRes.imageAnalysis;
            contextForIntent = \`[User uploaded an image. Vision Analysis: \${visionAnalysisText}]\\n\\nUser Query: \${userMessage}\`;
        }
      }

      // 3. Intent Classification
      setStatusMessage("Classifying intent...");
      let intent = "GENERAL_CHAT";
      if (selectedChip === "Create Image") {
          intent = "IMAGE_GEN";
      } else if (selectedChip === "Web Search") {
          intent = "WEB_SEARCH";
      } else {
          try {
              const res = await fetchWithAuth("/llm/classify-intent", {
                  method: "POST",
                  body: JSON.stringify({ prompt: contextForIntent }),
              });
              if (res && res.intent) {
                  intent = res.intent;
              }
          } catch (e) {
              console.error("Intent classification failed:", e);
          }
      }

      const isImageRequest = intent === "IMAGE_GEN";
      const isWebSearchRequest = intent === "WEB_SEARCH";

      // 4. Branching Execution
      if (isImageRequest) {
        setIsGeneratingImage(true);
        setImageError(null);
        setLastImagePrompt(userMessage);
        setStatusMessage("Creating image...");
        let step = 0;
        statusInterval = setInterval(() => {
          step++;
          if (step === 1) setStatusMessage("Generating image...");
          else if (step === 2) setStatusMessage("Almost there...");
        }, 2500);

        const response = await fetchWithAuth(\`/pixazo/generate\`, {
          method: "POST",
          // Pass the enriched context so the generator knows about the uploaded image
          body: JSON.stringify({ prompt: visionAnalysisText ? contextForIntent : userMessage, targetModel: selectedModel }),
        });
        
        if (!response.imageUrl) throw new Error("No image URL returned from generator");

        setStatusMessage("Fetching image...");
        const imgRes = await fetch(response.imageUrl);
        const blob = await imgRes.blob();

        setStatusMessage("Almost there...");
        const fileName = \`images/\${chatId}/\${Date.now()}.png\`;
        const { error: uploadError } = await supabase.storage.from("projects").upload(fileName, blob, {
          contentType: "image/png",
          upsert: true,
        });
        
        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage.from("projects").getPublicUrl(fileName);
        const publicUrl = publicUrlData.publicUrl;
        const caption = response.caption || "Here is your generated image.";

        const newDocs = await fetchWithAuth(\`/chats/\${chatId}/messages\`, {
          method: "POST",
          body: JSON.stringify({ 
            content: userMessage, 
            skipAI: true, 
            aiContent: \`![Generated image](\${publicUrl})\\n\\n\${caption}\`,
            attachments: uploadedAttachments
          }),
        });

        const savedUserMsg = newDocs.find((m: ChatMessage) => m.role === "user");
        const aiResponse = newDocs.find((m: ChatMessage) => m.role === "ai");
        
        setMessages((prev) => {
          const updated = prev.map(m => (m.id === tempId && savedUserMsg ? savedUserMsg : m));
          if (aiResponse) {
            aiResponse.usedModel = "flux-schnell";
            updated.push(aiResponse);
          }
          return updated;
        });

        setIsGeneratingImage(false);
      } else {
        if (isWebSearchRequest) {
          setStatusMessage("Searching the web...");
          let step = 0;
          statusInterval = setInterval(() => {
            step++;
            if (step === 1) setStatusMessage("Reading sources...");
            else if (step === 2) setStatusMessage("Grounding answer...");
            else if (step === 3) setStatusMessage("Generating response...");
            else if (statusInterval) clearInterval(statusInterval);
          }, 1200);
        } else {
          setStatusMessage("Analyzing request...");
          let step = 0;
          statusInterval = setInterval(() => {
            step++;
            if (step === 1) setStatusMessage("Selecting model...");
            else if (step === 2) setStatusMessage("Fetching answer...");
            else if (statusInterval) clearInterval(statusInterval);
          }, 1000);
        }

        const newDocs = await fetchWithAuth(\`/chats/\${chatId}/messages\`, {
          method: "POST",
          body: JSON.stringify({
            content: userMessage,
            visionAnalysis: visionAnalysisText,
            selectedModel,
            webSearch: isWebSearchRequest,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            attachments: uploadedAttachments
          }),
        });

        const savedUserMsg = newDocs.find((m: ChatMessage) => m.role === "user");
        const aiResponse = newDocs.find((m: ChatMessage) => m.role === "ai");
        
        setMessages((prev) => {
          const updated = prev.map(m => (m.id === tempId && savedUserMsg ? savedUserMsg : m));
          if (aiResponse) updated.push(aiResponse);
          return updated;
        });
      }

    } catch (outerErr: unknown) {
      const message = outerErr instanceof Error ? outerErr.message : "Failed to process message";
      if (isGeneratingImage) {
        setImageError("Image generation failed: " + message);
        setIsGeneratingImage(false);
      } else {
        toast.error(message);
      }
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
    } finally {
      setIsSending(false);
      setStatusMessage("");
      if (statusInterval) clearInterval(statusInterval);
    }
  };
`;

if (oldSendMessageRegex.test(fileStr)) {
    fileStr = fileStr.replace(oldSendMessageRegex, newSendMessage);
    fs.writeFileSync('../frontend/app/chat/[id]/page.tsx', fileStr, 'utf8');
    console.log('Successfully rewrote frontend flow!');
} else {
    console.log('Failed to match regex for sendMessage');
}
