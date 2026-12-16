# Zhiji · Review changes to Chinese notes

**[Try a sample note](https://shizhen-yi.github.io/shizhen-yi/zhiji/)** · Chinese interface · [简体中文](README.md) · [44-second demo](docs/demo/zhiji.mp4)

“Send it tomorrow morning. Actually, make that Wednesday afternoon.” Which reminder survives? Zhiji keeps the original note next to each proposed change so you can decide what to replace.

## Try it without a key

The public demo starts with fictional notes and a fixed calendar. Refresh to reset.

- Choose **修改时间** (Change time). Check that attachment v3 survived the edit. Select the old entry only if you want to remove it.
- **双时间** (Two times) separates a reminder from a deadline. **有冲突** (Conflict) leaves two competing times open for review.
- **已取消** (Cancelled) shows why a cancelled dinner should produce no new task.

## Work locally

[Download the ZIP](https://github.com/shizhen-yi/zhiji-public/archive/refs/heads/main.zip), extract it and open [index.html](index.html). Check the writing date, save your note and review the suggested items. The companion [Skill](skills/zhiji-chinese-planner/SKILL.md) can produce a plan in JSON. Check each candidate against its original text before accepting it.

Remote AI is off by default. There is no automatic cloud sync. Backups contain plaintext. Keep a separate copy before migrating older data. Notifications depend on browser permission, a precise time and the page staying available.

## What was tested

Local rules passed all 15 fixed synthetic examples. A small Qwen3 4B comparison met the semantic criteria in 8 of 15 cases for each of two prompts. These results apply only to that test set. See the [evaluation](eval/README.md), [test report](docs/test-report.md), [attribution](docs/provenance.md) and [MIT license](LICENSE).
