# 现成组件库接入模板

适用于任意现成组件库。只使用用户已选定或项目已装的库，不主动推荐更换。

原则：优先用库的官方主题机制，不用 `!important` 覆盖内部类名；只给与试用页差别明显的部件做薄封装。

## 1. 找到官方主题入口

先看项目里的库版本，再查该版本的主题文档。常见三类：

| 主题机制 | 例子 | 接入方式 |
|---|---|---|
| JS 主题对象 | Ant Design `ConfigProvider`、MUI `createTheme`、Naive UI `themeOverrides` | 以 `--format json` 的输出为数据源，写浅色、深色两套主题对象 |
| CSS 变量 | Element Plus `--el-*`、Arco Design `--color-*`、TDesign `--td-*` | 先生成带项目前缀的 `theme.css`，再写映射表，把库变量指向 `--<前缀>-*` |
| 源码内嵌 + Tailwind | shadcn/ui | 用 `--format tailwind` 接入主题变量，组件放进 `src/components/ui/` |

在已有项目（`adopt-existing`）中只改一个页面时，将 `<ConfigProvider>` 或变量映射限定在该页面或新模块的根容器内，保留应用根节点和其他页面的样式。

产物放在项目摸底推荐的 `<主题目录>/`（`recommendedThemeDir`），已有 `src/styles/` 时直接放入其中。命令骨架与[交付流程第 3 节](../../workflows/deliver.md#3-生成交付物)相同，只换格式：

```sh
# Tailwind v4
node "$SKILL_DIR/scripts/tokens.mjs" --input .tasteprint/knobs.json --format tailwind --prefix <前缀> --no-overwrite --output <主题目录>/theme.css
# Ant Design
node "$SKILL_DIR/scripts/tokens.mjs" --input .tasteprint/knobs.json --format antd --no-overwrite --output <主题目录>/antd-theme.json
```

## 2. 映射参数

浅色和深色都要映射，至少覆盖：

1. **表面**：`canvas`、`surface-subtle`、`fill`、`separator`、`border`；
2. **文字与强调**：`text`、`text-muted`、`accent-solid`、`on-accent`、`focus-ring`；
3. **状态色**：成功、警告、危险的实色与浅底；
4. **密度**：三档控件高度；库有紧凑模式时，在紧凑档启用；
5. **圆角与边框**：小组件、控件、面板、弹窗四档圆角，1px 边框；
6. **排版与动效**：字体栈、正文字号与行高、两档过渡时长；动效档为 `none` 时关闭库的内置动画。

## 3. 只封装差异大的部件

- 配完主题已经接近的部件（多为按钮、输入框、开关、提示），直接用原库组件，不套空壳。
- 外观或交互仍与试用页差别明显的，才在 `<UI目录>/components/` 写薄封装：透传原库属性和无障碍语义，只补缺少的布局、状态或样式。
- 库自带的下拉和日期控件是自绘的，可以直接用；库里实际渲染为原生控件的部件要替换。

## 4. 记录差异

受库限制、无法与试用页一致的细节，写进 `.tasteprint/handoff.md` 第 4 节，验收时告诉用户。
