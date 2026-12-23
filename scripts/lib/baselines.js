export const DEFAULT_BASELINE_ID = 'productivity';

export const BUILTIN_BASELINES = Object.freeze([
  {
    id: DEFAULT_BASELINE_ID, name: '克制的生产力工具', dir: 'baseline', defaultMode: 'light',
    summary: '用中性灰和清晰的分组组织任务，方便团队持续处理工作。',
    bestFor: ['团队任务', '项目管理', '协作看板', '业务审批'],
    keywords: [
      '团队', '任务', '协作', '看板', '项目管理', '审批', '工单', '办公', '工作流', '后台管理',
      'team', 'task', 'tasks', 'kanban', 'project management', 'workflow', 'productivity'
    ]
  },
  {
    id: 'editorial', name: '温润编辑与知识阅读', dir: 'baselines/editorial', defaultMode: 'light',
    summary: '暖纸色、舒展的行距和安静的交互让读写保持连贯。',
    bestFor: ['笔记', '知识库', '读书摘录', '长文文档', '写作工作台'],
    keywords: [
      '笔记', '知识库', '阅读', '读书', '摘录', '书摘', '长文', '文档', '写作', '文章', '博客', '电子书',
      'notes', 'note', 'notebook', 'knowledge base', 'wiki', 'reading', 'reader', 'writing',
      'editorial', 'blog', 'docs', 'documentation', 'longform'
    ]
  },
  {
    id: 'consumer-calm', name: '轻盈个人与生活工具', dir: 'baselines/consumer-calm', defaultMode: 'light',
    summary: '以留白和柔和圆角突出个人汇总数字与近期提醒。',
    bestFor: ['订阅管理', '个人财务', '习惯打卡', '日程清单', '个人收藏'],
    keywords: [
      '订阅', '续费', '扣款', '账单', '财务', '记账', '预算', '消费', '习惯', '打卡', '日历', '日程',
      '清单', '提醒', '收藏', '生活工具', 'subscription', 'subscriptions', 'budget', 'finance',
      'expense', 'expenses', 'habit', 'habits', 'calendar', 'schedule', 'reminder', 'reminders', 'bookmarks'
    ]
  },
  {
    id: 'console-dense', name: '高密研发与数据控制台', dir: 'baselines/console-dense', defaultMode: 'dark',
    summary: '深色分层面板和紧凑列表方便并排查看日志、指标与环境状态。',
    bestFor: ['发布运维', '日志监控', 'API 与 SQL 工作台', 'CI/CD 流水线', '多列数据控制台'],
    keywords: [
      '运维', '发布', '部署', '日志', '监控', '告警', '控制台', '流水线', '研发', '多列数据', '数据库',
      'devops', 'deploy', 'deployment', 'logs', 'log', 'monitoring', 'console', 'api', 'sql', 'ci/cd',
      'pipeline', 'observability', 'terminal'
    ]
  }
].map(item => Object.freeze({
  ...item, bestFor: Object.freeze(item.bestFor), keywords: Object.freeze(item.keywords)
})));

export function findBuiltinBaseline(id) {
  const key = typeof id === 'string' ? id.trim().toLowerCase() : '';
  return BUILTIN_BASELINES.find(item => item.id === key) ?? null;
}

export function recommendBaseline(query = '') {
  const text = query.toLowerCase();
  // 英文按词匹配，避免把 rapid 里的 api 算作命中。重复提及同一词只计一次。
  const candidates = BUILTIN_BASELINES.map(({ id, name, keywords }) => {
    const matchedKeywords = keywords.filter(word => /^[a-z]/.test(word)
      ? new RegExp(`\\b${word}\\b`).test(text)
      : text.includes(word));
    // 团队、任务等通用词的权重低于具体场景，如“团队知识库”。
    const score = matchedKeywords.reduce((sum, word) =>
      sum + (['团队', '任务', '协作', 'team', 'task', 'tasks'].includes(word) ? 1 : 2), 0);
    return { id, name, score, matchedKeywords };
  }).sort((a, b) => b.score - a.score);

  // 稳定排序使同分时按注册顺序选择，全部为零时首项为默认基准。
  const { id, name, matchedKeywords } = candidates[0];
  const { dir, defaultMode, summary } = findBuiltinBaseline(id);
  const reason = matchedKeywords.length
    ? `场景包含「${matchedKeywords.join('、')}」，推荐「${name}」。`
    : `未匹配到场景关键词，沿用默认基准「${name}」。`;
  return { id, name, dir, defaultMode, summary, reason, matchedKeywords, candidates };
}
