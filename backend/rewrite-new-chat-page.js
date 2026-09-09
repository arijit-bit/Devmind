const fs = require('fs');
let fileStr = fs.readFileSync('../frontend/app/chat/page.tsx', 'utf8');

const oldSendMessageRegex = /const handleSend = async \(\s*e\?: React\.FormEvent,\s*files\?: File\[\]\s*\) => \{[\s\S]*?\n  \};\n/m;

const newSendMessage = `const handleSend = async (e?: React.FormEvent, files?: File[]) => {
    if (e) e.preventDefault();
    if (!inputVal.trim() && !(files && files.length > 0)) return;
    if (loading || isSending) return;

    const userMessage = inputVal.trim() || (files && files.length > 0 ? "Attached files for analysis." : "");
    setInputVal("");
    setPendingMessage(userMessage);
    setLoading(true);

    let statusInterval: NodeJS.Timeout | undefined;

    try {
      // 1. Create Chat First so we have an ID for uploads
      setStatusMessage("Creating chat session...");
      const chat = await fetchWithAuth("/chats", {
        method: "POST",
        body: JSON.stringify({
          title: userMessage.substring(0, 40) + "...",
          chat_type: "chatbot",
        }),
      });

      // 2. Upload attached files
      let uploadedAttachments: any[] = [];
      if (files && files.length > 0) {
        setStatusMessage("Uploading attachments...");
        for (const file of files) {
          const fileName = \`uploads/\${chat.id}/\${Date.now()}_\${file.name}\`;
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

      // 3. Vision Analysis
      let visionAnalysisText = "";
      let contextForIntent = userMessage;

      if (uploadedAttachments.length > 0) {
        setStatusMessage("Analyzing attachment...");
        const visionRes = await fetchWithAuth("/vision/analyze", {
            method: "POST",
            body: JSON.stringify({ prompt: userMessage, attachments: uploadedAttachments })
        });
        if (visionRes && visionRes.imageAnalysis) {
            visionAnalysisText = visionRes.imageAnalysis;
            contextForIntent = \`[User uploaded a file. Analysis: \${visionAnalysisText}]\\n\\nUser Query: \${userMessage}\`;
        }
      }

      // 4. Intent Classification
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

      // 5. Execution
      if (isImageRequest) {
        setPendingIsImage(true);
        setStatusMessage("Creating image...");
        let step = 0;
        statusInterval = setInterval(() => {
          step++;
          if (step === 1) setStatusMessage("Generating image...");
          else if (step === 2) setStatusMessage("Almost there...");
        }, 2500);

        const response = await fetchWithAuth(\`/pixazo/generate\`, {
          method: "POST",
          body: JSON.stringify({ prompt: visionAnalysisText ? contextForIntent : userMessage, targetModel: selectedModel }),
        });
        
        if (!response.imageUrl) throw new Error("No image URL returned from generator");

        setStatusMessage("Fetching image...");
        const imgRes = await fetch(response.imageUrl);
        const blob = await imgRes.blob();

        setStatusMessage("Almost there...");
        const fileName = \`images/\${chat.id}/\${Date.now()}.png\`;
        const { error: uploadError } = await supabase.storage.from("projects").upload(fileName, blob, {
          contentType: "image/png",
          upsert: true,
        });
        
        if (uploadError) throw uploadError;
        
        const { data: publicUrlData } = supabase.storage.from("projects").getPublicUrl(fileName);
        const caption = response.caption || "Here is your generated image.";
        
        await fetchWithAuth(\`/chats/\${chat.id}/messages\`, {
          method: "POST",
          body: JSON.stringify({ 
            content: userMessage, 
            skipAI: true, 
            aiContent: \`![Generated image](\${publicUrlData.publicUrl})\\n\\n\${caption}\`,
            attachments: uploadedAttachments
          }),
        });
      } else {
        if (isWebSearchRequest) {
          setStatusMessage("Searching the web...");
        } else {
          setStatusMessage("Analyzing request...");
        }

        await fetchWithAuth(\`/chats/\${chat.id}/messages\`, {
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
      }

      if (isBuilderMode) {
        addProjectChatId(chat.id);
        setCurrentProjectId(chat.id);
      }

      router.push(\`/chat/\${chat.id}\`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create chat";
      toast.error(message);
      setLoading(false);
      setStatusMessage("");
      setPendingMessage("");
      setPendingIsImage(false);
    } finally {
      clearInterval(statusInterval);
    }
  };
`;

if (oldSendMessageRegex.test(fileStr)) {
    fileStr = fileStr.replace(oldSendMessageRegex, newSendMessage);
    fs.writeFileSync('../frontend/app/chat/page.tsx', fileStr, 'utf8');
    console.log('Successfully rewrote new chat page flow!');
} else {
    console.log('Failed to match regex for handleSend');
}
