const ChatComponent = {
  render(state, chapter, chapterIndex) {
    const messages = state.chapterSessions[chapter.id]?.messagesByState[state.currentState] || [];
    const action = actionConfig(state, chapterIndex);

    return `
      ${ProgressComponent.render({
        chapter,
        chapterIndex,
        totalChapters: state.syllabus.length,
      })}
      <main class="page chat-page">
        <section class="chat-head">
          <p class="eyebrow">${stateLabel(state.currentState)}</p>
          <h1>${escapeHtml(chapter.title)}</h1>
          <p>${escapeHtml(chapter.goal)}</p>
        </section>
        <section id="chatMessages" class="chat-messages">
          ${messages.map(renderMessage).join("")}
          ${state.isLoading ? `<div class="message ai"><div class="bubble muted">思考中...</div></div>` : ""}
        </section>
        ${state.error ? `<div class="notice error">${escapeHtml(state.error)}</div>` : ""}
      </main>
      <footer class="bottom-bar">
        <form id="chatForm" class="chat-form">
          <textarea id="chatInput" placeholder="${inputPlaceholder(state.currentState)}" rows="2" ${inputDisabled(state) ? "disabled" : ""}></textarea>
          <button type="submit" ${inputDisabled(state) ? "disabled" : ""}>发送</button>
        </form>
        <button id="stateActionButton" class="primary-action" ${action.disabled ? "disabled" : ""}>${action.label}</button>
      </footer>
    `;
  },

  bind({ onSend, onAction }) {
    document.getElementById("chatForm")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const input = document.getElementById("chatInput");
      const text = input.value.trim();
      if (!text) return;
      input.value = "";
      onSend(text);
    });

    document.getElementById("stateActionButton")?.addEventListener("click", onAction);
    scrollChatToBottom();
  },
};

function renderMessage(message) {
  const roleClass = message.role === "user" ? "user" : "ai";
  const content = message.role === "user" ? escapeHtml(message.content) : markdownToHtml(message.content);
  return `<div class="message ${roleClass}"><div class="bubble">${content}</div></div>`;
}

function stateLabel(state) {
  return {
    [LEARN_STATES.TEACHING]: "对话讲解",
    [LEARN_STATES.RESOURCE]: "资源推荐",
    [LEARN_STATES.QUIZ_OBJ]: "第一轮测验",
    [LEARN_STATES.QUIZ_OPEN]: "第二轮问答",
  }[state];
}

function inputPlaceholder(state) {
  return {
    [LEARN_STATES.TEACHING]: "写下你的理解、疑问或例子...",
    [LEARN_STATES.RESOURCE]: "资源阶段无需回复，点击底部按钮继续",
    [LEARN_STATES.QUIZ_OBJ]: "提交你的答案，例如：1.A 2.AC 3.对",
    [LEARN_STATES.QUIZ_OPEN]: "用自己的话回答开放题...",
  }[state];
}

function inputDisabled(state) {
  return state.isLoading || state.currentState === LEARN_STATES.RESOURCE || state.awaitingActionOnly;
}

function actionConfig(state, chapterIndex) {
  if (state.currentState === LEARN_STATES.TEACHING) {
    return { label: "开始推荐资源", disabled: state.isLoading };
  }
  if (state.currentState === LEARN_STATES.RESOURCE) {
    return { label: "我学完了，开始测验", disabled: state.isLoading };
  }
  if (state.currentState === LEARN_STATES.QUIZ_OBJ) {
    return { label: "进入第二轮", disabled: state.isLoading || !state.awaitingActionOnly };
  }
  const isLast = chapterIndex >= state.syllabus.length - 1;
  return { label: isLast ? "完成学习" : "下一章", disabled: state.isLoading || !state.awaitingActionOnly };
}

function markdownToHtml(text) {
  if (window.marked) return marked.parse(text || "");
  const escaped = escapeHtml(text || "");
  return escaped
    .replace(/```([\s\S]*?)```/g, "<pre><code>$1</code></pre>")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .split(/\n{2,}/)
    .map((block) => {
      if (/^- /.test(block)) {
        const items = block
          .split("\n")
          .map((line) => line.replace(/^- /, ""))
          .map((item) => `<li>${item}</li>`)
          .join("");
        return `<ul>${items}</ul>`;
      }
      return `<p>${block.replace(/\n/g, "<br />")}</p>`;
    })
    .join("");
}

function scrollChatToBottom() {
  const target = document.getElementById("chatMessages");
  if (target) target.scrollTop = target.scrollHeight;
}
