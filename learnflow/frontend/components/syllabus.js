const SyllabusComponent = {
  render(state) {
    return `
      <main class="page">
        <section class="syllabus-header">
          <p class="eyebrow">课程目录</p>
          <h1>${escapeHtml(state.topic)}</h1>
        </section>
        <section class="chapter-list">
          ${state.syllabus
            .map(
              (chapter, index) => `
                <article class="chapter-card">
                  <div class="chapter-number">${index + 1}</div>
                  <div>
                    <h2>${escapeHtml(chapter.title)}</h2>
                    <p>${escapeHtml(chapter.goal)}</p>
                    <div class="keyword-row">
                      ${chapter.keywords.map((keyword) => `<span>${escapeHtml(keyword)}</span>`).join("")}
                    </div>
                  </div>
                  <button data-learn-id="${escapeAttr(chapter.id)}">开始</button>
                </article>
              `
            )
            .join("")}
        </section>
      </main>
    `;
  },

  bind({ onStartChapter }) {
    document.querySelectorAll("[data-learn-id]").forEach((button) => {
      button.addEventListener("click", () => onStartChapter(button.dataset.learnId));
    });
  },
};
