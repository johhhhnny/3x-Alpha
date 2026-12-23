import { execSync } from "node:child_process";
import { statSync } from "node:fs";
import getReadingTime from "reading-time";
import { toString as ConvertToString } from "mdast-util-to-string";

function isGitAvailable() {
  try {
    execSync("git --version", { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function isGitRepo() {
  try {
    execSync("git rev-parse --is-inside-work-tree", { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export function modifiedTime() {
  return (_, file) => {
    const filepath = file.history[0];
    let lastModified;

    if (isGitAvailable() && isGitRepo()) {
      try {
        const gitResult = execSync(
          `git log -1 --pretty="format:%cI" "${filepath}"`,
          { stdio: ["ignore", "pipe", "ignore"] }
        )
          .toString()
          .trim();

        if (gitResult) {
          lastModified = gitResult;
        }
      } catch {
        // اگر فایل در Git track نشده باشد، به fallback می‌رویم
      }
    }

    if (!lastModified) {
      // fallback به سیستم فایل
      const stats = statSync(filepath);
      lastModified = stats.mtime.toISOString();
    }

    file.data.astro.frontmatter.lastModified = lastModified;
  };
}

export function readingTime() {
  return (tree, { data }) => {
    const textOnPage = ConvertToString(tree);
    const readingTime = getReadingTime(textOnPage, { wordsPerMinute: 180 });
    data.astro.frontmatter.minutesRead = readingTime.text;
  };
}

// 把正文中的 [n] 引用标记转为上标链接，指向文末参考文献 #ref-n
export function citationSuperscript() {
  const pattern = /\[(\d+)\]/g;
  const skip = new Set(["code", "inlineCode", "link", "linkReference", "image"]);
  const walk = (node) => {
    if (!node || !Array.isArray(node.children) || skip.has(node.type)) return;
    const next = [];
    for (const child of node.children) {
      if (child.type === "text" && pattern.test(child.value)) {
        pattern.lastIndex = 0;
        let last = 0;
        let m;
        while ((m = pattern.exec(child.value)) !== null) {
          if (m.index > last) {
            next.push({ type: "text", value: child.value.slice(last, m.index) });
          }
          next.push({
            type: "html",
            value: `<sup class="cite"><a href="#ref-${m[1]}">[${m[1]}]</a></sup>`,
          });
          last = m.index + m[0].length;
        }
        if (last < child.value.length) {
          next.push({ type: "text", value: child.value.slice(last) });
        }
      } else {
        walk(child);
        next.push(child);
      }
    }
    node.children = next;
  };
  return (tree) => walk(tree);
}
