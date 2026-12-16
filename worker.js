
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        if (!env.OPENAI_API_KEY) {
          return Response.json(
            { error: "OpenAI API key is not configured." },
            { status: 500 }
          );
        }

        const body = await request.json();
        const messages = Array.isArray(body.messages)
          ? body.messages
          : [];

        const safeMessages = messages
          .filter(m =>
            ["user", "assistant"].includes(m.role) &&
            typeof m.content === "string"
          )
          .slice(-12)
          .map(m => ({
            role: m.role,
            content: m.content.slice(0, 8000)
          }));

        if (!safeMessages.length) {
          return Response.json(
            { error: "Please enter a message." },
            { status: 400 }
          );
        }

        const response = await fetch(
          "https://api.openai.com/v1/responses",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${env.OPENAI_API_KEY}`
            },
            body: JSON.stringify({
              model: "gpt-4.1-mini",
              instructions:
                "You are ORION AI, a helpful multilingual assistant. " +
                "Help with education, medicine, translations and daily tasks. " +
                "Answer in the user's language. Explain medical topics accurately. " +
                "Never pretend to replace a qualified doctor.",
              input: safeMessages,
              max_output_tokens: 1200
            })
          }
        );

        const data = await response.json();

        if (!response.ok) {
          return Response.json(
            { error: "OpenAI request failed. Check API billing and key." },
            { status: 502 }
          );
        }

        const reply = data.output
          ?.flatMap(item => item.content || [])
          .filter(item => item.type === "output_text")
          .map(item => item.text)
          .join("\n");

        return Response.json({
          reply: reply || "No response received."
        });

      } catch (error) {
        return Response.json(
          { error: "Server error. Please try again." },
          { status: 500 }
        );
      }
    }

    if (url.pathname.startsWith("/api/")) {
      return Response.json(
        { error: "Not found" },
        { status: 404 }
      );
    }

    return env.ASSETS.fetch(request);
  }
};
