const ProgressComponent = {
  render({ chapter, chapterIndex, totalChapters }) {
    if (!chapter) return "";
    const percent = Math.round(((chapterIndex + 1) / totalChapters) * 100);
    return `
      <header class="top-progress">
        <div class="progress-meta">
          <span>${escapeHtml(chapter.title)} · 第 ${chapterIndex + 1} 章 / 共 ${totalChapters} 章</span>
          <span>${percent}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${percent}%"></div>
        </div>
      </header>
    `;
  },
};
