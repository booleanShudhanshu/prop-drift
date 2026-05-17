import { Project, Node } from 'ts-morph';
import { JsxUsage } from './types';

/** Collect every JSX call site across the project. */
export function collectJsxUsages(project: Project): Map<string, JsxUsage[]> {
  // key: component name; value: list of call sites
  const usages = new Map<string, JsxUsage[]>();

  for (const sourceFile of project.getSourceFiles()) {
    const filePath = sourceFile.getFilePath();

    sourceFile.forEachDescendant((node) => {
      if (!Node.isJsxOpeningElement(node) && !Node.isJsxSelfClosingElement(node)) return;

      // Tag name — skip intrinsic elements (lowercase = HTML tag)
      const tagName = node.getTagNameNode().getText();
      if (!tagName || !/^[A-Z]/.test(tagName)) return;

      const componentName = tagName.split('.').pop() ?? tagName; // handle Foo.Bar → Bar

      const propsUsed = new Set<string>();
      let hasSpreadProps = false;

      const attrs = node.getAttributes();
      for (const attr of attrs) {
        if (Node.isJsxAttribute(attr)) {
          propsUsed.add(attr.getNameNode().getText());
        } else if (Node.isJsxSpreadAttribute(attr)) {
          // {...someObj} — we can't know which keys this spreads, so mark conservatively
          hasSpreadProps = true;
        }
      }

      const entry: JsxUsage = {
        componentName,
        propsUsed,
        hasSpreadProps,
        filePath,
        line: node.getStartLineNumber(),
      };

      if (!usages.has(componentName)) usages.set(componentName, []);
      usages.get(componentName)!.push(entry);
    });
  }

  return usages;
}
