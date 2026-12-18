# Zhiji · Review changes to Chinese notes

“Send it tomorrow morning. Actually, make that Wednesday afternoon.” Can you move the reminder and keep v3 attached? Choose **Apply Wednesday**, then check which export keeps one reminder and the file reference.

**[Try the one-minute case](https://shizhen-yi.github.io/shizhen-yi/zhiji/en.html)** · [Full Chinese demo](https://shizhen-yi.github.io/shizhen-yi/zhiji/) · [简体中文](README.md) · [44-second video](docs/demo/zhiji.mp4)

![Rescheduling the draft leaves one proposed Wednesday task with draft-v3.pdf](docs/marketing-zhiji-en.png)

[Read the Skill](skills/zhiji-chinese-planner/SKILL.md) or [try the two-note challenge](https://github.com/anthropics/skills/discussions/2401). Both notes return zero tasks. Only one needs an answer.

## A rejected time can leave a meeting open

[See note 05](https://shizhen-yi.github.io/shizhen-yi/zhiji/decisions.html#05) · [Review a missed task on note 09](https://shizhen-yi.github.io/shizhen-yi/zhiji/decisions.html#09) · [Replay both reviews](eval/decisions/README.md)

In the Chinese demo, select **会议另约，照交图纸**. The time needs a follow-up. The drawings are still due. **同件样品，分开改期** changes delivery for only one recipient. Check every proposed change, especially when dates and attachments span several sentences.

Plain AI passed 15 of 24 new notes and the trial Skill passed 12. We found a reviewer had missed an explicit task. Two new AI reviewers reread the same answers with repeated source quotations hidden. The order reversed, 16 to 19. The original Skill remains the default. The newer web fixes are shown separately without a new blind score.

## Previous study · What survived a change?

[Compare 24 Chinese notes](https://shizhen-yi.github.io/shizhen-yi/zhiji/compare.html#05) · [Study and replay](eval/contrast/README.md) · [Optional revised Skill ZIP](https://shizhen-yi.github.io/shizhen-yi/zhiji/zhiji-preview.zip)

Try **取消电影，仍交收据** in the Chinese demo. One appointment is cancelled, one time is disputed and a receipt still has a deadline. Review the surviving task before accepting anything.

Plain AI passed 19 of 24 notes under a joint import and review test. The original Skill passed 14 and the candidate 17. The candidate lost meeting context and scored lower on individual checks, so the original remains the default. Both frozen offline parsers passed zero whole notes. The updated web parser and the optional Skill preview were revised after the test. The reader marks their examples as unscored. Keep the preview and default in separate folders because they share a Skill name.

## Try it without a key

Open the [Chinese demo](https://shizhen-yi.github.io/shizhen-yi/zhiji/) with fictional notes and a fixed calendar. Refresh to reset.

- Choose **修改时间** (Change time). Check that attachment v3 survived the edit. Select the old entry only if you want to remove it.
- **双时间** (Two times) separates a reminder from a deadline. **有冲突** (Conflict) leaves two competing times open for review.
- **已取消** (Cancelled) shows why a cancelled dinner should produce no new task.

## Work locally

[Download the ZIP](https://github.com/shizhen-yi/zhiji-public/archive/refs/heads/main.zip), extract it and open [index.html](index.html). Check the writing date, save your note and review the suggested items. The companion [Skill](skills/zhiji-chinese-planner/SKILL.md) can produce a plan in JSON. Check each candidate against its original text before accepting it.

Remote AI is off by default. There is no automatic cloud sync. Backups contain plaintext. Keep a separate copy before migrating older data. Notifications depend on browser permission, a precise time and the page staying available.

The sample can be replayed locally with Node.js 22 or newer. It uses no model, network, secret or package install.

## What was tested

Run `node tests/round10-regression.cjs` to check [three archived Skill responses](eval/round10-synthetic-regression.json) against the importer and the expected dates, attachments and questions. To try your own assistant, give it the Skill, the writing date (28 December 2026, Shanghai) and each synthetic note separately. Ask for plan JSON. Compare its answer with the criteria. The offline test replays saved JSON and makes no model calls.

Local rules passed all 15 fixed synthetic examples. A small Qwen3 4B comparison met the semantic criteria in 8 of 15 cases for each of two prompts. These results apply only to that test set. See the [evaluation](eval/README.md), [test report](docs/test-report.md), [attribution](docs/provenance.md) and [MIT license](LICENSE).
