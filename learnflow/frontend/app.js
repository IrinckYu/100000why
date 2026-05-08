const app = document.getElementById("app");

const LEARN_STATES = {
  TEACHING: "TEACHING",
  RESOURCE: "RESOURCE",
  QUIZ_OBJ: "QUIZ_OBJ",
  QUIZ_OPEN: "QUIZ_OPEN",
};

const Api = (() => {
  async function postJson(url, body) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.detail || `请求失败：${response.status}`);
    }

    return response.json();
  }

  async function generateSyllabus(topic) {
    const data = await postJson("/api/syllabus", { topic });
    return data.chapters;
  }

  async function generateOnce({ topic, chapter, state, messages, feedback = false }) {
    const data = await postJson("/api/generate", {
      topic,
      chapter,
      state,
      messages,
      feedback,
    });
    return data.text;
  }

  async function streamChat(payload, onChunk, onDone) {
    const text = await generateOnce(payload);
    let fullText = "";

    for (const char of text) {
      fullText += char;
      onChunk(char, fullText);
      await new Promise((resolve) => setTimeout(resolve, 12));
    }

    onDone?.(fullText);
    return fullText;
  }

  return { generateSyllabus, generateOnce, streamChat };
})();

const state = {
  route: "/home",
  topic: "",
  syllabus: [],
  currentChapterId: null,
  currentState: LEARN_STATES.TEACHING,
  chapterSessions: {},
  isLoading: false,
  awaitingActionOnly: false,
  error: "",
};

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttr(value = "") {
  return escapeHtml(value);
}

function navigate(route) {
  state.route = route;
  location.hash = route;
  render();
}

function getChapter() {
  return state.syllabus.find((chapter) => chapter.id === state.currentChapterId);
}

function getChapterIndex() {
  return state.syllabus.findIndex((chapter) => chapter.id === state.currentChapterId);
}

function ensureSession(chapterId) {
  if (!state.chapterSessions[chapterId]) {
    state.chapterSessions[chapterId] = {
      messagesByState: {
        [LEARN_STATES.TEACHING]: [],
        [LEARN_STATES.RESOURCE]: [],
        [LEARN_STATES.QUIZ_OBJ]: [],
        [LEARN_STATES.QUIZ_OPEN]: [],
      },
    };
  }
  return state.chapterSessions[chapterId];
}

function currentMessages() {
  const session = ensureSession(state.currentChapterId);
  return session.messagesByState[state.currentState];
}

function setError(error) {
  state.error = error ? error.message || String(error) : "";
}

function render() {
  if (state.route === "/home") {
    app.innerHTML = HomeComponent.render(state);
    HomeComponent.bind({ onSubmit: createSyllabus });
    return;
  }

  if (state.route === "/syllabus") {
    app.innerHTML = SyllabusComponent.render(state);
    SyllabusComponent.bind({ onStartChapter: startChapter });
    return;
  }

  if (state.route.startsWith("/learn/")) {
    const chapter = getChapter();
    if (!chapter) {
      navigate("/syllabus");
      return;
    }
    app.innerHTML = ChatComponent.render(state, chapter, getChapterIndex());
    ChatComponent.bind({ onSend: sendMessage, onAction: nextState });
    return;
  }

  navigate("/home");
}

async function createSyllabus(topic) {
  state.topic = topic;
  state.error = "";
  state.isLoading = true;
  render();

  try {
    state.syllabus = await Api.generateSyllabus(topic);
    state.chapterSessions = {};
    state.currentChapterId = null;
    navigate("/syllabus");
  } catch (error) {
    setError(error);
    state.route = "/home";
    render();
  } finally {
    state.isLoading = false;
    render();
  }
}

async function startChapter(chapterId) {
  state.currentChapterId = chapterId;
  state.currentState = LEARN_STATES.TEACHING;
  state.awaitingActionOnly = false;
  state.error = "";
  ensureSession(chapterId);
  navigate(`/learn/${chapterId}`);

  if (currentMessages().length === 0) {
    await runTeaching("");
  }
}

function apiPayload(messages, feedback = false) {
  return {
    topic: state.topic,
    chapter: getChapter(),
    state: state.currentState,
    messages,
    feedback,
  };
}

async function runTeaching(userText) {
  const messages = currentMessages();
  if (userText) messages.push({ role: "user", content: userText });

  const apiMessages = messages.length
    ? messages.slice()
    : [{ role: "user", content: "请开始讲解本章。" }];

  await streamAssistant(messages, apiMessages);
}

async function streamAssistant(messages, apiMessages = messages.slice()) {
  state.error = "";
  state.isLoading = true;
  const assistantMessage = { role: "assistant", content: "" };
  messages.push(assistantMessage);
  render();

  try {
    await Api.streamChat(
      apiPayload(apiMessages),
      (_chunk, fullText) => {
        assistantMessage.content = fullText;
        render();
      },
      (fullText) => {
        assistantMessage.content = fullText;
      }
    );
  } catch (error) {
    messages.pop();
    setError(error);
  } finally {
    state.isLoading = false;
    render();
  }
}

async function generateAssistantOnce(messages, apiMessages = messages, feedback = false) {
  state.error = "";
  state.isLoading = true;
  render();

  try {
    const text = await Api.generateOnce(apiPayload(apiMessages, feedback));
    messages.push({ role: "assistant", content: text });
  } catch (error) {
    setError(error);
  } finally {
    state.isLoading = false;
    render();
  }
}

async function sendMessage(text) {
  const messages = currentMessages();

  if (state.currentState === LEARN_STATES.TEACHING) {
    await runTeaching(text);
    return;
  }

  if (state.currentState === LEARN_STATES.QUIZ_OBJ) {
    messages.push({ role: "user", content: text });
    await generateAssistantOnce(messages, messages, true);
    state.awaitingActionOnly = true;
    render();
    return;
  }

  if (state.currentState === LEARN_STATES.QUIZ_OPEN) {
    messages.push({ role: "user", content: text });
    await streamAssistant(messages);
    state.awaitingActionOnly = true;
    render();
  }
}

async function nextState() {
  if (state.isLoading) return;
  const chapter = getChapter();

  if (state.currentState === LEARN_STATES.TEACHING) {
    state.currentState = LEARN_STATES.RESOURCE;
    state.awaitingActionOnly = false;
    ensureSession(chapter.id);
    navigate(`/learn/${chapter.id}`);
    await generateAssistantOnce(
      currentMessages(),
      [{ role: "user", content: "请推荐本章学习资源。" }]
    );
    return;
  }

  if (state.currentState === LEARN_STATES.RESOURCE) {
    state.currentState = LEARN_STATES.QUIZ_OBJ;
    state.awaitingActionOnly = false;
    navigate(`/learn/${chapter.id}`);
    const quizMessages = currentMessages();
    if (quizMessages.length === 0) {
      await generateAssistantOnce(
        quizMessages,
        [{ role: "user", content: "请生成本章客观题。" }]
      );
    }
    return;
  }

  if (state.currentState === LEARN_STATES.QUIZ_OBJ) {
    state.currentState = LEARN_STATES.QUIZ_OPEN;
    state.awaitingActionOnly = false;
    navigate(`/learn/${chapter.id}`);
    const openMessages = currentMessages();
    if (openMessages.length === 0) {
      await streamAssistant(
        openMessages,
        [{ role: "user", content: "请给出本章开放问答题。" }]
      );
    }
    return;
  }

  const nextIndex = getChapterIndex() + 1;
  if (nextIndex >= state.syllabus.length) {
    renderComplete();
    return;
  }
  await startChapter(state.syllabus[nextIndex].id);
}

function renderComplete() {
  state.route = "/complete";
  location.hash = "/complete";
  app.innerHTML = `
    <main class="page home-page">
      <section class="home-panel">
        <p class="eyebrow">完成</p>
        <h1>你已经走完「${escapeHtml(state.topic)}」的入门闭环。</h1>
        <p class="complete-copy">目录、讲解、资源和两轮测验都完成了。现在可以回到目录复习，也可以重新开始一个新主题。</p>
        <div class="button-row">
          <button id="backToSyllabus">回到目录</button>
          <button id="restart">学习新主题</button>
        </div>
      </section>
    </main>
  `;
  document.getElementById("backToSyllabus").addEventListener("click", () => navigate("/syllabus"));
  document.getElementById("restart").addEventListener("click", () => {
    state.route = "/home";
    state.topic = "";
    state.syllabus = [];
    state.currentChapterId = null;
    state.currentState = LEARN_STATES.TEACHING;
    state.chapterSessions = {};
    navigate("/home");
  });
}

function restoreRoute() {
  const hashRoute = location.hash.replace(/^#/, "");
  if (!hashRoute) {
    navigate("/home");
    return;
  }
  state.route = hashRoute;
  const match = hashRoute.match(/^\/learn\/(.+)$/);
  if (match) state.currentChapterId = match[1];
  render();
}

window.addEventListener("hashchange", restoreRoute);
restoreRoute();
