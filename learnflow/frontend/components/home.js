const HomeComponent = {
  render(state) {
    return `
      <main class="page home-page">
        <section class="home-panel">
          <p class="eyebrow">100000why</p>
          <h1>把一个学习念头，变成一条可走完的入门路径。</h1>
          <form id="topicForm" class="topic-form">
            <label for="topicInput">你想学什么？</label>
            <div class="input-row">
              <input id="topicInput" type="text" placeholder="例如：我想学数据分析" value="${escapeAttr(state.topic)}" autocomplete="off" />
              <button type="submit" ${state.isLoading ? "disabled" : ""}>生成目录</button>
            </div>
          </form>
          ${state.error ? `<div class="notice error">${escapeHtml(state.error)}</div>` : ""}
          ${state.isLoading ? `<div class="notice">正在生成课程目录...</div>` : ""}
        </section>
      </main>
    `;
  },

  bind({ onSubmit }) {
    document.getElementById("topicForm")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const topic = document.getElementById("topicInput").value.trim();
      if (topic) onSubmit(topic);
    });
  },
};
