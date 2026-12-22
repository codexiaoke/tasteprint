# Tasteprint 盲选评测指南

程序检查只能守住可用性下限，**好不好看必须由真人盲选判断**。AI 评审结果只作参考，不能替代真人盲选。

## 目录结构

- `evals/tasks/`：固定评测任务（优先使用真实产品页面）；
- `evals/blind-eval.template.html`：离线真人盲选页面模板（不显示版本名，图片按中性编号复制）；
- 每次评测的产物和记录建议放在本地临时目录或 `evals/runs/<名称>/`（含私人数据时不提交）。

## 跑一轮评测的四步

1. **按同一份固定任务分别生成成品**：
   - 不使用 Tasteprint（基线对照）；
   - 上一版本 Tasteprint；
   - 当前版本 Tasteprint。
2. **跑程序下限检查**：
   - 对每个成品在 1280×800（浅色/深色）分别运行 `scripts/audit.mjs`，记下阻断故障数、明显问题数、Token 消耗与耗时，整理成 `pairs.json`：
     ```json
     {
       "title": "V0.1 桌面对话盲选评测",
       "pairs": [
         {
           "taskId": "01-desktop-chat",
           "taskTitle": "桌面对话主界面（浅色）",
           "prompt": "哪一边更精致、更像日常可用的桌面软件？",
           "candidateA": { "variant": "no-skill", "image": "./raw/no-skill-chat.png", "audit": { "blocking": 2, "rough": 4 } },
           "candidateB": { "variant": "tasteprint-v0.1", "image": "./raw/tp-chat.png", "audit": { "blocking": 0, "rough": 0 } }
         }
       ]
     }
     ```
3. **生成盲选页面并请真人点选**：
   ```sh
   node scripts/eval.mjs prepare --input pairs.json --out-dir ./eval-out --seed eval-01
   ```
   打开 `./eval-out/blind-eval.html`（页面和图片文件名均已脱敏，不含版本名），选完导出 `votes.json`。
4. **揭盲并生成评测报告**：
   ```sh
   node scripts/eval.mjs score --key ./eval-out/answer-key.json --votes votes.json --markdown report.md
   ```
